"""İki il grubunun yıllık ortalamaları ve değişim farkları."""

from html import escape

from .build_hazard import DATA, read_csv
from .migration_chart import INK, SOFT, number
from .migration_maps import migration_map

DOCS = DATA.parent / "docs"
WARM, COOL, GRID = "#af421b", "#006774", "#d3dfe7"
FLOWS = {"in": "Alınan göç", "out": "Verilen göç"}


def text(x, y, s, size=20, fill=INK, weight=400, anchor="start"):
    return (f'<text x="{x}" y="{y}" font-size="{size}" fill="{fill}" font-weight="{weight}" '
            f'text-anchor="{anchor}">{escape(str(s))}</text>')


def line(x1, y1, x2, y2, color=GRID, width=1):
    return (f'<path d="M{x1:.2f},{y1:.2f}L{x2:.2f},{y2:.2f}" '
            f'stroke="{color}" stroke-width="{width}"/>')


def header(height, title, description):
    return [f'<svg xmlns="http://www.w3.org/2000/svg" width="1360" height="{height}" '
            f'viewBox="0 0 1360 {height}" lang="tr" role="img" aria-labelledby="title desc">',
            f'<title id="title">{title}</title><desc id="desc">{description}</desc>',
            '<style>text{font-family:Arial,"Liberation Sans",sans-serif}</style>',
            f'<rect width="1360" height="{height}" fill="#f5f8fa"/>',
            text(45, 41, "TÜRKİYE İÇ GÖÇ ATLASI     /     6 ŞUBAT DEPREMLERİ", 17, SOFT, 700),
            text(43, 94, title, 39, INK, 700), text(45, 132, description, 21, SOFT)]


def annual_chart(rows):
    title = "İki il grubunda yıllık göç hızları"
    svg = header(742, title, "Her çizgi, gruptaki illerin eşit ağırlıklı hız ortalamasını gösterir. "
                 "Gölgeli sütun depremlerin gerçekleştiği yılı işaretler.")
    years = list(range(2018, 2026))
    for j, (flow, name) in enumerate(FLOWS.items()):
        rows_by_year = {int(r["year"]): r for r in rows if r["flow"] == flow}
        if sorted(rows_by_year) != years or len(rows) != 16:
            raise ValueError("İki yön ve sekiz yıl için birer satır bekleniyor.")
        left = 111 + 651 * j
        right = left + 532
        svg.extend([text(left - 65, 199, name + " hızı (‰)", 25, INK, 700),
                    f'<rect x="{left}" y="226" width="532" height="297" fill="white"/>',
                    f'<rect x="{left+342}" y="226" width="76" height="297" fill="#fce9d4"/>'])
        for v in range(20, 61, 10):
            y = 523 - (v - 20) * 6.6
            svg += [line(left, y, right, y), text(left - 14, y + 6, v, 17, SOFT, 400, "end")]
        for i, year in enumerate(years):
            svg.append(text(left + i * 76, 551, year, 17, INK, 700 if year == 2023 else 400, "middle"))
        for k, (col, color, label) in enumerate([("affected_mean", WARM, "11 il"),
                                                  ("other_mean", COOL, "70 il")]):
            values = [float(rows_by_year[y][col]) for y in years]
            if not all(20 < v < 65 for v in values):
                raise ValueError("Göç hızları grafik aralığı dışında.")
            points = [(left + i*76, 523 - (v - 20)*6.6) for i, v in enumerate(values)]
            coords = " ".join(f"{x},{y:.2f}" for x, y in points)
            dash = ' stroke-dasharray="10 6"' if k else ""
            svg.append(f'<polyline fill="none" points="{coords}" stroke="{color}" '
                       f'stroke-width="4" stroke-linejoin="round"{dash}/>')
            yy = 596 + k * 37
            svg.append(text(left - 36, yy, label, 17, color, 700, "end"))
            for i, ((x, y), v) in enumerate(zip(points, values, strict=True)):
                mark = (f'<rect x="{x-5}" y="{y-5:.2f}" width="10" height="10"/>' if k
                        else f'<circle cx="{x}" cy="{y:.2f}" r="6"/>')
                svg += [f'<g fill="{color}" stroke="white" stroke-width="1.5">'
                        f'<title>{label} · {years[i]} · {number(v)}‰</title>{mark}</g>',
                        text(x, yy, number(v), 17, color, 700 if i == 5 else 400, "middle")]
    svg += [line(45, 657, 1315, 657), line(48, 691, 85, 691, WARM, 4),
            f'<circle cx="66" cy="691" r="6" fill="{WARM}"/>',
            text(98, 697, "Deprem bölgesindeki 11 il", 19, WARM, 700),
            line(403, 691, 438, 691, COOL, 3), f'<rect x="415" y="686" width="10" height="10" fill="{COOL}"/>',
            text(450, 697, "Diğer 70 il", 19, COOL, 700),
            text(1315, 697, "TÜİK İç Göç İstatistikleri  •  İl grubu için SBB (2024)", 17, SOFT, 400, "end")]
    return "\n".join([*svg, "</svg>", ""])


