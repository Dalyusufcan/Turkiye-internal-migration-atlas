"""İzin verilen il verilerini ve web kaynaklarını çevrimdışı açılan tek bir HTML'de topla."""

import argparse
import base64
import gzip
import hashlib
import json
import math
import statistics
from pathlib import Path
from xml.etree import ElementTree as ET

from .build_hazard import CODES, DATA, PROCESSED, load_pga, read_csv
from .build_flows import YEARS, load_flows
from .lab_models import build_lab
from .hazard_models import build_hazard_models
from .istanbul_case import build_istanbul_case
from .migration_maps import geometry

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


def verified_geometry(name, expected):
    raw = gzip.decompress((DATA / "interim" / (name + ".json.gz")).read_bytes())
    if hashlib.sha256(raw).hexdigest() != expected:
        raise ValueError(f"{name} katmanının SHA-256 özeti değişmiş.")
    return json.loads(raw)


def vendor_assets(vendor):
    """Yalnızca manifestoda sabitlenmiş ve doğrulanmış baytları paketle."""
    manifest = json.loads((vendor / "manifest.json").read_bytes())
    assets = {}
    for component in manifest:
        for filename, expected in component["sha256"].items():
            if Path(filename).name != filename or filename in assets:
                raise ValueError("Geçersiz bileşen adı.")
            contents = (vendor / filename).read_bytes()
            if hashlib.sha256(contents).hexdigest() != expected:
                raise ValueError(f"{filename} SHA-256 doğrulaması başarısız.")
            assets[filename] = contents
    return assets


def map_detail(cells, provinces):
    detail = verified_geometry(
        "districts", "88064cb38678b3ac8c320b8055bd1b43a44083f221d8f6238178145eb4eaf4b2")
    urban = verified_geometry(
        "settlements", "3848755122fdd1959f174ff7ec2253be69f9b2419d6156641962835724ab1edc")
    info = detail["byCode"]
    if sorted(info) != CODES or sorted(urban) != CODES or sum(len(p["districts"]) for p in info.values()) != 973:
        raise ValueError("İlçe veya yerleşim katmanı eksik.")
    for code in CODES:
        info[code]["urban"] = urban[code]
    # Izgara düzenini gerçek başlangıç boylamından kur. Kesilmiş SVG etiketleri yuvarlanmıştır.
    points = load_pga()
    x0 = min(p[0] for p in points)
    y0 = min(p[1] for p in points)
    nx = round((max(p[0] for p in points) - x0) * 10) + 1
    ny = round((max(p[1] for p in points) - y0) * 10) + 1
    values = [None] * (nx * ny)
    keys = []
    for lon, lat, value in points:
        ix, iy = round((lon - x0) * 10), round((lat - y0) * 10)
        key = ix + iy * nx
        if (values[key] is not None or not 0 < value <= .8 or not math.isclose(x0 + ix / 10, lon)
                or not math.isclose(y0 + iy / 10, lat)):
            raise ValueError("ESHM20 ızgarasında tutarsızlık.")
        values[key] = value
        keys.append(key)
    counted = set()
    for p in provinces:
        item = info[p["id"]]
        members = item.pop("members")
        if (len(members) != p["sites"] or len(members) != len(set(members)) or counted.intersection(members)
                or min(members) < 0 or max(members) >= len(points)):
            raise ValueError("Model noktalarının il eşlemesi geçersiz.")
        counted.update(members)
        site_values = [points[i][2] for i in members]
        if (round(statistics.fmean(site_values), 8) != p["pga"] or round(min(site_values), 8) != p["low"]
                or round(max(site_values), 8) != p["high"]):
            raise ValueError("Model noktaları il özetinden farklı.")
        item["sd"] = round(statistics.pstdev(site_values), 8)
        # Sabit 0,02 g sınıflar. 0,8 g değeri son sınıfa aittir.
        item["bins"] = [0] * 40
        for z in site_values:
            item["bins"][min(39, round(z * 1_000_000_000) // 20_000_000)] += 1
    detail.update(x0=x0, y0=y0, nx=nx, ny=ny, values=values,
                  cells=[keys[int(item.get("id")[1:])] for item in cells])
    return detail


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
    cells = source.findall(".//{*}g[@id='cells']/{*}path")
    grid = [[p.get("d"), p.get("fill"), p.find("{*}title").text] for p in cells]
    if len(grid) != 8600:
        raise ValueError("Beklenen PGA hücre sayısı 8.600.")
    flows = load_flows(annual)
    return dict(years=YEARS, provinces=provinces, grid=grid, models=models, flows=flows,
                detail=map_detail(cells, provinces), lab=build_lab(provinces, groups),
                hazard=build_hazard_models(provinces, groups),
                istanbul=build_istanbul_case(provinces, flows))


def render():
    assets = vendor_assets(WEB / "vendor")
    style = "\n".join((WEB / name).read_text(encoding="utf-8") for name in ("style.css", "atlas.css", "detail.css", "lab.css", "v5.css", "views.css"))
    for subset in ("latin", "latin-ext"):
        font = f"inter-{subset}-wght-normal.woff2"
        style = style.replace(f"@{subset}@", base64.b64encode(assets[font]).decode())
        for variant in ("normal", "italic"):
            font = f"source-serif-4-{subset}-wght-{variant}.woff2"
            style = style.replace(f"@serif-{subset}-{variant}@", base64.b64encode(assets[font]).decode())
    content = json.dumps(payload(), separators=(",", ":"), ensure_ascii=False, allow_nan=False)
    html = (WEB / "index.html").read_text(encoding="utf-8")
    licenses = "\n".join(assets[f"{s}.LICENSE"].decode() for s in ("inter", "source-serif", "d3"))
    script_hashes = []
    for key, value in (("STYLE", style), ("DATA", content.replace("<", r"\u003c")),
                       ("LICENSES", licenses), ("D3", assets["d3.min.js"].decode()),
                       ("RESEARCH", (WEB / "research.js").read_text(encoding="utf-8")),
                       ("EXPLORE", (WEB / "explore.js").read_text(encoding="utf-8")),
                       ("DETAIL", (WEB / "detail.js").read_text(encoding="utf-8")),
                       ("LAB_SECTION", (WEB / "lab.html").read_text(encoding="utf-8")),
                       ("LAB", (WEB / "lab.js").read_text(encoding="utf-8")),
                       ("VIEWS", (WEB / "views.js").read_text(encoding="utf-8")),
                       ("FIGURES", (WEB / "figures.js").read_text(encoding="utf-8")),
                       ("APP", (WEB / "app.js").read_text(encoding="utf-8"))):
        marker = f"<!--{key}-->"
        if html.count(marker) != 1:
            raise ValueError(f"Şablonda {marker} eksik ya da yineleniyor.")
        if key in {"D3", "APP", "DETAIL", "EXPLORE", "RESEARCH", "LAB", "VIEWS", "FIGURES"}:
            digest = base64.b64encode(hashlib.sha256(value.encode()).digest()).decode()
            script_hashes.append(f"'sha256-{digest}'")
        html = html.replace(marker, value)
    if html.count("@script-hashes@") != 1:
        raise ValueError("Şablonda CSP eksik veya yineleniyor.")
    return html.replace("@script-hashes@", " ".join(script_hashes))


def build(output=ROOT / "dist" / "index.html"):
    html = render()
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_bytes(html.encode("utf-8"))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "dist" / "index.html")
    build(parser.parse_args().output)

