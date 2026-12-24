"""ESHM20 PGA ızgarasını ve illere göre nokta ortalamalarını haritala."""

import argparse
from html import escape
from pathlib import Path

import numpy as np
import shapely
from pyproj import Transformer

from .build_hazard import PROCESSED, DATA, CODES, load_pga, read_csv, save_csv
from .pga_grid import PROJECTION, grid_cells, province_summary, region_codes
from .prepare_population import SHA_BORDERS, cached_file, load_borders

DOCS = DATA.parent / "docs"
POPULATION_COLORS = ["#ffffff", "#ffdddd", "#ffa4a4", "#f76363", "#dc2929", "#a90808", "#700000"]
COLORS = [*POPULATION_COLORS[:5], "#b30e0e", "#900000", "#700000", "#4b0000"]


def paint(value, colors=COLORS):
    if not 0 <= value <= (len(colors) - 1) / 10:
        raise ValueError("Güncel değerler için renk ölçeğini kontrol edin.")
    pos = 10 * value
    i = min(int(pos), len(colors) - 2)
    lo, hi = [np.array(list(bytes.fromhex(c[1:]))) for c in colors[i:i + 2]]
    rgb = np.rint(lo + (hi - lo) * (pos - i)).astype(np.uint8)
    return "#" + bytes(rgb).hex()


def label_tone(fill):
    """Zeminle daha yüksek kontrast veren siyah veya beyaz etiketi seç."""
    rgb = np.array(list(bytes.fromhex(fill[1:]))) / 255
    linear = np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)
    luminance = linear @ [0.2126, 0.7152, 0.0722]
    return "light" if 1.05 / (luminance + 0.05) > (luminance + 0.05) / 0.05 else "dark"


def fit_label(polygon, x, y):
    """0,00 biçimindeki etiketi sınıra 2 piksel pay bırakarak merkeze yakın tut."""
    offsets = np.arange(-8, 9)
    dx, dy = np.meshgrid(offsets, offsets)
    xs, ys = x + dx.ravel(), y + dy.ravel()
    shapely.prepare(polygon)
    for size in (16, 15, 14):
        w, h = size + 2, size * 0.45 + 2
        boxes = shapely.box(xs - w, ys - h, xs + w, ys + h)
        fits = np.flatnonzero(shapely.contains(polygon, boxes))
        if fits.size:
            i = fits[np.argmin((xs[fits] - x)**2 + (ys[fits] - y)**2)]
            return xs[i], ys[i], size
    raise ValueError("PGA etiketi il sınırına sığmıyor. Dış etiket gerekiyor.")


def path_data(shape, screen):
    parts = []
    for poly in shapely.get_parts(shape):
        for ring in shapely.get_rings(poly):
            coords = ["%.1f,%.1f" % screen(x, y) for x, y in ring.coords[:-1]]
            parts.append("M" + " ".join(coords) + "Z")
    return "".join(parts)


def header(title, heading, subtitle, note, colors):
    steps = len(colors) - 1
    svg = ['<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="844" '
           'viewBox="0 0 1440 844" role="group" lang="tr" aria-labelledby="title desc">',
           f'<title id="title">{title}</title>',
           f'<desc id="desc">{subtitle}. {note}</desc>',
           '<style>text{font-family:Arial,"Liberation Sans",sans-serif;fill:#182e46}'
           '.light{fill:#fff}.dark{fill:#000}.small{font-size:16px;fill:#496076}'
           '#cells path:hover{stroke:#182e46;stroke-width:12}'
           '#provinces path:hover,#provinces:not(:hover) path:focus'
           '{stroke:#182e46;stroke-width:3;outline:none;cursor:pointer}'
           '#provinces path:hover + text,#provinces:not(:hover) path:focus + text'
           '{display:inline}</style>',
           '<rect width="1440" height="844" fill="#f1f5f9"/>',
           '<text x="60" y="40" font-size="16" letter-spacing="3" font-weight="bold">'
           'TÜRKİYE İÇ GÖÇ ATLASI</text>',
           f'<text x="58" y="91" font-size="44" font-weight="bold">{heading}</text>',
           f'<text x="60" y="125" font-size="20">{subtitle}</text>',
           '<defs><linearGradient id="scale">']
    svg += [f'<stop offset="{i/steps:.6f}" stop-color="{color}"/>' for i, color in enumerate(colors)]
    svg += ['</linearGradient></defs>',
            '<text x="930" y="53" font-size="17" font-weight="bold">PGA (g)</text>',
            '<text x="1350" y="53" font-size="16" text-anchor="end">50 yılda %10 aşılma olasılığı</text>',
            '<rect x="930" y="67" width="420" height="16" rx="3" fill="url(#scale)" '
            'stroke="#182e46" stroke-opacity="0.16"/>']
    for i in range(steps + 1):
        svg.append(f'<text x="{930 + 420 * i / steps:g}" y="107" class="small" text-anchor="middle">0,{i}</text>')

    return svg


