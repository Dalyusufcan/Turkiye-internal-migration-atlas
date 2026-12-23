"""İl göstergelerini eş alanlı, sürekli renk ölçekli bir SVG haritada göster."""

import argparse
from html import escape
from pathlib import Path

import numpy as np
import shapely
from pyproj import Transformer

from .build_hazard import PROCESSED, DATA, CODES, read_csv
from .prepare_population import SHA_BORDERS, cached_file, load_borders

COLORS = ["#ffffff", "#ffdddd", "#ffa4a4", "#f76363", "#dc2929", "#a90808", "#700000"]
OUTPUT = DATA.parent / "docs/pga_475.svg"


def paint(value):
    if not 0 <= value <= 0.60:
        raise ValueError("Güncel değerler için renk ölçeğini kontrol edin.")
    pos = 10 * value
    i = min(int(pos), 5)
    lo, hi = [np.array(list(bytes.fromhex(c[1:]))) for c in COLORS[i:i + 2]]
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


def render(borders, rows):
    if [row["province_id"] for row in rows] != CODES:
        raise ValueError("Harita için sıralı 81 il bekleniyor.")
    tr = Transformer.from_crs(3035, "+proj=laea +lat_0=39 +lon_0=35 +datum=WGS84", always_xy=True)
    shapes = shapely.transform(borders, tr.transform, interleaved=False)
    left, _, right, top = shapely.total_bounds(shapes)
    scale = 1320 / (right - left)

    def screen(x, y):
        return 60 + (x - left) * scale, 158 + (top - y) * scale

    svg = ['<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="844" '
           'viewBox="0 0 1440 844" role="group" lang="tr" aria-labelledby="title desc">',
           '<title id="title">Türkiye’de illere göre nüfus ağırlıklı deprem tehlikesi</title>',
           '<desc id="desc">2022 nüfusuyla ağırlıklandırılmış ESHM20 PGA değerleri. '
           'İllerdeki sayılar g birimindedir. Kırmızı koyulaştıkça yer ivmesi artar.</desc>',
           '<style>text{font-family:Arial,"Liberation Sans",sans-serif;fill:#182e46}'
           '.light{fill:#fff}.dark{fill:#000}.small{font-size:16px;fill:#496076}'
           '#provinces path:hover,#provinces:not(:hover) path:focus'
           '{stroke:#182e46;stroke-width:3;outline:none;cursor:pointer}'
           '#provinces path:hover + text,#provinces:not(:hover) path:focus + text'
           '{display:inline}</style>',
           '<rect width="1440" height="844" fill="#f1f5f9"/>',
           '<text x="60" y="40" font-size="16" letter-spacing="3" font-weight="bold">'
           'TÜRKİYE İÇ GÖÇ ATLASI</text>',
           '<text x="58" y="91" font-size="44" font-weight="bold">İllere göre deprem tehlikesi</text>',
           '<text x="60" y="125" font-size="20">2022 nüfusuyla ağırlıklandırılmış en büyük yer ivmesi</text>',
           '<defs><linearGradient id="scale">']
    svg += [f'<stop offset="{i/6:.6f}" stop-color="{color}"/>' for i, color in enumerate(COLORS)]
    svg += ['</linearGradient></defs>',
            '<text x="930" y="53" font-size="17" font-weight="bold">PGA (g)</text>',
            '<text x="1350" y="53" font-size="16" text-anchor="end">50 yılda %10 aşılma olasılığı</text>',
            '<rect x="930" y="67" width="420" height="16" rx="3" fill="url(#scale)" '
            'stroke="#182e46" stroke-opacity="0.16"/>']
    for i in range(7):
        svg.append(f'<text x="{930 + 70 * i}" y="107" class="small" text-anchor="middle">0,{i}</text>')

    svg.append('<g id="provinces">')
    labels = []
    for shape, row in zip(shapes, rows):
        code = row["province_id"]
        value = float(row["pga_475_g"])
        label = f"{value:.2f}".replace(".", ",")
        detail = escape(row["province"]) + " — " + f"{value:.3f} g".replace(".", ",")
        parts = []
        for poly in shapely.get_parts(shape):
            for ring in shapely.get_rings(poly):
                coords = ["%.1f,%.1f" % screen(x, y) for x, y in ring.coords[:-1]]
                parts.append("M" + " ".join(coords) + "Z")
        fill = paint(value)
        svg.append(f'<path id="il-{code}" d="{"".join(parts)}" fill="{fill}" '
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
    svg += ['</g>', '<g id="labels" pointer-events="none" aria-hidden="true">', *labels, '</g>',
            '<path d="M60 757H1380" stroke="#cbd6e1"/>',
            '<text x="60" y="788" font-size="17">Kırmızı koyulaştıkça referans kaya koşullarındaki '
            'sarsıntı tehlikesi artar. İl ortalamaları g cinsinden gösterilir.</text>',
            '<text x="60" y="818" class="small">ESHM20 · Danciu vd. (2021) · © 2020 ETH Zurich · CC BY 4.0'
            '   /   TÜİK Coğrafi İstatistik Portalı · 2022 nüfusu ve il sınırları'
            '   /   Hesaplama ve harita · Türkiye İç Göç Atlası</text>', '</svg>']
    return "\n".join(svg) + "\n"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=DATA.parent / ".cache/tuik_2022")
    parser.add_argument("--download", action="store_true", help="Eksik il sınırlarını TÜİK’ten al.")
    options = parser.parse_args()
    path = cached_file(options.cache / "nuts3.json", "geometri/nuts3.json",
                       SHA_BORDERS, options.download)
    content = render(load_borders(path), read_csv(PROCESSED / "earthquake_hazard.csv"))
    OUTPUT.write_bytes(content.encode("utf-8"))
