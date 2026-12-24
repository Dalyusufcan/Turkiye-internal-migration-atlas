"""İki grup karşılaştırması, küçük örneklem düzeltmesi ve haritalar."""

import tempfile
import unittest
from pathlib import Path
from xml.etree import ElementTree as ET

import numpy as np

from scripts import analyze_did as did
from scripts import did_chart
from scripts.build_hazard import read_csv
from scripts.migration_maps import migration_map


class DifferenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.panel = read_csv(did.PANEL)
        cls.tables = did.analyze(cls.panel)
        cls.results = cls.tables["did_results"]
        cls.groups = cls.tables["earthquake_groups"]
        cls.changes = read_csv(did.OUTPUT / "province_changes.csv")

    def test_assignment_and_permutation(self):
        selected = [r for r in self.groups if r["affected"]]
        self.assertEqual([r["province"] for r in selected], [
            "Adana", "Adıyaman", "Diyarbakır", "Elazığ", "Gaziantep", "Hatay", "Malatya",
            "Kahramanmaraş", "Şanlıurfa", "Kilis", "Osmaniye"])
        self.assertEqual(len(self.groups), 81)
        self.assertEqual(len({r["nuts2"] for r in selected}), 5)
        self.assertEqual(self.tables, did.analyze(self.panel[::-1]))

    def test_bad_panel_and_mislabeled_province(self):
        with self.assertRaises(ValueError):
            did.analyze(self.panel[:-1])
        with self.assertRaises(ValueError):
            did.analyze([dict(r, province="Bolu") if r["province_id"] == "01" else r for r in self.panel])

    def test_annual_means_and_did_identity(self):
        annual = self.tables["group_trends"]
        self.assertEqual(len(annual), 16)
        for r in self.results:
            years = {d["year"]: d for d in annual if d["flow"] == r["flow"]}
            for group in ("affected", "other"):
                baseline = sum(years[y][group + "_mean"] for y in did.BASELINE) / 5
                period = did.WINDOWS[r["period"]]
                later = sum(years[y][group + "_mean"] for y in period) / len(period)
                self.assertAlmostEqual(later - baseline, r[group + "_change"])
            self.assertAlmostEqual(r["estimate"], r["affected_change"] - r["other_change"])
            self.assertEqual((r["n_affected"], r["n_other"], r["clusters"]), (11, 70, 26))

    def test_cr2_matches_full_matrix_with_mixed_clusters(self):
        # Her bölgenin artık izdüşümü bloğunu doğrudan özayrışımla düzelt.
        a = np.array([True, False, True, True, False, True, False, False, False])
        regions = np.array([1, 1, 2, 2, 3, 4, 4, 5, 5])
        y = np.array([0, 4, 2, 3, 3, 9, 15, 5, 11], dtype=float)
        x = np.column_stack((np.ones(len(y)), a))
        ols = np.linalg.pinv(x)
        projection = np.eye(len(y)) - x @ ols
        q = np.zeros_like(projection)
        for region in np.unique(regions):
            block = np.eye(len(y))[regions == region]
            eig, u = np.linalg.eigh(block @ projection @ block.T)
            root = (u / np.sqrt(eig)) @ u.T
            score = ols[1] @ block.T @ root @ block @ projection
            q += np.outer(score, score)
        fit = did.contrast(y, a, regions)
        self.assertAlmostEqual(fit["estimate"], (ols @ y)[1])
        self.assertAlmostEqual(fit["se_cr2"]**2, y @ q @ y)
        self.assertAlmostEqual(fit["df"], np.trace(q)**2 / np.trace(q @ q))
        reverse = did.contrast(y, ~a, regions)
        self.assertAlmostEqual(reverse["estimate"], -fit["estimate"])
        self.assertAlmostEqual(reverse["ci_high"], -fit["ci_low"])

    def test_unsafe_contrast(self):
        for y in ([1, 2, 3], [1, 2, 3, np.nan], [1, 1, 1, 1]):
            with self.assertRaises(ValueError):
                did.contrast(y, [0, 1, 0, 1], [1, 2, 3, 4])
        with self.assertRaises(ValueError):
            did.contrast([1, 2, 3, 4], [0, 1, 0, 1], [1, 2, 3, 2])

    def test_preperiod_isolation_and_sensitivity(self):
        diagnostics = self.tables["pretrends"]
        self.assertEqual(len(diagnostics), 10)
        shock = [dict(r, in_rate_per_1000="100") if r["year"] == "2023" and r["province_id"] == "31"
                 else r for r in self.panel]
        updated = did.analyze(shock)
        self.assertEqual(diagnostics, updated["pretrends"])
        self.assertNotEqual(self.results[0]["estimate"], updated["did_results"][0]["estimate"])
        slopes = {r["flow"]: r["estimate"] for r in diagnostics if r["comparison"] == "linear_slope"}
        for r in self.results:
            years = 3 if r["period"] == "2023" else 4.5
            self.assertAlmostEqual(r["trend_adjusted"], r["estimate"] - slopes[r["flow"]] * years)
        self.assertAlmostEqual(self.results[2]["trend_adjusted"], 1.60673419)
        self.assertTrue(self.results[2]["trend_low"] < 0 < self.results[2]["trend_high"])

    def test_raw_flow_reference_and_adjustment(self):
        self.assertEqual(len(self.results), 4)
        for row, expected in zip(self.results, [-4.29206578, 24.53045209, 8.87199648, 0.52713843]):
            self.assertAlmostEqual(row["estimate"], expected)
            self.assertAlmostEqual(row["df"], 4.63368705)
        self.assertAlmostEqual(self.results[1]["se_cr2"], 9.66804383)
        self.assertAlmostEqual(self.results[1]["ci_low"], -0.92477084)
        self.assertAlmostEqual(self.results[1]["drop_min"], 17.28026465)
        self.assertAlmostEqual(self.results[2]["p_holm"], 0.01909052)
        self.assertEqual([r["p_holm"] < 0.05 for r in self.results], [False, False, True, False])

    def test_maps_and_province_labels(self):
        for period in did.WINDOWS:
            root = ET.fromstring(migration_map(period, self.changes, self.groups))
            self.assertEqual(len(root.findall(".//{*}use")), 162)
            for direction in did.FLOWS:
                for row in self.changes:
                    code = row["province_id"]
                    mark = root.find(f".//{{*}}use[@id='{direction}-{code}']")
                    self.assertIn(row["province"], mark.get("aria-label"))
                    self.assertEqual(mark.get("stroke-width") == "2.2", code in did.AFFECTED)
                    label = root.find(f".//{{*}}text[@id='label-{direction}-{code}']")
                    delta = float(row[f"{direction}_delta_{period}"])
                    self.assertAlmostEqual(float(label.text.replace(",", ".").replace("−", "-")),
                                           delta, delta=0.05)
        with self.assertRaises(ValueError):
            migration_map("2023", self.changes[:-1], self.groups)

    def test_reproduction_and_read_only_check(self):
        did.build(check=True)
        did_chart.build(check=True)
        with tempfile.TemporaryDirectory() as tmp:
            target = Path(tmp)
            did.build(output=target)
            did_chart.build(target=target)
            for file in ("group_trends.csv", "did_intervals.svg"):
                path = target / file
                path.write_bytes(b"old")
                with self.assertRaises(ValueError):
                    if path.suffix == ".csv":
                        did.build(check=True, output=target)
                    else:
                        did_chart.build(check=True, target=target)
                self.assertEqual(path.read_bytes(), b"old")


if __name__ == "__main__":
    unittest.main()
