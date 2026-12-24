"""İl düzeyinde göç hızı değişimini hesapla ve uzun dönemli PGA ile ilişkisini sına."""

import argparse
import math
import re
from collections import defaultdict
from statistics import fmean, median

from scipy.stats import spearmanr, t

from . import migration_chart
from .build_hazard import CODES, DATA, PROCESSED, read_csv, save_csv

PANEL = PROCESSED / "analysis_dataset.csv"
OUTPUT = DATA / "analysis"
BASELINE = (2018, 2019, 2020, 2021, 2022)
WINDOWS = {"2023": (2023,), "2024_2025": (2024, 2025)}
FLOWS = ("in", "out")


def province_changes(panel):
    """Sekiz yıllık hızları il başına bir satıra indir. Yıllar eşit ağırlıklıdır."""
    observations = {(r["province_id"], int(r["year"])): r for r in panel}
    expected = {(code, y) for code in CODES for y in range(2018, 2026)}
    if len(panel) != len(expected) or observations.keys() != expected:
        raise ValueError("2018–2025 döneminde 648 benzersiz il-yıl kaydı gerekli.")
    changes = []
    for code in CODES:
        years = {y: observations[code, y] for y in range(2018, 2026)}
        for key in ("province", "nuts2", "mean_pga_g", "pga_475_g"):
            if len({r[key] for r in years.values()}) != 1:
                raise ValueError(f"{code} için {key} yıllar arasında tutarsız.")
        first = years[2018]
        row = {k: first[k] for k in ("province_id", "province", "nuts2")}
        if not re.fullmatch(r"TR[1-9A-C][0-9]", row["nuts2"]):
            raise ValueError(f"{code} bölge kodu geçersiz.")
        for key in ("mean_pga_g", "pga_475_g"):
            row[key] = float(first[key])
            if not 0 < row[key] < math.inf:
                raise ValueError(f"{code} için {key} geçersiz.")
        for flow in FLOWS:
            rates = {y: float(r[f"{flow}_rate_per_1000"]) for y, r in years.items()}
            if not all(0 <= rate < math.inf for rate in rates.values()):
                raise ValueError(f"{code} için geçersiz göç hızı.")
            base = fmean(rates[y] for y in BASELINE)
            row[f"{flow}_pre"] = base
            row[f"{flow}_pre_no_2020"] = fmean(rates[y] for y in BASELINE if y != 2020)
            for period, dates in WINDOWS.items():
                level = fmean(rates[y] for y in dates)
                row[f"{flow}_{period}"] = level
                row[f"{flow}_delta_{period}"] = level - base
        changes.append(row)
    if len({r["nuts2"] for r in changes}) != 26:
        raise ValueError("26 farklı İBBS Düzey 2 bölgesi bekleniyor.")
    return changes


def slope(x, y):
    """Sabit terimli tek değişkenli doğrusal modelin eğimi."""
    xc, yc = fmean(x), fmean(y)
    denom = math.fsum((xi - xc)**2 for xi in x)
    if not denom:
        raise ValueError("Sabit PGA ile eğim hesaplanamaz.")
    return math.fsum((xi - xc) * (yi - yc) for xi, yi in zip(x, y, strict=True)) / denom


def cluster_fit(x, y, regions):
    """İBBS-2 içinde bağımlılığa izin veren CR1 standart hatası ve iki taraflı t sınaması."""
    beta = slope(x, y)
    xbar, ybar = fmean(x), fmean(y)
    n = len(x)
    sxx = math.fsum((xi - xbar)**2 for xi in x)
    residuals = [yi - ybar - beta * (xi - xbar) for xi, yi in zip(x, y)]
    scores = defaultdict(float)
    for xi, error, region in zip(x, residuals, regions, strict=True):
        scores[region] += (xi - xbar) * error
    g = len(scores)
    if n <= 2 or g < 2:
        raise ValueError("Küme sayısı veya gözlem sayısı yetersiz.")
    correction = (g / (g - 1)) * ((n - 1) / (n - 2))
    se = math.sqrt(correction * math.fsum(s**2 for s in scores.values())) / sxx
    if not se or not math.isfinite(se):
        raise ValueError("Eğimin standart hatası hesaplanamadı.")
    margin = float(t.ppf(0.975, g - 1)) * se
    p_value = 2 * float(t.sf(abs(beta / se), g - 1))
    sst = math.fsum((yi - ybar)**2 for yi in y)
    r2 = 1 - math.fsum(e**2 for e in residuals) / sst
    return dict(n=n, clusters=g, intercept=ybar - beta * xbar, beta_per_01g=beta,
                se_cr1=se, ci_low=beta - margin, ci_high=beta + margin,
                p_raw=p_value, r_squared=r2, spearman_rho=float(spearmanr(x, y).statistic))


