"""İl bazında göç değişimlerini ve PGA ile ilişkisini gösteren SVG grafikleri."""

from html import escape

from .build_hazard import DATA, read_csv

OUTPUT = DATA.parent / "docs"
COLORS = {"in": "#006b73", "out": "#ae481c"}
INK, SOFT = "#102f46", "#476278"


def number(value, digits=2, signed=False):
    sign = "+" if signed and value > 0 else ""
    return sign + f"{value:.{digits}f}".replace(".", ",").replace("-", "−")


def chart(summaries, models):
    summary = {(r["period"], r["flow"]): r for r in summaries}
    fits = {(r["period"], r["flow"]): r for r in models}
    keys = [(p, f) for p in ("2023", "2024_2025") for f in ("in", "out")]
    if set(keys) != summary.keys() or set(keys) != fits.keys() or len(summaries) != 4 or len(models) != 4:
        raise ValueError("İki dönem ve iki göç yönü için birer sonuç gerekli.")
    svg = ['<svg xmlns="http://www.w3.org/2000/svg" width="1320" height="602" '
           'viewBox="0 0 1320 602" lang="tr" role="img" aria-labelledby="title desc">',
           '<title id="title">Göç hızlarındaki değişim ve deprem tehlikesi</title>',
           '<desc id="desc">Solda 2018–2022 ortalamasına göre 81 ildeki ortalama değişim, '
           'sağda 0,10 g başına tahmin edilen fark ve yüzde 95 güven aralığı.</desc>',
           '<style>text{font-family:Arial,"Liberation Sans",sans-serif;'
           'font-variant-numeric:tabular-nums}</style>',
           '<rect width="1320" height="602" fill="#f5f8fa"/>']

    def label(x, y, text, size=18, color=INK, weight=400, anchor="start"):
        svg.append(f'<text x="{x}" y="{y}" fill="{color}" font-size="{size}" '
                   f'font-weight="{weight}" text-anchor="{anchor}">{text}</text>')

    def rule(x1, y1, x2, y2, color, width=1):
        svg.append(f'<line x1="{x1:.2f}" y1="{y1}" x2="{x2:.2f}" y2="{y2}" '
                   f'stroke="{color}" stroke-width="{width}"/>')

    label(40, 37, "TÜRKİYE İÇ GÖÇ ATLASI     /     81 İL", 16, SOFT, 700)
    label(39, 86, "Göç hızlarındaki değişim ve deprem tehlikesi", 38, INK, 700)
    label(40, 122, "Her ilin 2018–2022 ortalamasını temel aldık. İller hesaplamaya eşit ağırlıkla katıldı.",
          21, SOFT)
    label(40, 180, "Dönem", 19, INK, 700)
    label(185, 180, "Göç", 19, INK, 700)
    label(316, 180, "Ortalama değişim (‰)", 20, INK, 700)
    label(743, 180, "0,10 g PGA farkı başına (‰)", 20, INK, 700)
    label(1276, 180, "Holm p", 19, INK, 700, "end")
    rule(40, 197, 1280, 197, "#c5d3dd")
    rule(40, 326, 1280, 326, "#c5d3dd")
    for start, end, xzero, step, ticks in [
        (292, 685, 400, 16, [-5, 0, 5, 10, 15]),
        (738, 1118, 880, 32, [-4, -2, 0, 2, 4, 6]),
    ]:
        for tick in ticks:
            x = xzero + step * tick
            rule(x, 199, x, 454, "#849eae" if tick == 0 else "#dbe4ea", 2 if not tick else 1)
            label(x, 481, number(tick, 0), 17, SOFT, 400, "middle")
        rule(start, 454, end, 454, "#b5c6d1")

    for key, y in zip(keys, (231, 292, 361, 422)):
        period, flow = key
        s, fit = summary[key], fits[key]
        color = COLORS[flow]
        if flow == "in":
            label(40, y + 7, period.replace("_", "–"), 20, INK, 700)
        label(185, y + 7, "Alınan" if flow == "in" else "Verilen", 20, color, 700)
        change = float(s["mean_change"])
        end = 400 + change * 16
        svg.append(f'<rect x="{min(end, 400):.2f}" y="{y-10}" width="{abs(end-400):.2f}" '
                   f'height="20" fill="{color}" rx="2"/>')
        label(705, y + 7, number(change, signed=True), 20, color, 700, "end")
        beta, low, high = (float(fit[k]) for k in ("beta_per_01g", "ci_low", "ci_high"))
        left, right = 880 + low * 32, 880 + high * 32
        svg.append(f'<g><title>{number(beta)} ‰ [{number(low)}, {number(high)}]</title>')
        rule(left, y, right, y, color, 3)
        for x in (left, right):
            rule(x, y-7, x, y+7, color, 2)
        svg.append(f'<circle cx="{880 + beta * 32:.2f}" cy="{y}" r="7.5" fill="{color}"/></g>')
        label(1160, y + 7, number(beta, signed=True), 20, color, 700, "end")
        label(1276, y + 7, number(float(fit["p_holm"]), 3), 20, INK, 400, "end")
    rule(40, 507, 1280, 507, "#c5d3dd")
    label(40, 544, "Sağdaki noktalar eğimi, çizgiler %95 güven aralıklarını gösterir. "
          "Holm düzeltmesi dört sınamayı birlikte ele alır.", 20)
    label(40, 579, "TÜİK İç Göç İstatistikleri  •  ESHM20, Danciu vd. (2021), © 2020 ETH Zurich, CC BY 4.0"
          "  •  26 İBBS bölgesine göre kümelenmiş standart hatalar", 16, SOFT)
    return "\n".join([*svg, "</svg>", ""])


