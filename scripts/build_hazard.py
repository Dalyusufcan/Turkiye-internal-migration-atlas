"""İl bazında ESHM20 nokta ortalamasını ve nüfus ağırlıklı PGA'yı göç paneline ekle."""

import argparse
import csv
import gzip
import hashlib
import io
import json
import math
from collections import defaultdict
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "data"
ESHM = DATA / "raw/eshm20/eshm20_pga_475.json.gz"
SHA_PGA = "3a2e545d0860f76f43eef22a0eef275e344b0be9485c1ca5fc9d25148c7d5196"
WEIGHTS = DATA / "interim/tuik_2022_weights.csv.gz"
COVERAGE = DATA / "quality/grid_matching_2022.csv"
PROCESSED = DATA / "processed"
MIGRATION = PROCESSED / "internal_migration_2018_2025.csv"
GRID = PROCESSED / "pga_475_provinces.csv"
CODES = [f"{i:02d}" for i in range(1, 82)]


def load_pga():
    raw = gzip.decompress(ESHM.read_bytes())
    if hashlib.sha256(raw).hexdigest() != SHA_PGA:
        raise ValueError("ESHM20 yanıtı beklenen sürümle eşleşmiyor.")
    response = json.loads(raw)
    meta = response["metadata"]
    expected = dict(model_id=81, timespan=1, poe=0.002103, soil_type="rock_vs30_800ms-1",
                    aggregation_type="arithmetic", aggregation_level=0.5)
    if meta["imt"].strip() != "PGA" or any(meta[k] != v for k, v in expected.items()):
        raise ValueError("PGA katmanının parametreleri hatalı.")
    points = [(p["lon"], p["lat"], p["value"]) for p in response["points"]]
    if (len(points) != 10680 or len({p[:2] for p in points}) != len(points)
            or any(not (25.5 <= x <= 45 and 35.5 <= y <= 42.5 and 0 < v < math.inf)
                   for x, y, v in points)):
        raise ValueError("PGA katmanı eksik veya tutarsız.")
    return points


def read_csv(path):
    opener = gzip.open if path.suffix == ".gz" else open
    with opener(path, "rt", encoding="utf-8", newline="") as source:
        return list(csv.DictReader(source))


def save_csv(path, records, check):
    buf = io.StringIO(newline="")
    out = csv.DictWriter(buf, fieldnames=list(records[0]), lineterminator="\n")
    out.writeheader()
    out.writerows(records)
    data = buf.getvalue().encode("utf-8")
    compressed = path.suffix == ".gz"
    if check:
        current = path.read_bytes()
        if data != (gzip.decompress(current) if compressed else current):
            raise ValueError(f"{path.name} güncel değil.")
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(gzip.compress(data, mtime=0) if compressed else data)


def weighted_rates(points, weights):
    """Aynı il ve PGA noktası için nüfus toplamlarıyla iki ortalama hesapla."""
    sites = set()
    by_code = defaultdict(list)
    for row in weights:
        code = row["province_id"]
        site = int(row["site_index"])
        n = int(row["population"])
        boundary = int(row["boundary_population"])
        if code not in CODES or not 0 <= site < len(points) or (code, site) in sites:
            raise ValueError(f"Geçersiz veya yinelenen il–nokta anahtarı: {code}/{site}")
        if n <= 0 or not 0 <= boundary <= n:
            raise ValueError(f"{code}/{site} nüfus ağırlığı hatalı.")
        sites.add((code, site))
        by_code[code].append((points[site][2], n, n - boundary))

    result = {}
    for code, rows in by_code.items():
        total = sum(n for _, n, _ in rows)
        inside = sum(k for _, _, k in rows)
        if inside <= 0:
            raise ValueError(f"{code} için tek ile düşen nüfus hücresi yok.")
        mean = math.fsum(value * n for value, n, _ in rows) / total
        strict = math.fsum(value * k for value, _, k in rows) / inside
        result[code] = (mean, strict, total, inside, len(rows))
    return result


def build_tables(panel, rates, coverage, grid):
    keys = [(int(r["year"]), r["province_id"]) for r in panel]
    expected = {(year, code) for year in range(2018, 2026) for code in CODES}
    if len(keys) != len(expected) or set(keys) != expected:
        raise ValueError("Göç panelinde 648 benzersiz il-yıl anahtarı bekleniyor.")
    if sorted(rates) != CODES or sorted(r["province_id"] for r in coverage) != CODES:
        raise ValueError("Tüm 81 il için birer gösterge ve kontrol satırı bekleniyor.")
    if (sorted(r["province_id"] for r in grid) != CODES
            or len({r["nuts2"] for r in grid}) != 26
            or sum(int(r["site_count"]) for r in grid) != 8111):
        raise ValueError("PGA özetinde 81 il, 26 bölge ve 8.111 nokta bekleniyor.")
    by_code = {r["province_id"]: r for r in grid}
    baseline = {r["province_id"]: r for r in panel if r["year"] == "2022"}
    controls = {r["province_id"]: r for r in coverage}
    provinces = {}
    for code in CODES:
        mean, strict, total, inside, n_sites = rates[code]
        ref = baseline[code]
        qa = controls[code]
        summary = by_code[code]
        if (summary["province"] != ref["province"] or int(summary["site_count"]) <= 0
                or not 0 < float(summary["min_pga_g"]) <= float(summary["mean_pga_g"])
                <= float(summary["max_pga_g"]) < math.inf):
            raise ValueError(f"{code} için il adı veya PGA özeti tutarsız.")
        if (total != int(qa["weighted_population"])
                or total - inside != int(qa["boundary_population"])
                or not 0 <= float(qa["max_pga_km"]) <= 10
                or not 0 <= float(qa["max_border_km"]) <= 10):
            raise ValueError(f"{code} ilinde ağırlık veya mesafe kontrolü başarısız.")
        provinces[code] = dict(
            province_id=code, province=ref["province"],
            pga_475_g=f"{mean:.8f}", pga_475_interior_g=f"{strict:.8f}",
            abs_diff_g=f"{abs(mean - strict):.8f}", pga_sites=n_sites,
            weighted_population=total, adnks_2022=int(ref["population"]),
            weight_to_adnks_pct=f"{100 * total / int(ref['population']):.4f}",
        )

    joined = []
    for row in panel:
        hazard = provinces[row["province_id"]]
        if row["province"] != hazard["province"]:
            raise ValueError("Aynı il kodu için farklı adlar var.")
        summary = by_code[row["province_id"]]
        joined.append(dict(row, pga_475_g=hazard["pga_475_g"],
                           pga_475_interior_g=hazard["pga_475_interior_g"],
                           mean_pga_g=summary["mean_pga_g"], nuts2=summary["nuts2"]))
    return list(provinces.values()), joined


def build(check=False, output=PROCESSED):
    rates = weighted_rates(load_pga(), read_csv(WEIGHTS))
    provinces, joined = build_tables(read_csv(MIGRATION), rates, read_csv(COVERAGE), read_csv(GRID))
    save_csv(output / "earthquake_hazard.csv", provinces, check)
    save_csv(output / "analysis_dataset.csv", joined, check)
    return len(provinces), len(joined)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Dosyaları değiştirmeden doğrula.")
    args = parser.parse_args()
    try:
        count, rows = build(args.check)
    except (OSError, ValueError) as error:
        parser.exit(1, f"Hata: {error}\n")
    print(f"ESHM20 • Nokta ortalaması ve nüfus ağırlıklı PGA • {count} il • {rows} il-yıl kaydı")
