"""TÜİK NİP tablosundan yıllık çıkış × varış matrislerini oluştur ve il toplamlarıyla doğrula."""

import argparse
import csv
import json
from pathlib import Path

from .build_hazard import CODES, MIGRATION, PROCESSED, read_csv

YEARS = list(range(2018, 2026))
FLOW_FILE = PROCESSED / "migration_flows_2018_2025.csv"
HEADER = ["year", "origin", *CODES]


def convert(rows):
    pairs = {}
    for row in rows:
        year = row["Yil"]
        if year not in YEARS:
            continue
        origin, dest = row["VerenIlKodu"], row["AlanIlKodu"]
        count, reverse = row["AldigiGoc"], row["VerdigiGoc"]
        key = year, origin, dest
        if (key in pairs or origin == dest or not (1 <= origin <= 81 and 1 <= dest <= 81)
                or any(type(x) is not int or x < 0 for x in (count, reverse))
                or row["NetGoc"] != count - reverse):
            raise ValueError(f"Tutarsız akış kaydı {key}")
        pairs[key] = count, reverse
    if len(pairs) != len(YEARS) * 81 * 80:
        raise ValueError("Her yıl için 6.480 farklı yönlü akış gerekli.")
    for (year, origin, dest), (count, reverse) in pairs.items():
        if pairs[year, dest, origin] != (reverse, count):
            raise ValueError(f"Karşılıklı kayıtlar uyuşmuyor {year} {origin} {dest}")
    return [[year, a, *[None if a == b else pairs[year, int(a), int(b)][0] for b in CODES]]
            for year in YEARS for a in CODES]


def validate(matrices, panel):
    """İl içi hareketler kapsam dışı. Gerçek sıfırları boş hücrelerden ayır."""
    if len(matrices) != len(YEARS):
        raise ValueError("Akışlarda yıl eksik.")
    for year, matrix in zip(YEARS, matrices, strict=True):
        if len(matrix) != 81 or any(len(row) != 81 for row in matrix):
            raise ValueError(f"Matris boyutu hatalı {year}")
        for i, row in enumerate(matrix):
            if row[i] is not None or any(type(n) is not int or n < 0 for j, n in enumerate(row) if j != i):
                raise ValueError(f"Geçersiz akış {year} {CODES[i]}")
        for i, code in enumerate(CODES):
            record = panel[code, year]
            incoming = sum(row[i] for j, row in enumerate(matrix) if j != i)
            outgoing = sum(n for j, n in enumerate(matrix[i]) if j != i)
            if incoming != int(record["in_migration"]) or outgoing != int(record["out_migration"]):
                raise ValueError(f"İl toplamı uyuşmuyor {year} {code}")


def load_flows(panel, path=FLOW_FILE):
    with path.open(encoding="utf-8", newline="") as f:
        reader = csv.reader(f)
        if next(reader, []) != HEADER:
            raise ValueError("Akış sütunları il kodu sırasıyla verilmeli.")
        rows = list(reader)
    if [r[:2] for r in rows] != [[str(y), c] for y in YEARS for c in CODES]:
        raise ValueError("Akış satırlarında yıl veya il hatası.")
    matrix = [[[int(v) if v else None for v in r[2:]] for r in rows[i:i+81]]
              for i in range(0, len(rows), 81)]
    validate(matrix, panel)
    return matrix


def build(source, output=FLOW_FILE):
    rows = convert(json.loads(source.read_text(encoding="utf-8-sig"))["data"])
    panel = {(r["province_id"], int(r["year"])): r for r in read_csv(MIGRATION)}
    matrices = [[r[2:] for r in rows[i:i+81]] for i in range(0, len(rows), 81)]
    validate(matrices, panel)
    with output.open("w", encoding="utf-8", newline="") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(HEADER)
        writer.writerows(rows)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="TÜİK Nüfus İstatistikleri Portalı JSON yanıtı")
    build(parser.parse_args().source)
