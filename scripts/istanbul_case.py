"""Descriptive Istanbul case study derived from the same atlas source data."""
from statistics import fmean

PERIODS = {"baseline": range(5), "2023": [5], "2024_2025": [6, 7]}
METRICS = ("inRate", "outRate", "netRate", "arrivals", "departures", "net")


def build_istanbul_case(provinces, flows):
    """Use all observed inter-province flows; no single-province significance test."""
    index = next(i for i, p in enumerate(provinces) if p["id"] == "34")
    city = provinces[index]
    peers = [p for p in provinces if p["id"] != "34"]
    ranked = sorted(provinces, key=lambda p: (-p["pga"], p["id"]))
    other_annual = {field: [fmean(p["years"][i][field] for p in peers) for i in range(8)]
                    for field in METRICS[:3]}
    periods = {}
    for label, indices in PERIODS.items():
        mean = {field: fmean(city["years"][i][field] for i in indices) for field in METRICS}
        peer_mean = {field: fmean(values[i] for i in indices) for field, values in other_annual.items()}
        directions = {}
        for direction, field in (("in", "arrivals"), ("out", "departures")):
            connections = []
            for j, p in enumerate(provinces):
                if j == index:
                    continue
                total = sum(flows[i][j][index] if direction == "in" else flows[i][index][j]
                            for i in indices)
                connections.append(dict(id=p["id"], total=total, annual=total/len(indices),
                                        high=p["pga"] >= .2))
            total = sum(r["total"] for r in connections)
            assert total == sum(city["years"][i][field] for i in indices)
            high_total = sum(r["total"] for r in connections if r["high"])
            directions[direction] = dict(total=total, high_share=high_total/total,
                                         top=sorted(connections, key=lambda r: (-r["total"],r["id"]))[:3])
        periods[label] = dict(mean=mean, other=peer_mean, flows=directions)
    return dict(id="34", rank=next(i+1 for i,p in enumerate(ranked) if p["id"] == "34"),
                other_annual=other_annual, periods=periods)
