"""İzin verilen il verilerini ve web kaynaklarını çevrimdışı açılan tek bir HTML'de topla."""

import argparse
import base64
import json
from pathlib import Path
from xml.etree import ElementTree as ET

from .build_hazard import CODES, DATA, PROCESSED, read_csv
from .migration_maps import geometry
from .build_flows import YEARS, load_flows

ROOT = DATA.parent
WEB = ROOT / "site"
DOCS = ROOT / "docs"
RESULTS = DATA / "analysis"


def keyed(path):
    rows = read_csv(path)
    by_code = {r["province_id"]: r for r in rows}
    if sorted(by_code) != CODES or len(rows) != len(CODES):
        raise ValueError(f"{path.name} il kodları eksik veya yineleniyor.")
    return by_code


def payload():
    paths, labels, _ = geometry(DOCS / "pga_475_provinces.svg")
    # Dar iller için sayısal etiket kıyıya taşınmış olsa da işaretçi ilin içinde kalır.
    anchors = ET.parse(DOCS / "pga_475_provinces.svg").findall(".//{*}g[@id='labels']/{*}circle")
    callouts = {code: [float(dot.get("cx")), float(dot.get("cy"))]
                for code, dot in zip(("77", "79"), anchors, strict=True)}
    groups = keyed(RESULTS / "earthquake_groups.csv")
    pga = keyed(PROCESSED / "pga_475_provinces.csv")
    rows = read_csv(PROCESSED / "internal_migration_2018_2025.csv")
    annual = {(r["province_id"], int(r["year"])): r for r in rows}
    if len(rows) != 648 or annual.keys() != {(c, y) for c in CODES for y in YEARS}:
        raise ValueError("Panelde 81 il ve 8 tam yıl gerekli.")
    provinces = []
    for code in CODES:
        name = groups[code]["province"]
        records = [annual[code, year] for year in YEARS]
        if any(r["province"] != name for r in [*records, pga[code]]):
            raise ValueError(f"{code} il adı tutarsız.")
        x, y, _ = labels[code]
        provinces.append(dict(
            id=code, name=name, affected=bool(int(groups[code]["affected"])),
            path=paths[code], anchor=callouts.get(code), x=float(x), y=round(float(y) - 4.8, 1),
            pga=float(pga[code]["mean_pga_g"]), sites=int(pga[code]["site_count"]),
            low=float(pga[code]["min_pga_g"]), high=float(pga[code]["max_pga_g"]),
            years=[dict(pop=int(r["population"]), arrivals=int(r["in_migration"]),
                        departures=int(r["out_migration"]), net=int(r["net_migration"]),
                        netRate=float(r["net_rate_per_1000"]), inRate=float(r["in_rate_per_1000"]),
                        outRate=float(r["out_rate_per_1000"])) for r in records]))
    if sum(p["affected"] for p in provinces) != 11:
        raise ValueError("SBB grubu 11 il olmalı.")
    models = {}
    for key, file, fields in (
        ("did", "did_results", ["estimate", "ci_low", "ci_high", "p_holm", "trend_adjusted",
                                "trend_low", "trend_high", "affected_change", "other_change"]),
        ("pga", "pga_tests", ["intercept", "r_squared", "beta_per_01g", "ci_low", "ci_high", "p_holm"])):
        models[key] = {r["period"] + "_" + r["flow"]: {k: float(r[k]) for k in fields}
                       for r in read_csv(RESULTS / f"{file}.csv")}
        if set(models[key]) != {s+"_"+f for s in ("2023", "2024_2025") for f in ("in", "out")}:
            raise ValueError("Eksik model sonucu.")
    source = ET.parse(DOCS / "pga_475.svg")
    grid = [[p.get("d"), p.get("fill"), p.find("{*}title").text] for p in
            source.findall(".//{*}g[@id='cells']/{*}path")]
    if len(grid) != 8600:
        raise ValueError("Beklenen PGA hücre sayısı 8.600.")
    return dict(years=YEARS, provinces=provinces, grid=grid, models=models, flows=load_flows(annual))


def render():
    vendor = WEB / "vendor"
    style = "\n".join((WEB / name).read_text(encoding="utf-8") for name in ("style.css", "atlas.css"))
    for subset in ("latin", "latin-ext"):
        font = vendor / f"inter-{subset}-wght-normal.woff2"
        style = style.replace(f"@{subset}@", base64.b64encode(font.read_bytes()).decode())
        for variant in ("normal", "italic"):
            font = vendor / f"source-serif-4-{subset}-wght-{variant}.woff2"
            style = style.replace(f"@serif-{subset}-{variant}@", base64.b64encode(font.read_bytes()).decode())
    content = json.dumps(payload(), separators=(",", ":"), ensure_ascii=False, allow_nan=False)
    html = (WEB / "index.html").read_text(encoding="utf-8")
    licenses = "\n".join((vendor / f"{s}.LICENSE").read_text(encoding="utf-8") for s in ("inter", "source-serif", "d3"))
    for key, value in (("STYLE", style), ("DATA", content.replace("<", r"\u003c")),
                       ("LICENSES", licenses), ("D3", (vendor / "d3.min.js").read_text(encoding="utf-8")),
                       ("RESEARCH", (WEB / "research.js").read_text(encoding="utf-8")),
                       ("EXPLORE", (WEB / "explore.js").read_text(encoding="utf-8")),
                       ("APP", (WEB / "app.js").read_text(encoding="utf-8"))):
        marker = f"<!--{key}-->"
        if html.count(marker) != 1:
            raise ValueError(f"Şablonda {marker} eksik ya da yineleniyor.")
        html = html.replace(marker, value)
    return html


def build(output=ROOT / "dist" / "index.html"):
    html = render()
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_bytes(html.encode("utf-8"))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "dist" / "index.html")
    build(parser.parse_args().output)