def scatter(changes, models):
    fits = {(r["period"], r["flow"]): r for r in models}
    svg = ['<svg xmlns="http://www.w3.org/2000/svg" width="1320" height="1020" '
           'viewBox="0 0 1320 1020" lang="tr" role="img" aria-labelledby="title desc">',
           '<title id="title">İl ortalaması PGA ve göç hızlarındaki değişim</title>',
           '<desc id="desc">Her panel 81 ilin değişimini ve doğrusal eğilimi gösterir. '
           'Yatay eksen ildeki model noktalarının ortalama PGA değeridir.</desc>',
           '<style>text{font-family:Arial,"Liberation Sans",sans-serif;fill:#102f46}'
           'circle:hover{stroke:#102f46;stroke-width:2;fill-opacity:1}</style>',
           '<rect width="1320" height="1020" fill="#f5f8fa"/>',
           '<text x="40" y="54" font-size="35" font-weight="bold">İllerin göç hızları nasıl değişti?</text>',
           '<text x="40" y="91" font-size="20">Her nokta bir il, çizgi doğrusal eğilim. '
           'Dikey eksen 2018–2022 ortalamasına göre değişimi (‰) gösterir. Dikey ölçekler farklıdır.</text>']
    panels = [
        ("2023", "in", -10, 80, 20), ("2023", "out", -35, 110, 25),
        ("2024_2025", "in", -37, 18, 10), ("2024_2025", "out", -15, 16, 5),
    ]
    for i, (period, flow, ymin, ymax, step) in enumerate(panels):
        x0, y0 = 86 + (i % 2) * 650, 166 + (i // 2) * 420
        color = COLORS[flow]
        fit = fits[period, flow]
        title = ("Alınan" if flow == "in" else "Verilen") + " göç  ·  " + period.replace("_", "–")
        svg.append(f'<text x="{x0}" y="{y0-18}" font-size="24" font-weight="bold">{title}</text>')
        svg.append(f'<rect x="{x0}" y="{y0}" width="530" height="305" fill="#fff"/>')

        def px(x):
            return x0 + (x - 0.04) * 530 / 0.36

        def py(y):
            return y0 + 305 * (ymax - y) / (ymax - ymin)

        for x in (0.1, 0.2, 0.3, 0.4):
            svg.append(f'<path d="M{px(x):.2f} {y0}v305" stroke="#dee7ed"/>')
            svg.append(f'<text x="{px(x):.2f}" y="{y0+329}" font-size="17" text-anchor="middle">'
                       f'{number(x, 1)}</text>')
        svg.append(f'<text x="{x0+265}" y="{y0+355}" font-size="18" text-anchor="middle">'
                   'İl ortalaması PGA (g)</text>')
        for y in range(-((-ymin) // step) * step, ymax + 1, step):
            stroke = "#8097a7" if not y else "#dee7ed"
            svg.append(f'<path d="M{x0} {py(y):.2f}h530" stroke="{stroke}"/>')
            svg.append(f'<text x="{x0-10}" y="{py(y)+6:.2f}" font-size="16" text-anchor="end">'
                       f'{number(y, 0)}</text>')
        points = sorted((float(row[f"{flow}_delta_{period}"]), float(row["mean_pga_g"]), row["province"])
                        for row in changes)
        xs = [x for _, x, _ in points]
        for j, (y, x, name) in enumerate(points):
            if not (0.04 <= x <= 0.40 and ymin <= y <= ymax):
                raise ValueError(f"{title} için grafik sınırlarını güncelleyin.")
            label = escape(name)
            svg.append(f'<circle cx="{px(x):.2f}" cy="{py(y):.2f}" r="5.4" fill="{color}" '
                       f'fill-opacity=".71"><title>{label} · {number(x, 3)} g · '
                       f'{number(y, signed=True)} ‰</title></circle>')
            if j in (0, len(points)-1) or (i == 1 and j >= len(points)-4):
                side = -1 if x > 0.26 else 1
                if i == 1 and j in (len(points)-4, len(points)-3):
                    side = 1 if j == len(points)-4 else -1
                anchor = "start" if side == 1 else "end"
                dy = 26 if i == 0 and j == 0 else 5
                if dy != 5:
                    svg.append(f'<path d="M{px(x):.2f} {py(y)+7:.2f}l8 11" stroke="{SOFT}"/>')
                svg.append(f'<text x="{px(x)+side*11:.2f}" y="{py(y)+dy:.2f}" font-size="16" '
                           f'text-anchor="{anchor}" style="paint-order:stroke;stroke:white;stroke-width:3">'
                           f'{label}</text>')
        line = []
        for x in (min(xs), max(xs)):
            y = float(fit["intercept"]) + 10*x*float(fit["beta_per_01g"])
            line.append(f"{px(x):.2f} {py(y):.2f}")
        svg.append(f'<path d="M{line[0]}L{line[1]}" stroke="{INK}" stroke-width="2.6" pointer-events="none"/>')
    svg.append('<text x="40" y="991" font-size="17">TÜİK İç Göç İstatistikleri  •  ESHM20, '
               'Danciu vd. (2021), © 2020 ETH Zurich, CC BY 4.0  •  81 il, 2018–2025</text>')
    return "\n".join([*svg, "</svg>", ""])


def build(check=False, directory=DATA / "analysis", target=OUTPUT):
    models = read_csv(directory / "pga_tests.csv")
    plots = {
        "migration_results.svg": chart(read_csv(directory / "period_summary.csv"), models),
        "migration_scatter.svg": scatter(read_csv(directory / "province_changes.csv"), models),
    }
    for name, svg in plots.items():
        path = target / name
        if check:
            if path.read_bytes() != svg.encode("utf-8"):
                raise ValueError(f"{path.name} güncel değil.")
        else:
            path.write_bytes(svg.encode("utf-8"))