def holm(p_values):
    """Holm düzeltmesini küçükten büyüğe uygula ve başlangıç sırasına dön."""
    m = len(p_values)
    adjusted = [0.0] * m
    running = 0.0
    for rank, index in enumerate(sorted(range(m), key=p_values.__getitem__)):
        if not 0 <= p_values[index] <= 1:
            raise ValueError("Geçersiz p değeri.")
        running = max(running, (m - rank) * p_values[index])
        adjusted[index] = min(1.0, running)
    return adjusted


def analyze(changes):
    """Dört ana sınama yap. Duyarlılık hesaplarını yalnızca eğim olarak ver."""
    x = [10 * r["mean_pga_g"] for r in changes]  # 1 birim = 0,10 g
    weighted_x = [10 * r["pga_475_g"] for r in changes]
    regions = [r["nuts2"] for r in changes]
    groups = sorted(set(regions))
    summaries, models = [], []
    for period in WINDOWS:
        for flow in FLOWS:
            pre = [r[f"{flow}_pre"] for r in changes]
            later = [r[f"{flow}_{period}"] for r in changes]
            delta = [r[f"{flow}_delta_{period}"] for r in changes]
            summaries.append(dict(period=period, flow=flow, n=len(changes),
                                  baseline_mean=fmean(pre), period_mean=fmean(later),
                                  mean_change=fmean(delta), median_change=median(delta),
                                  increased=sum(v > 0 for v in delta),
                                  decreased=sum(v < 0 for v in delta),
                                  unchanged=sum(v == 0 for v in delta)))
            fit = cluster_fit(x, delta, regions)
            no_2020 = [r[f"{flow}_{period}"] - r[f"{flow}_pre_no_2020"] for r in changes]
            omitted = []
            for group in groups:
                keep = [i for i, region in enumerate(regions) if region != group]
                omitted.append((slope([x[i] for i in keep], [delta[i] for i in keep]), group))
            low, high = min(omitted), max(omitted)
            models.append(dict(period=period, flow=flow, **fit,
                               beta_no_2020=slope(x, no_2020),
                               beta_population_pga=slope(weighted_x, delta),
                               beta_drop_min=low[0], dropped_min=low[1],
                               beta_drop_max=high[0], dropped_max=high[1]))
    for row, p in zip(models, holm([r["p_raw"] for r in models])):
        row["p_holm"] = p
    return summaries, models


def build(check=False, output=OUTPUT):
    panel = read_csv(PANEL)
    changes = province_changes(panel)
    summaries, models = analyze(changes)
    annual = []
    for year in range(2018, 2026):
        rows = [r for r in panel if int(r["year"]) == year]
        annual.append(dict(year=year, movers=sum(int(r["in_migration"]) for r in rows),
                           in_mean=fmean(float(r["in_rate_per_1000"]) for r in rows),
                           out_mean=fmean(float(r["out_rate_per_1000"]) for r in rows)))
    for name, rows in (("annual_profile", annual), ("province_changes", changes), ("period_summary", summaries),
                       ("pga_tests", models)):
        records = [{k: f"{v:.8f}" if isinstance(v, float) else v for k, v in row.items()}
                   for row in rows]
        save_csv(output / f"{name}.csv", records, check)
    return len(changes), len(models)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Dosyaları yazmadan denetle.")
    args = parser.parse_args()
    try:
        n, m = build(args.check)
        migration_chart.build(args.check)
    except (OSError, ValueError) as error:
        parser.exit(1, f"Hata: {error}\n")
    print(f"{n} il • {m} PGA sınaması • Holm düzeltmesi")
