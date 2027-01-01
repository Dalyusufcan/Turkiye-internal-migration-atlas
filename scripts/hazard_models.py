"""Exploratory contrasts for three long-term seismic hazard definitions."""
import math

import numpy as np
from scipy.stats import t

from .lab_models import _contrast


def _holm(rows, field):
    """Monotone Holm adjustment for a named family of tests."""
    running = 0.0
    for i, row in enumerate(sorted(rows, key=lambda r: r["p_raw"])):
        running = max(running, min(1.0, (len(rows) - i) * row["p_raw"]))
        row[field] = running


def build_hazard_models(provinces, groups):
    """Membership depends on PGA only; all threshold definitions are exploratory."""
    ordered = sorted(provinces, key=lambda p: (-p["pga"], p["id"]))
    n = len(provinces)
    definitions = {
        "fixed_020": (0.20, {p["id"] for p in ordered if p["pga"] >= 0.20}),
        "top_third": (ordered[math.ceil(n / 3) - 1]["pga"],
                      {p["id"] for p in ordered[:math.ceil(n / 3)]}),
        "top_quartile": (ordered[math.ceil(n / 4) - 1]["pga"],
                         {p["id"] for p in ordered[:math.ceil(n / 4)]}),
    }
    # Freeze national memberships before excluding any observations.
    remaining = [p for p in provinces if not p["affected"]]
    return dict(primary="fixed_020",
                groups=_estimate(provinces, groups, definitions),
                outside=_estimate(remaining, groups, definitions),
                outside_clusters=len({groups[p["id"]]["nuts2"] for p in remaining}))


def _estimate(provinces, groups, definitions):
    """Recompute inference and both Holm families independently per sample."""
    regions = np.array([groups[p["id"]]["nuts2"] for p in provinces])
    rates = {
        direction: np.array([[p["years"][i][direction + "Rate"] for p in provinces] for i in range(8)])
        for direction in ("in", "out")
    }
    output = {}
    for key, (cutoff, codes) in definitions.items():
        high = np.array([p["id"] in codes for p in provinces], dtype=bool)
        results = {}
        for period, indices in (("2023", [5]), ("2024_2025", [6, 7])):
            for direction, rate in rates.items():
                delta = rate[indices].mean(axis=0) - rate[:5].mean(axis=0)
                a, b = float(delta[high].mean()), float(delta[~high].mean())
                fit = _contrast(delta, high, regions)
                estimate = a - b
                results[period + "_" + direction] = dict(
                    high_change=a, other_change=b, estimate=estimate,
                    ci_low=fit["intervals"]["95"][0], ci_high=fit["intervals"]["95"][1],
                    df=fit["df"], p_raw=float(2*t.sf(abs(estimate/fit["se"]), fit["df"])))
        _holm(list(results.values()), "p_holm")
        output[key] = dict(ids=sorted(p["id"] for p in provinces if p["id"] in codes), cutoff=cutoff, high_n=int(high.sum()),
                           other_n=int((~high).sum()), high_clusters=len(set(regions[high])),
                           other_clusters=len(set(regions[~high])), models=results)
    # Joint adjustment guards against choosing whichever threshold gives the smallest p.
    _holm([r for group in output.values() for r in group["models"].values()], "p_holm_all")
    return output
