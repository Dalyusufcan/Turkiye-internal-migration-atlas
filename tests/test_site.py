"""Web paketinin veriyle tutarlılığını ve çevrimdışı kullanımını doğrula."""

import json
import tempfile
import unittest
from pathlib import Path
from statistics import fmean

from scripts import build_site
from scripts.build_hazard import PROCESSED, read_csv


class SiteTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.html = build_site.render()
        marker = '<script type="application/json" id="payload">'
        cls.data = json.loads(cls.html.split(marker)[1].split("</script>")[0])
        cls.rows = cls.data["provinces"]

    def test_offline_single_file(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "preview" / "index.html"
            build_site.build(path)
            self.assertEqual(path.read_text(encoding="utf8"), self.html)
            self.assertEqual(list(path.parent.iterdir()), [path])
        self.assertNotRegex(self.html, r'<(?:script|img|link)[^>]+(?:src|href)="https?://')
        self.assertNotRegex(self.html, r'<!--(APP|DATA|D3|STYLE|LICENSES)-->|@latin(-ext)?@')
        self.assertEqual(self.html.count("data:font/woff2;base64,"), 2)
        self.assertIn("SIL OPEN FONT LICENSE", self.html)
        self.assertIn("Copyright 2010-2023 Mike Bostock", self.html)
        self.assertNotIn("data/raw/", self.html)
        self.assertNotIn("/workspace/", self.html)

    def test_annual_counts_rates_and_joins(self):
        source = read_csv(PROCESSED / "analysis_dataset.csv")
        lookup = {(r["province_id"], int(r["year"])): r for r in source}
        self.assertEqual(len(lookup), 648)
        self.assertEqual(self.data["years"], list(range(2018, 2026)))
        self.assertEqual([p["id"] for p in self.rows], [f"{n:02d}" for n in range(1, 82)])
        self.assertEqual(sum(p["affected"] for p in self.rows), 11)
        for province in self.rows:
            self.assertRegex(province["path"], "^M.*Z$")
            for i, annual in enumerate(province["years"]):
                expected = lookup[province["id"], 2018 + i]
                self.assertEqual(expected["province"], province["name"])
                self.assertEqual(float(expected["mean_pga_g"]), province["pga"])
                for key, column in (("pop", "population"), ("net", "net_migration"),
                                    ("arrivals", "in_migration"), ("departures", "out_migration"),
                                    ("outRate", "out_rate_per_1000"), ("inRate", "in_rate_per_1000"),
                                    ("netRate", "net_rate_per_1000")):
                    self.assertEqual(annual[key], float(expected[column]))
                self.assertAlmostEqual(annual["netRate"], annual["inRate"] - annual["outRate"])

    def test_grid_cells_and_external_labels(self):
        self.assertEqual(len(self.data["grid"]), 8600)
        self.assertEqual(sum(p["sites"] for p in self.rows), 8111)
        self.assertEqual([p["name"] for p in self.rows if p["anchor"]], ["Yalova", "Kilis"])
        for path, color, label in self.data["grid"]:
            self.assertTrue(path.startswith("M") and path.endswith("Z"))
            self.assertRegex(color, "^#[a-f0-9]{6}$")
            self.assertRegex(label, r"^0,\d{3} g$")

    def test_contrasts_match_displayed_provinces(self):
        for period, indices in [("2023", [5]), ("2024_2025", [6, 7])]:
            for flow in ("in", "out"):
                def delta(p):
                    rates = [r[flow + "Rate"] for r in p["years"]]
                    return fmean(rates[i] for i in indices) - fmean(rates[:5])

                group, other = [fmean(delta(p) for p in self.rows if p["affected"] == flag)
                                for flag in (True, False)]
                model = self.data["models"]["did"][f"{period}_{flow}"]
                self.assertAlmostEqual(model["estimate"], group - other)
                self.assertAlmostEqual(model["affected_change"], group)
                self.assertAlmostEqual(model["other_change"], other)


if __name__ == "__main__":
    unittest.main()
