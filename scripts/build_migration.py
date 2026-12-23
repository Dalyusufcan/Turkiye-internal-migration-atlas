"""İki TÜİK çalışma kitabından 2018–2025 il-yıl panelini üretir."""

import argparse
import csv
import hashlib
import io
import math
from pathlib import Path

import xlrd

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data/raw/tuik/migration"
OUTPUT = ROOT / "data/processed"
PANEL = "internal_migration_2018_2025.csv"
HISTORY = "tuik_ic_goc_2008_2024.xls"
LATEST = "tuik_ic_goc_2025.xls"
SHA256 = {
    HISTORY: "7f3d49bd422d726d7e9285a527a5f726d305c29ba0fccad0fcf3610575c423bb",
    LATEST: "3baefd6625110dec67a60ae1be3d9ca10ddc757b604c51d1893b5c3cd5dedc76",
}
N_PROVINCES = 81
TOTAL = "Toplam-Total"


def read_sheet(path, sheet_name):
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != SHA256[path.name]:
        raise ValueError(f"{path.name} değişmiş. data/sources.md ile karşılaştırın.")
    book = xlrd.open_workbook(file_contents=data)
    sheet = book.sheet_by_name(sheet_name)
    return [sheet.row_values(i) for i in range(sheet.nrows)]


def annual_blocks(raw=RAW):
    """Her yıl için önce ulusal toplamı, sonra 81 il satırını döndürür."""
    history = read_sheet(raw / HISTORY, "163")
    latest = read_sheet(raw / LATEST, "t2")
    if not latest[0][0].endswith(", 2025") or latest[3][0] != TOTAL:
        raise ValueError("t2 sayfasında 2025 başlığı veya toplam satırı bulunamadı.")

    blocks = {}
    for year in range(2018, 2025):
        # (1) işaretli dönemlerde yabancı nüfus kapsamda. Bitiş yılı kullanılır.
        label = f"{year - 1}-{year}(1)"
        starts = [i for i, row in enumerate(history) if row[:2] == [label, TOTAL]]
        if len(starts) != 1:
            raise ValueError(f"{label} için tek bir toplam satırı bekleniyor.")
        start = starts[0]
        blocks[year] = [row[1:] for row in history[start:start + 1 + N_PROVINCES]]
    blocks[2025] = latest[3:4 + N_PROVINCES]
    return blocks


def province_codes(latest):
    # Kimliği doğrulanmış 2025 tablosunun il sırası sabit referanstır.
    # Diğer yıllar bu anahtara ad üzerinden bağlanır.
    names = [row[0] for row in latest[1:]]
    if len(names) != N_PROVINCES or len(set(names)) != N_PROVINCES or not all(names):
        raise ValueError("2025 referansında 81 farklı il adı bekleniyor.")
    return {name: f"{i:02d}" for i, name in enumerate(names, 1)}


def check_values(year, row):
    name, population, incoming, outgoing, net, rate = row
    location = f"{year} / {name}"
    if not all(isinstance(x, (int, float)) and math.isfinite(x) for x in row[1:]):
        raise ValueError(f"{location} eksik veya geçersiz sayısal değer.")
    if not all(float(x).is_integer() for x in row[1:5]):
        raise ValueError(f"{location} kişi sayıları tam sayı olmalı.")
    base = population - net / 2
    if population <= 0 or base <= 0 or incoming < 0 or outgoing < 0:
        raise ValueError(f"{location} geçersiz nüfus veya göç sayısı.")
    if incoming - outgoing != net:
        raise ValueError(f"{location} net göç tutarsız.")
    if not math.isclose(1000 * net / base, rate, rel_tol=0, abs_tol=1e-9):
        raise ValueError(f"{location} net göç hızı tutarsız.")
    return base


def process_year(year, block, codes):
    total, *provinces = block
    if len(provinces) != N_PROVINCES or {r[0] for r in provinces} != set(codes):
        raise ValueError(f"{year} il listesinde eksik, yinelenen veya tanımsız il var.")
    check_values(year, total)
    period = "pre" if year < 2023 else "event" if year == 2023 else "post"
    records = []
    for row in provinces:
        base = check_values(year, row)
        name, population, incoming, outgoing, net, rate = row
        records.append({
            "year": year,
            "province_id": codes[name],
            "province": name,
            "population": int(population),
            "in_migration": int(incoming),
            "out_migration": int(outgoing),
            "net_migration": int(net),
            "net_rate_per_1000": rate,
            "in_rate_per_1000": 1000 * incoming / base,
            "out_rate_per_1000": 1000 * outgoing / base,
            "period": period,
        })

    sums = [sum(row[i] for row in provinces) for i in range(1, 5)]
    if sums != total[1:5] or sums[1] != sums[2] or sums[3] != 0:
        raise ValueError(f"{year} il toplamları Türkiye satırıyla tutarsız.")
    return sorted(records, key=lambda r: r["province_id"])


def build_panel(raw=RAW):
    blocks = annual_blocks(raw)
    codes = province_codes(blocks[2025])
    provinces = [{"province_id": code, "province": name} for name, code in codes.items()]
    panel = []
    for year, block in blocks.items():
        panel.extend(process_year(year, block, codes))
    return provinces, panel


def csv_bytes(records):
    buffer = io.StringIO(newline="")
    writer = csv.DictWriter(buffer, fieldnames=list(records[0]), lineterminator="\n")
    writer.writeheader()
    writer.writerows(records)
    return buffer.getvalue().encode("utf-8")


def build_files(output=OUTPUT, check=False):
    provinces, panel = build_panel()
    files = {"provinces.csv": csv_bytes(provinces), PANEL: csv_bytes(panel)}
    if check:
        for name, data in files.items():
            path = output / name
            if not path.is_file() or path.read_bytes() != data:
                raise ValueError(f"{name} eksik veya güncel değil. Betiği --check olmadan çalıştırın.")
    else:
        output.mkdir(parents=True, exist_ok=True)
        for name, data in files.items():
            (output / name).write_bytes(data)
    return len(provinces), len(panel)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="CSV dosyalarını değiştirmeden doğrula.")
    args = parser.parse_args()
    try:
        n_provinces, n_rows = build_files(check=args.check)
    except (OSError, ValueError, xlrd.XLRDError) as exc:
        parser.exit(1, f"Hata: {exc}\n")
    action = "doğrulandı" if args.check else "üretildi"
    print(f"2018–2025 | {n_provinces} il | {n_rows} il-yıl kaydı | CSV dosyaları {action}.")


if __name__ == "__main__":
    main()
