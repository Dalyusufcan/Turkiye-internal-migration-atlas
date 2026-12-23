"""Kaynak toplamları, il eşlemesi, hesaplamalar ve hata durumları."""

import tempfile
import unittest
from collections import Counter
from pathlib import Path

from scripts import build_migration as migration

# data/sources.md içindeki bağımsız kontrol değerleri (nüfus, iller arası göç).
TOTALS = {
    2018: (82_003_882, 3_057_606),
    2019: (83_154_997, 2_806_123),
    2020: (83_614_362, 2_258_726),
    2021: (84_680_273, 2_777_797),
    2022: (85_279_553, 2_791_156),
    2023: (85_372_377, 3_450_953),
    2024: (85_664_944, 2_682_673),
    2025: (86_092_168, 2_475_019),
}


class MigrationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.provinces, cls.panel = migration.build_panel()
        cls.blocks = migration.annual_blocks()
        cls.codes = migration.province_codes(cls.blocks[2025])

    def test_keys_names_periods(self):
        codes = {r["province_id"]: r["province"] for r in self.provinces}
        self.assertEqual(list(codes), [f"{i:02d}" for i in range(1, 82)])
        self.assertEqual((codes["01"], codes["34"], codes["81"]), ("Adana", "İstanbul", "Düzce"))
        keys = [(r["year"], r["province_id"]) for r in self.panel]
        self.assertEqual(keys, [(y, code) for y in TOTALS for code in codes])
        for row in self.panel:
            self.assertEqual(codes[row["province_id"]], row["province"])
        periods = Counter(r["period"] for r in self.panel)
        self.assertEqual(periods, {"pre": 405, "event": 81, "post": 162})

    def test_annual_totals(self):
        for year, (population, movers) in TOTALS.items():
            with self.subTest(year=year):
                rows = [r for r in self.panel if r["year"] == year]
                self.assertEqual(sum(r["population"] for r in rows), population)
                self.assertEqual(sum(r["in_migration"] for r in rows), movers)
                self.assertEqual(sum(r["out_migration"] for r in rows), movers)
                self.assertEqual(sum(r["net_migration"] for r in rows), 0)

    def test_rate_identity_and_2023_example(self):
        for row in self.panel:
            self.assertEqual(row["net_migration"], row["in_migration"] - row["out_migration"])
            self.assertAlmostEqual(
                row["in_rate_per_1000"] - row["out_rate_per_1000"],
                row["net_rate_per_1000"], places=9,
            )
        hatay = next(r for r in self.panel if r["year"] == 2023 and r["province_id"] == "31")
        self.assertEqual((hatay["province"], hatay["period"]), ("Hatay", "event"))
        self.assertEqual((hatay["in_migration"], hatay["out_migration"]), (37_068, 164_247))
        self.assertAlmostEqual(hatay["out_rate_per_1000"], 102.129080458, places=8)

    def test_order_independent_province_join(self):
        total, *rows = self.blocks[2018]
        reordered = migration.process_year(2018, [total, *reversed(rows)], self.codes)
        self.assertEqual(reordered, self.panel[:81])

    def test_missing_or_duplicate_province(self):
        block = self.blocks[2024]
        for invalid in (block[:-1], block[:-1] + [block[1]]):
            with self.assertRaisesRegex(ValueError, "il listesinde"):
                migration.process_year(2024, invalid, self.codes)

    def test_invalid_values_and_national_totals(self):
        for row, column, invalid in [
            (1, 1, 0), (1, 2, -1), (1, 2, 1.5), (1, 3, ""), (1, 4, 5),
            (1, 5, float("nan")), (1, 5, 0), (0, 1, 1),
        ]:
            with self.subTest(row=row, column=column, value=invalid):
                block = [r.copy() for r in self.blocks[2025]]
                block[row][column] = invalid
                with self.assertRaises(ValueError):
                    migration.process_year(2025, block, self.codes)

    def test_modified_workbook_rejected(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / migration.HISTORY
            path.write_bytes(b"changed")
            with self.assertRaisesRegex(ValueError, "değişmiş"):
                migration.build_panel(Path(temp))

    def test_committed_files_are_reproducible(self):
        self.assertEqual(migration.build_files(check=True), (81, 648))

    def test_check_does_not_overwrite_stale_csv(self):
        with tempfile.TemporaryDirectory() as temp:
            output = Path(temp)
            migration.build_files(output)
            path = output / migration.PANEL
            path.write_bytes(b"stale")
            with self.assertRaisesRegex(ValueError, "güncel"):
                migration.build_files(output, check=True)
            self.assertEqual(path.read_bytes(), b"stale")


if __name__ == "__main__":
    unittest.main()