def interval_chart(rows):
    title = "Göç hızlarındaki değişim iki grupta ne kadar farklı?"
    svg = header(755, title, "11 ildeki değişimden diğer 70 ildeki değişimi çıkardık. "
                 "Noktalar bu farkı, çizgiler %95 güven aralıklarını gösterir.")
    svg += [f'<circle cx="54" cy="181" r="7" fill="{COOL}"/>',
            text(73, 188, "2018–2022 ortalamasına göre", 20, COOL, 700),
            f'<rect x="432" y="174" width="14" height="14" stroke="{WARM}" stroke-width="3" fill="white"/>',
            text(459, 188, "2018–2022 eğiliminin sürdüğü varsayımıyla", 20, WARM, 700),
            text(44, 240, "Dönem", 18, SOFT, 700), text(213, 240, "Yön", 18, SOFT, 700),
            text(380, 240, "Farkların farkı (binde puan)", 18, SOFT, 700),
            text(1105, 240, "Fark", 18, SOFT, 700, "end"), text(1228, 240, "%95 GA", 18, SOFT, 700, "middle"),
            line(45, 253, 1315, 253), line(45, 431, 1315, 431)]

    def px(value):
        if not -26 < value < 56:
            raise ValueError("Güven aralığı grafik sınırları dışında.")
        return 561 + 8.0 * value

    for tick in range(-20, 51, 10):
        x = px(tick)
        svg += [line(x, 255, x, 605, GRID if tick else "#728999", 1 if tick else 2),
                text(x, 631, number(tick, 0), 17, SOFT, 400, "middle")]
    lookup = {(r["period"], r["flow"]): r for r in rows}
    if len(lookup) != 4 or len(rows) != 4:
        raise ValueError("Dört karşılaştırma bekleniyor.")
    for i, period in enumerate(("2023", "2024_2025")):
        for j, (flow, label) in enumerate(FLOWS.items()):
            row = lookup[period, flow]
            center = 301 + 176*i + 84*j
            if not j:
                svg.append(text(44, center+7, period.replace("_", "–"), 22, INK, 700))
            svg.append(text(213, center+7, label, 20))
            for k, fields in enumerate([("estimate", "ci_low", "ci_high"),
                                        ("trend_adjusted", "trend_low", "trend_high")]):
                b, lo, hi = (float(row[f]) for f in fields)
                y = center - 15 + 30*k
                color = WARM if k else COOL
                svg.append(line(px(lo), y, px(hi), y, color, 3))
                for edge in (px(lo), px(hi)):
                    svg.append(line(edge, y-6, edge, y+6, color, 2))
                if k:
                    svg.append(f'<rect x="{px(b)-6:.2f}" y="{y-6}" width="12" height="12" '
                               f'fill="white" stroke="{color}" stroke-width="3"/>')
                else:
                    svg.append(f'<circle cx="{px(b):.2f}" cy="{y}" r="7" fill="{color}"/>')
                svg += [text(1105, y+6, number(b, signed=True), 19, color, 700, "end"),
                        text(1228, y+6, f"[{number(lo)}  /  {number(hi)}]", 18, color, 400, "middle")]
    svg += [line(45, 651, 1315, 651),
            text(45, 689, "Sıfır çizgisi iki grupta eşit değişimi gösterir. "
                 "Ön eğilimi uzatmak, bulgunun varsayıma ne kadar bağlı olduğunu sınar.", 19),
            text(45, 725, "TÜİK İç Göç İstatistikleri  •  SBB (2024)  •  26 İBBS Düzey 2 bölgesi  •  "
                 "Noktasal güven aralıkları, CR2 ve Satterthwaite düzeltmesi", 16, SOFT)]
    return "\n".join([*svg, "</svg>", ""])


def build(check=False, directory=DATA / "analysis", target=DOCS):
    changes = read_csv(directory / "province_changes.csv")
    groups = read_csv(directory / "earthquake_groups.csv")
    figures = {"group_trends": annual_chart(read_csv(directory / "group_trends.csv")),
               "did_intervals": interval_chart(read_csv(directory / "did_results.csv"))}
    for period in ("2023", "2024_2025"):
        figures[f"migration_{period}"] = migration_map(period, changes, groups)
    for name, svg in figures.items():
        path = target / f"{name}.svg"
        if check:
            if path.read_bytes() != svg.encode("utf-8"):
                raise ValueError(f"{path.name} güncel değil.")
        else:
            path.write_bytes(svg.encode("utf-8"))
