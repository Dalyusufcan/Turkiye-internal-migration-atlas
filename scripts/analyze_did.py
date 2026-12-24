"""6 Şubat depremleri sonrasında 11 ve 70 ilin göç hızlarındaki değişimleri karşılaştır."""

import argparse

import numpy as np
from scipy.stats import t

from .analyze_migration import BASELINE, FLOWS, OUTPUT, PANEL, WINDOWS, holm, province_changes
from .build_hazard import CODES, read_csv, save_csv

# SBB, Kahramanmaraş ve Hatay Depremleri Yeniden İmar ve Gelişme Raporu, Şubat 2024.
# Üyelik göç verisinden veya PGA değerlerinden türetilmez. Bkz. data/sources.md.
AFFECTED = {
    "01": "Adana", "02": "Adıyaman", "21": "Diyarbakır", "23": "Elazığ",
    "27": "Gaziantep", "31": "Hatay", "44": "Malatya", "46": "Kahramanmaraş",
    "63": "Şanlıurfa", "79": "Kilis", "80": "Osmaniye",
}


def gap(values, affected):
    """İl başına bir gözlem. Pozitif değer 11 ilde daha yüksek ortalamayı gösterir."""
    return float(values[affected].mean() - values[~affected].mean())


def contrast(values, affected, regions):
    """İki grup ortalamasının farkı için CR2 ve Satterthwaite t yaklaşımı.

    İl düzeyinde sabit terim ve tek grup göstergeli model. Birim çalışma
    kovaryansıyla her bölge-grup bloğunun sabit vektörü üzerindeki CR2
    çarpanı 1 / sqrt(1 - n_bölge,grup / n_grup). Karma bölgelerin iki grup
    katkısı, bölgenin skoru karesi alınmadan önce birlikte hesaplanır.
    """
    values = np.asarray(values, dtype=float)
    affected = np.asarray(affected, dtype=bool)
    regions = np.asarray(regions)
    if (values.ndim != 1 or not np.isfinite(values).all() or
            not values.shape == affected.shape == regions.shape):
        raise ValueError("İl, grup ve küme vektörlerini kontrol edin.")
    membership = np.unique(regions)[:, None] == regions
    weights = np.zeros(membership.shape)
    for group, sign in ((affected, 1), (~affected, -1)):
        if not group.any() or len(np.unique(regions[group])) < 2:
            raise ValueError("Her grup en az iki bölgeye yayılmalıdır.")
        block = membership[:, group]
        share = block.mean(axis=1, keepdims=True)
        # Grup ortalamasını çıkaran izdüşümü ağırlığa uygula (Pustejovsky ve Tipton, eş. 11).
        weights[:, group] = sign * (block - share) / (group.sum() * np.sqrt(1 - share))

    gram = weights @ weights.T
    df = float(np.trace(gram)**2 / np.sum(gram**2))
    residual = values.copy()
    for group in (affected, ~affected):
        residual[group] -= values[group].mean()
    se = float(np.linalg.norm(weights @ residual))
    if se <= 0 or not np.isfinite(se):
        raise ValueError("Kümelenmiş standart hata hesaplanamadı.")
    estimate = gap(values, affected)
    margin = se * float(t.ppf(0.975, df))
    return dict(estimate=estimate, se_cr2=se, df=df, ci_low=estimate - margin,
                ci_high=estimate + margin, p_raw=2 * float(t.sf(abs(estimate / se), df)))


def sensitivity(later, baseline, delta, affected, regions):
    """İki alternatif referans, karma bölgelerdeki karşılaştırma illeri ve tek bölge etkisi."""
    drops = []
    for region in np.unique(regions):
        keep = regions != region
        drops.append((gap(delta[keep], affected[keep]), region))
    low, high = min(drops), max(drops)
    keep = affected | ~np.isin(regions, regions[affected])
    return dict(no_2020=gap(later - baseline[np.array(BASELINE) != 2020].mean(axis=0), affected),
                vs_2022=gap(later - baseline[-1], affected),
                separate_regions=gap(delta[keep], affected[keep]),
                drop_min=low[0], omitted_min=low[1], drop_max=high[0], omitted_max=high[1])


