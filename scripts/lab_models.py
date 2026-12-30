"""Precompute reproducible exploratory group comparisons for the offline atlas."""
from itertools import product

import numpy as np
from scipy.stats import t

BASELINES = {"full": [2018, 2019, 2020, 2021, 2022],
             "no2020": [2018, 2019, 2021, 2022],
             "recent": [2021, 2022], "last": [2022]}
PERIODS = {"2023": [2023], "2024": [2024], "2025": [2025],
           "2024_2025": [2024, 2025]}
METRICS = ("outRate", "inRate", "netRate")
EXCLUSIONS = ("all", "omit44_31", "separate")
WEIGHTS = ("equal", "pop2022")


def _contrast(values, affected, regions):
    # Same unweighted CR2 contrast and Satterthwaite df as analyze_did.contrast.
    membership = np.unique(regions)[:, None] == regions
    weights = np.zeros(membership.shape)
    for group, sign in ((affected, 1), (~affected, -1)):
        block = membership[:, group]
        if not group.any() or len(np.unique(regions[group])) < 2:
            raise ValueError("Her grup en az iki bölgeye yayılmalıdır.")
        share = block.mean(axis=1, keepdims=True)
        weights[:, group] = sign * (block - share) / (group.sum() * np.sqrt(1 - share))
    gram = weights @ weights.T
    df = float(np.trace(gram) ** 2 / np.sum(gram ** 2))
    residual = values.copy()
    for group in (affected, ~affected):
        residual[group] -= values[group].mean()
    se = float(np.linalg.norm(weights @ residual))
    estimate = float(values[affected].mean() - values[~affected].mean())
    if not np.isfinite(se) or se <= 0:
        raise ValueError("Kümelenmiş standart hata hesaplanamadı.")
    return {"se": se, "df": df,
            "intervals": {str(level): [estimate - se * float(t.ppf((1 + level / 100) / 2, df)),
                                       estimate + se * float(t.ppf((1 + level / 100) / 2, df))]
                          for level in (90, 95, 99)}}


def build_lab(provinces, groups):
    """Input is the canonical 81-province, eight-year build_site payload."""
    assert len(provinces) == len(groups) == 81
    ids = np.array([p["id"] for p in provinces])
    affected = np.array([p["affected"] for p in provinces], dtype=bool)
    regions = np.array([groups[p["id"]]["nuts2"] for p in provinces])
    assert len(set(ids)) == 81 and len(set(regions)) == 26 and affected.sum() == 11
    for p in provinces:
        g = groups[p["id"]]
        assert p["name"] == g["province"] and p["affected"] == bool(int(g["affected"]))
    pop = np.array([p["years"][4]["pop"] for p in provinces], dtype=float)
    rates = {metric: np.array([[p["years"][i][metric] for p in provinces]
                               for i in range(8)]) for metric in METRICS}
    samples = {"all": np.ones(81, dtype=bool),
               "omit44_31": ~np.isin(ids, ["44", "31"]),
               "separate": affected | ~np.isin(regions, regions[affected])}
    def avg(a, group, w):
        return float(np.average(a[group], weights=w[group]))

    models = {}
    for metric, base, period, sample, weight in product(METRICS, BASELINES, PERIODS, EXCLUSIONS, WEIGHTS):
        keep = samples[sample]
        group, reg = affected[keep], regions[keep]
        w = pop[keep] if weight == "pop2022" else np.ones(int(keep.sum()))
        a = rates[metric][:, keep]
        before = a[np.array(BASELINES[base])-2018].mean(axis=0)
        after = a[np.array(PERIODS[period])-2018].mean(axis=0)
        change = after - before
        c1, c0 = avg(change, group, w), avg(change, ~group, w)
        annual = [[avg(v, group, w), avg(v, ~group, w)] for v in a]
        omitted = []
        for r in np.unique(reg):
            remaining = reg != r
            if (group & remaining).any() and (~group & remaining).any():
                g1, g0 = group & remaining, ~group & remaining
                omitted.append([str(r), avg(change, g1, w)-avg(change, g0, w)])
        omitted.sort(key=lambda row: row[1])
        result = dict(estimate=c1-c0, affectedChange=c1, otherChange=c0,
                      affectedN=int(group.sum()), otherN=int((~group).sum()),
                      clusters=len(set(reg)), treatedClusters=len(set(reg[group])),
                      annual=annual, omitRange=[omitted[0], omitted[-1]])
        # Population weighted comparison is descriptive only: do not apply
        # equal-province CR2 inference to a different estimand.
        result.update(_contrast(change, group, reg) if weight == "equal" else
                      dict(se=None, df=None, intervals=None))
        models["|".join((metric, base, period, sample, weight))] = result
    return dict(regions={p["id"]: str(r) for p, r in zip(provinces, regions)},
                models=models)
