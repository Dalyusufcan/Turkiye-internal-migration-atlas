"""PGA üst çeyreği için il düzeyinde keşifsel değişim karşılaştırması."""
import math
import numpy as np
from scipy.stats import t
from .lab_models import _contrast

def build_hazard_models(provinces, groups):
    """Fix membership using only long-term PGA, never migration outcomes."""
    n = math.ceil(len(provinces) / 4)
    ordered = sorted(provinces, key=lambda p: (-p["pga"], p["id"]))
    codes = {p["id"] for p in ordered[:n]}
    high = np.array([p["id"] in codes for p in provinces], dtype=bool)
    regions = np.array([groups[p["id"]]["nuts2"] for p in provinces])
    results = {}
    for period, indices in (("2023", [5]), ("2024_2025", [6, 7])):
        for direction in ("in", "out"):
            rates = np.array([[p["years"][i][direction + "Rate"] for p in provinces] for i in range(8)])
            delta = rates[indices].mean(axis=0) - rates[:5].mean(axis=0)
            a, b = float(delta[high].mean()), float(delta[~high].mean())
            fit = _contrast(delta, high, regions)
            estimate = a - b
            results[period + "_" + direction] = dict(high_change=a, other_change=b,
                estimate=estimate, ci_low=fit["intervals"]["95"][0], ci_high=fit["intervals"]["95"][1],
                df=fit["df"], p_raw=float(2*t.sf(abs(estimate/fit["se"]), fit["df"])))
    # Holm adjustment over both directions and both periods.
    running = 0.0
    for i, row in enumerate(sorted(results.values(), key=lambda r:r["p_raw"])):
        running = max(running, min(1.0, (len(results)-i)*row["p_raw"]))
        row["p_holm"] = running
    return dict(ids=sorted(codes), cutoff=ordered[n-1]["pga"], high_n=n, other_n=len(provinces)-n,
                high_clusters=len(set(regions[high])), other_clusters=len(set(regions[~high])),
                models=results)