def adjust(rows):
    for row, p in zip(rows, holm([r["p_raw"] for r in rows]), strict=True):
        row["p_holm"] = p


def analyze(panel):
    changes = province_changes(panel)  # 81 il × 8 yıl, sabit bölge kodları ve geçerli hızlar
    names = {r["province_id"]: r["province"] for r in changes}
    if any(names[code] != name for code, name in AFFECTED.items()):
        raise ValueError("SBB grubunun il adı ve kodu eşleşmiyor.")
    groups = [dict(province_id=r["province_id"], province=r["province"], nuts2=r["nuts2"],
                   affected=int(r["province_id"] in AFFECTED)) for r in changes]
    affected = np.array([r["affected"] for r in groups], dtype=bool)
    regions = np.array([r["nuts2"] for r in groups])
    if affected.sum() != 11 or (~affected).sum() != 70 or len(np.unique(regions[affected])) != 5:
        raise ValueError("11 il, diğer 70 il ve deprem grubunda beş İBBS-2 bölgesi bekleniyor.")
    observations = {(r["province_id"], int(r["year"])): r for r in panel}
    annual, diagnostics, results = [], [], []
    for flow in FLOWS:
        rate = {y: np.array([float(observations[c, y][f"{flow}_rate_per_1000"]) for c in CODES])
                for y in range(2018, 2026)}
        for year, levels in rate.items():
            annual.append(dict(flow=flow, year=year, affected_mean=float(levels[affected].mean()),
                               other_mean=float(levels[~affected].mean()), gap=gap(levels, affected)))

        before = np.array([rate[y] for y in BASELINE])
        years = np.array(BASELINE) - np.mean(BASELINE)
        slopes = years @ before / (years @ years)
        diagnostics.append(dict(flow=flow, comparison="linear_slope",
                                **contrast(slopes, affected, regions)))
        for year in BASELINE[:-1]:
            diagnostics.append(dict(flow=flow, comparison=f"{year}_vs_2022",
                                    **contrast(rate[year] - before[-1], affected, regions)))

        for period in WINDOWS:
            later = np.array([r[f"{flow}_{period}"] for r in changes])
            delta = np.array([r[f"{flow}_delta_{period}"] for r in changes])
            # Alternatif senaryo. Her ilin ön eğilimini kendi ortalama yılından uzat.
            horizon = np.mean(WINDOWS[period]) - np.mean(BASELINE)
            trend = contrast(delta - horizon * slopes, affected, regions)
            results.append(dict(period=period, flow=flow, n_affected=int(affected.sum()),
                                n_other=int((~affected).sum()), clusters=len(np.unique(regions)),
                                affected_clusters=len(np.unique(regions[affected])),
                                affected_change=float(delta[affected].mean()),
                                other_change=float(delta[~affected].mean()),
                                **contrast(delta, affected, regions),
                                trend_adjusted=trend["estimate"], trend_low=trend["ci_low"],
                                trend_high=trend["ci_high"],
                                **sensitivity(later, before, delta, affected, regions)))
    results.sort(key=lambda row: (row["period"], row["flow"]))
    adjust(results)
    adjust(diagnostics)  # Ön dönem kontrolleri ayrı bir sınama ailesi.
    return {"earthquake_groups": groups, "group_trends": annual,
            "pretrends": diagnostics, "did_results": results}


def build(check=False, output=OUTPUT):
    tables = analyze(read_csv(PANEL))
    for name, rows in tables.items():
        records = [{k: f"{v:.8f}" if isinstance(v, float) else v for k, v in row.items()}
                   for row in rows]
        save_csv(output / f"{name}.csv", records, check)


if __name__ == "__main__":
    from . import did_chart

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Dosyaları yazmadan denetle.")
    args = parser.parse_args()
    try:
        build(args.check)
        did_chart.build(args.check)
    except (OSError, ValueError) as error:
        parser.exit(1, f"Hata: {error}\n")
    print("11 ve 70 il • 10 ön dönem kontrolü • 4 farkların farkı • 2 grafik ve 2 harita")