def render_grid(shapes, screen, points):
    """Köşeleri ortak kullan. Hücreleri ülke sınırında kes, değerleri yumuşatma."""
    outline = shapely.union_all(shapes)
    indices, corners = grid_cells(points, outline)
    # Ondalık piksel hassasiyetini küçük tam sayılarla koru.
    xy = np.rint(10 * np.stack(screen(corners[..., 0], corners[..., 1]), axis=-1)).astype(int)
    svg = ['<defs><clipPath id="land">',
           f'<path clip-rule="evenodd" d="{path_data(outline, screen)}"/>',
           '</clipPath></defs>', '<g clip-path="url(#land)">',
           '<g id="cells" shape-rendering="crispEdges" transform="scale(.1)">']
    for index, cell in zip(indices, xy):
        value = points[index][2]
        x, y = cell[0]
        edges = " ".join(f"{dx} {dy}" for dx, dy in np.diff(cell, axis=0))
        detail = f"{value:.3f} g".replace(".", ",")
        svg.append(f'<path id="s{index}" fill="{paint(value)}" d="M{x} {y}l{edges}Z">'
                   f'<title>{detail}</title></path>')
    svg += ['</g></g>', '<g id="borders" fill="none" stroke="#5c1f27" stroke-opacity=".55" '
            'stroke-width=".85" stroke-linejoin="round" pointer-events="none">']
    svg += [f'<path id="il-{code}" d="{path_data(shape, screen)}"/>' for code, shape in zip(CODES, shapes)]
    svg.append('</g>')
    return svg


def render_provinces(shapes, screen, rows, column, colors):
    if [row["province_id"] for row in rows] != CODES:
        raise ValueError("Harita için sıralı 81 il bekleniyor.")
    svg = []
    svg.append('<g id="provinces">')
    labels = []
    for shape, row in zip(shapes, rows):
        code = row["province_id"]
        value = float(row[column])
        label = f"{value:.2f}".replace(".", ",")
        detail = escape(row["province"]) + " — " + f"{value:.3f} g".replace(".", ",")
        fill = paint(value, colors)
        svg.append(f'<path id="il-{code}" d="{path_data(shape, screen)}" fill="{fill}" '
                   f'fill-rule="evenodd" stroke="#fff" stroke-width="1.4" stroke-linejoin="round" '
                   f'tabindex="0" role="img"><title>{detail}</title></path>')
        svg.append(f'<text display="none" pointer-events="none" aria-hidden="true" x="1380" y="711" '
                   f'font-size="26" font-weight="bold" text-anchor="end">{detail}</text>')
        center = shapely.maximum_inscribed_circle(shape, tolerance=100).coords[0]
        x, y = screen(*center)
        tone = label_tone(fill)
        if code in {"77", "79"}:
            # Dar illerde etiketi deniz veya harita boşluğuna taşı.
            dx, dy = (-54, -19) if code == "77" else (12, 35)
            end = 0.60 if code == "77" else 0.68
            labels.append(f'<path d="M{x:.1f},{y:.1f}l{dx*end:.1f},{dy*end:.1f}" '
                          'stroke="#182e46" stroke-width="1.3"/>')
            labels.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="2.6" '
                          'fill="#182e46" stroke="white"/>')
            x, y, size, tone = x + dx, y + dy, 16, "dark"
        else:
            polygon = shapely.transform(shape, screen, interleaved=False)
            x, y, size = fit_label(polygon, x, y)
        labels.append(f'<text id="pga-{code}" x="{x:.1f}" y="{y+size*0.30:.1f}" class="{tone}" '
                      f'font-size="{size}" textLength="{1.95*size:.1f}" lengthAdjust="spacingAndGlyphs" '
                      f'font-weight="bold" text-anchor="middle">{label}</text>')
    svg += ['</g>', '<g id="labels" pointer-events="none" aria-hidden="true">', *labels, '</g>']
    return svg


