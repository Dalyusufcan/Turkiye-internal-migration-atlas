"""İl içi farklar, küme düzeltmesi, çoklu sınama ve yayımlanan sonuçlar."""

import tempfile
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path

from scripts import analyze_migration as analysis
from scripts import migration_chart
from scripts.build_hazard import read_csv


class AnalysisTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.panel = read_csv(analysis.PANEL)
        cls.rows = analysis.province_changes(cls.panel)
        cls.summary, cls.fits = analysis.analyze(cls.rows)

    def test_panel_join_and_windows(self):
        self.assertEqual(len(self.rows), 81)
        self.assertEqual(analysis.province_changes(self.panel[::-1]), self.rows)
        self.assertEqual(sum(r["nuts2"] == "TR63" for r in self.rows), 3)
        hatay = self.rows[30]
        self.assertEqual((hatay["province"], hatay["nuts2"]), ("Hatay", "TR63"))
        self.assertEqual(hatay["mean_pga_g"], 0.31342355)
        self.assertEqual(hatay["pga_475_g"], 0.31584572)
        self.assertAlmostEqual(hatay["out_pre"], 25.45259919)
        self.assertAlmostEqual(hatay["out_delta_2023"], 76.67648127)
        self.assertAlmostEqual(hatay["in_delta_2024_2025"], 11.00296065)
        for flow in analysis.FLOWS:
            rate = f"{flow}_rate_per_1000"
            years = {int(r["year"]): float(r[rate]) for r in self.panel if r["province_id"] == "31"}
            self.assertAlmostEqual(hatay[f"{flow}_2024_2025"], (years[2024] + years[2025]) / 2)
            self.assertAlmostEqual(hatay[f"{flow}_pre"], sum(years[y] for y in range(2018, 2023)) / 5)

    def test_bad_data(self):
        for panel in (self.panel[:-1], self.panel[:-1] + [self.panel[0]]):
            with self.assertRaises(ValueError):
                analysis.province_changes(panel)
        for key, value in (("mean_pga_g", "0.02"), ("province", "Van"), ("nuts2", "TR10"),
                           ("out_rate_per_1000", "-4"), ("in_rate_per_1000", "nan")):
            with self.subTest(key=key), self.assertRaises(ValueError):
                analysis.province_changes([dict(self.panel[0], **{key: value}), *self.panel[1:]])

    def test_descriptives_and_no_pseudoreplication(self):
        self.assertEqual([s["increased"] for s in self.summary], [81, 68, 9, 18])
        for s, f in zip(self.summary, self.fits):
            self.assertEqual(s["increased"] + s["decreased"] + s["unchanged"], 81)
            self.assertAlmostEqual(s["period_mean"] - s["baseline_mean"], s["mean_change"])
            self.assertEqual((f["n"], f["clusters"]), (81, 26))
            self.assertTrue(f["ci_low"] < 0 < f["ci_high"])
            self.assertTrue(f["p_raw"] <= f["p_holm"] <= 1)

    def test_cluster_standard_errors(self):
        # Bağımsız OLS ve küme kovaryansı hesabıyla doğrulanan 2023 çıkış modeli.
        fit = self.fits[1]
        self.assertAlmostEqual(fit["beta_per_01g"], 2.81117356)
        self.assertAlmostEqual(fit["se_cr1"], 1.86427448)
        self.assertAlmostEqual(fit["p_raw"], 0.14410974)
        self.assertAlmostEqual(fit["p_holm"], 0.57643897)
        self.assertAlmostEqual(fit["beta_population_pga"], 2.17927038)
        self.assertAlmostEqual(fit["beta_no_2020"], 2.78440258)
        self.assertEqual(fit["dropped_min"], "TR63")
        self.assertEqual(fit["dropped_max"], "TR42")
        with self.assertRaises(ValueError):
            analysis.cluster_fit([1, 2, 3], [1, 2, 4], ["A", "A", "A"])
        with self.assertRaises(ValueError):
            analysis.cluster_fit([1, 1, 1], [1, 2, 4], ["A", "A", "B"])

    def test_holm_cumulative_max_and_order(self):
        values = analysis.holm([0.90, 0.01, 0.012, 0.75])
        self.assertEqual(values, [1.0, 0.04, 0.04, 1.0])
        self.assertEqual(analysis.holm([0.012, 0.012]), [0.024, 0.024])
        with self.assertRaises(ValueError):
            analysis.holm([float("nan")])

    def test_reproducibility_and_svg_structure(self):
        self.assertEqual(analysis.build(check=True), (81, 4))
        years = read_csv(analysis.OUTPUT / "annual_profile.csv")
        self.assertEqual([int(r["year"]) for r in years], list(range(2018, 2026)))
        self.assertEqual(int(years[5]["movers"]), 3450953)
        self.assertAlmostEqual((float(years[6]["out_mean"]) + float(years[7]["out_mean"])) / 2,
                               self.summary[3]["period_mean"])
        migration_chart.build(check=True)
        for name, count in (("migration_results", 4), ("migration_scatter", 324)):
            svg = ET.parse(migration_chart.OUTPUT / f"{name}.svg")
            self.assertEqual(len(svg.findall(".//{*}circle")), count)

    def test_check_never_replaces_files(self):
        with tempfile.TemporaryDirectory() as temp:
            directory = Path(temp)
            analysis.build(output=directory)
            migration_chart.build(directory=directory, target=directory)
            for filename in ("migration_scatter.svg", "province_changes.csv"):
                path = directory / filename
                path.write_bytes(b"stale")
                with self.assertRaises(ValueError):
                    if filename.endswith(".svg"):
                        migration_chart.build(check=True, directory=directory, target=directory)
                    else:
                        analysis.build(check=True, output=directory)
                self.assertEqual(path.read_bytes(), b"stale")


if __name__ == "__main__":
    unittest.main()
