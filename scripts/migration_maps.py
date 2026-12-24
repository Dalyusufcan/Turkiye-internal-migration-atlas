"""Aynı TÜİK geometrisi ve sabit sınıflarla iki dönemin giriş ve çıkış değişimleri."""

from bisect import bisect_right
from html import escape
from xml.etree import ElementTree as ET

from .build_hazard import CODES, DATA
from .migration_chart import number

BREAKS = (-25, -10, -5, -2, 2, 5, 10, 25)
COLORS = ("#103f74", "#2164a0", "#86b4d6", "#c8e2f2", "#ffffff",
          "#fbcebc", "#f4997a", "#c54032", "#8a1324")


def geometry(path):
    """Yalnızca il sınırlarını, etiket konumlarını ve iki kılavuz çizgiyi yeniden kullan."""
    root = ET.parse(path)
    borders = {p.get("id")[3:]: p.attrib["d"] for p in root.findall(".//{*}g[@id='provinces']/{*}path")}
    labels = root.find(".//{*}g[@id='labels']")
    centers = {p.get("id")[4:]: (p.get("x"), p.get("y"), int(p.get("font-size")))
               for p in labels.findall("{*}text")}
    if sorted(borders) != CODES or sorted(centers) != CODES:
        raise ValueError("TÜİK altlığında 81 sınır ve etiket bekleniyor.")
    guides = [f'<path d="{p.get("d")}" stroke="#102f46" stroke-width="1.3"/>'
              for p in labels.findall("{*}path")]
    guides += [f'<circle cx="{p.get("cx")}" cy="{p.get("cy")}" r="3" fill="#102f46" stroke="white"/>'
               for p in labels.findall("{*}circle")]
    return borders, centers, guides


def layer(flow, period, changes, selected, centers, guides):
    offset = 48 if flow == "in" else 702
    heading = "Alınan göç" if flow == "in" else "Verilen göç"
    svg = [f'<g id="{flow}" transform="translate(0,{offset})">',
           '<path d="M60 102H1380" stroke="#c4d4df"/>',
           f'<text x="60" y="139" font-weight="bold" font-size="26">{heading} hızındaki değişim</text>']
    labels = []
    order = sorted(CODES, key=lambda code: code in selected)
    for code in order:
        row = changes[code]
        value = float(row[f"{flow}_delta_{period}"])
        index = bisect_right(BREAKS, value)
        fill = COLORS[index]
        color = "white" if index in (0, 1, 7, 8) and code not in ("77", "79") else "#0c2134"
        stroke, width = ("#172f44", "2.2") if code in selected else ("#8fa2b4", "0.9")
        detail = f'{escape(row["province"])} · {heading} · {number(value, signed=True)} binde puan'
        svg += [f'<use id="{flow}-{code}" xlink:href="#il-{code}" fill="{fill}" stroke="{stroke}" '
                f'stroke-width="{width}" stroke-linejoin="round" fill-rule="evenodd" tabindex="0" '
                f'role="img" aria-label="{detail}"><title>{detail}</title></use>',
                f'<text x="1380" y="139" display="none" text-anchor="end" font-size="23" '
                f'font-weight="bold" aria-hidden="true">{detail}</text>']
        x, y, size = centers[code]
        label = number(value, 2 if abs(value) < 0.05 else 1, signed=True)
        length = (1.95 if len(label) == 5 else 1.85) * size
        labels.append(f'<text id="label-{flow}-{code}" x="{x}" y="{y}" fill="{color}" font-size="{size}" '
                      f'textLength="{length:.1f}" lengthAdjust="spacingAndGlyphs">{label}</text>')
    svg += ['<g pointer-events="none" aria-hidden="true" text-anchor="middle" font-weight="bold">',
            *guides, *labels, '</g></g>']
    return svg


def migration_map(period, changes, groups):
    rows = {r["province_id"]: r for r in changes}
    codes = {r["province_id"]: r for r in groups}
    selected = {code for code, r in codes.items() if int(r["affected"]) == 1}
    if (len(changes) != 81 or len(groups) != 81 or sorted(rows) != CODES or sorted(codes) != CODES
            or len(selected) != 11 or any(rows[c]["province"] != codes[c]["province"] for c in CODES)):
        raise ValueError("Harita ve grup anahtarları eşleşmiyor.")
    borders, centers, guides = geometry(DATA.parent / "docs/pga_475_provinces.svg")
    title = period.replace("_", "–") + " · İllere göre göç hızı değişimi"
    note = "Her ilin 2018–2022 ortalamasına göre değişim, binde puan"
    svg = ['<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" '
           'width="1440" height="1530" viewBox="0 0 1440 1530" lang="tr" role="group" aria-labelledby="title desc">',
           f'<title id="title">{title}</title><desc id="desc">{note}. Üstte alınan, altta verilen göç. '
           'Lacivert sınırlar deprem grubundaki 11 ili gösterir.</desc>',
           '<style>text{font-family:Arial,"Liberation Sans",sans-serif}'
           'use:hover,svg:not(:has(use:hover)) use:focus{stroke:#102f46;stroke-width:4;outline:none}'
           'use:hover + text,svg:not(:has(use:hover)) use:focus + text{display:inline}</style>',
           '<defs>', *[f'<path id="il-{c}" d="{borders[c]}"/>' for c in CODES], '</defs>',
           '<rect width="1440" height="1530" fill="#f4f7fa"/><g fill="#102f46">',
           '<text x="60" y="36" font-size="16" font-weight="bold" letter-spacing="2">TÜRKİYE İÇ GÖÇ ATLASI</text>',
           f'<text x="58" y="83" font-size="37" font-weight="bold">{title}</text>',
           f'<text x="60" y="119" font-size="20">{note}</text>',
           '<text x="876" y="51" font-size="18" font-weight="bold" fill="#154c80">Azalış</text>',
           '<text x="1380" y="51" text-anchor="end" font-size="18" font-weight="bold" fill="#9e1e29">Artış</text>']
    for i, color in enumerate(COLORS):
        svg.append(f'<rect x="{876+i*56}" y="65" width="56" height="20" fill="{color}" stroke="#cbd6e1" stroke-width=".5"/>')
    for i, b in enumerate(BREAKS, 1):
        svg.append(f'<text x="{876+i*56}" y="110" font-size="16" text-anchor="middle">{number(b, 0, True)}</text>')
    for flow in ("in", "out"):
        svg += layer(flow, period, rows, selected, centers, guides)
    svg += ['<path d="M60 1441H1380" stroke="#c4d4df"/>',
            '<rect x="60" y="1461" width="23" height="16" fill="white" stroke="#172f44" stroke-width="2.2"/>',
            '<text x="96" y="1476" font-size="19">Deprem bölgesindeki 11 il</text>',
            '<text x="1380" y="1476" text-anchor="end" font-size="18">'
            'Renkler yuvarlanmamış değerlere göre atanır. Beyaz sınıf −2 ile +2 arasını kapsar.</text>',
            '<text x="60" y="1511" font-size="17" fill="#476278">TÜİK İç Göç İstatistikleri  •  '
            'İl sınırları, TÜİK Coğrafi İstatistik Portalı  •  İl grubu, SBB (2024)</text></g></svg>']
    return "\n".join([*svg, ""])