def footer(note, source):
    return ['<path d="M60 757H1380" stroke="#cbd6e1"/>',
            f'<text x="60" y="788" font-size="17">{note}</text>',
            '<text x="60" y="818" class="small">ESHM20 · Danciu vd. (2021) · © 2020 ETH Zurich · CC BY 4.0'
            f'   /   TÜİK Coğrafi İstatistik Portalı · {source}'
            '   /   Hesaplama ve harita · Türkiye İç Göç Atlası</text>', '</svg>']


def render(borders, *, points=None, summary=None, population=None):
    if sum(item is not None for item in (points, summary, population)) != 1:
        raise ValueError("Harita için tek bir katman seçin.")
    tr = Transformer.from_crs(3035, PROJECTION, always_xy=True)
    shapes = shapely.transform(borders, tr.transform, interleaved=False)
    left, _, right, top = shapely.total_bounds(shapes)
    scale = 1320 / (right - left)

    def screen(x, y):
        return 60 + (x - left) * scale, 158 + (top - y) * scale

    colors = COLORS
    source = "İl sınırları"
    if points is not None:
        heading = title = "Türkiye’de deprem tehlikesi"
        subtitle = "En büyük yer ivmesi (PGA)  ·  ESHM20  ·  0,1° × 0,1° model ızgarası"
        note = ("Her hücrenin rengi, merkezindeki model noktasının PGA değerini gösterir. "
                "Kırmızı koyulaştıkça referans kayadaki yer ivmesi artar.")
        layer = render_grid(shapes, screen, points)
    elif summary is not None:
        heading = title = "İllere göre ortalama PGA"
        subtitle = "ESHM20  ·  İl sınırları içindeki PGA noktalarının aritmetik ortalaması"
        note = ("Her model noktası eşit ağırlıktadır. Sayılar il ortalamasını g cinsinden gösterir. "
                "İl içindeki farklılıklar için ızgara haritasına bakın.")
        layer = render_provinces(shapes, screen, summary, "mean_pga_g", colors)
    else:
        colors = POPULATION_COLORS
        source = "2022 nüfusu ve il sınırları"
        title = "Türkiye’de illere göre nüfus ağırlıklı deprem tehlikesi"
        heading = "İllere göre deprem tehlikesi"
        subtitle = "2022 nüfusuyla ağırlıklandırılmış en büyük yer ivmesi"
        note = ("Kırmızı koyulaştıkça referans kaya koşullarındaki sarsıntı tehlikesi artar. "
                "İl ortalamaları g cinsinden gösterilir.")
        layer = render_provinces(shapes, screen, population, "pga_475_g", colors)
    lines = header(title, heading, subtitle, note, colors) + layer + footer(note, source)
    return "\n".join(lines) + "\n"


def build(path, *, population=False, check=False):
    borders = load_borders(path)
    if population:
        weighted_rows = read_csv(PROCESSED / "earthquake_hazard.csv")
        maps = {"pga_475_population.svg": render(borders, population=weighted_rows)}
    else:
        points = load_pga()
        rows = province_summary(points, borders, read_csv(PROCESSED / "provinces.csv"))
        regions = region_codes(path)
        for row in rows:
            row["nuts2"] = regions[row["province_id"]]
        maps = {"pga_475.svg": render(borders, points=points),
                "pga_475_provinces.svg": render(borders, summary=rows)}
        save_csv(PROCESSED / "pga_475_provinces.csv", rows, check)
    for name, svg in maps.items():
        target = DOCS / name
        if check:
            if target.read_bytes() != svg.encode("utf-8"):
                raise ValueError(f"{name} güncel değil.")
        else:
            target.write_bytes(svg.encode("utf-8"))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=DATA.parent / ".cache/tuik_2022")
    parser.add_argument("--download", action="store_true", help="Eksik il sınırlarını TÜİK’ten al.")
    parser.add_argument("--population", action="store_true", help="Yalnız nüfus ağırlıklı ek haritayı üret.")
    parser.add_argument("--check", action="store_true", help="Çıktıları yazmadan karşılaştır.")
    options = parser.parse_args()
    path = cached_file(options.cache / "nuts3.json", "geometri/nuts3.json",
                       SHA_BORDERS, options.download)
    build(path, population=options.population, check=options.check)
