"""Web paketinin veriyle tutarlılığını ve çevrimdışı kullanımını doğrula."""

import json
import re
import tempfile
import unittest
from pathlib import Path
from statistics import fmean
from urllib.parse import unquote
from xml.etree import ElementTree as ET

from scripts import build_flows, build_site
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
        self.assertNotRegex(self.html, r'<!--(APP|DATA|D3|STYLE|LICENSES|RESEARCH|EXPLORE|DETAIL|LAB|LAB_SECTION|VIEWS|FIGURES)-->|@latin(-ext)?@')
        self.assertNotIn("@serif-", self.html)
        self.assertEqual(self.html.count("data:font/woff2;base64,"), 6)
        self.assertIn("SIL OPEN FONT LICENSE", self.html)
        self.assertIn("Copyright 2010-2023 Mike Bostock", self.html)
        self.assertNotIn("data/raw/", self.html)
        self.assertNotIn("/workspace/", self.html)

    def test_favicon_reuses_brand_mark(self):
        matches = re.findall(r'<link rel="icon" type="image/svg\+xml" sizes="any" href="data:image/svg\+xml,([^"]+)">', self.html)
        self.assertEqual(len(matches), 1)
        icon = ET.fromstring(unquote(matches[0]))
        brand = ET.fromstring(re.search(r'<a[^>]+class="brand"[^>]*>\s*(<svg.*?</svg>)', self.html, re.S)[1])
        self.assertEqual(icon.get("viewBox"), brand.get("viewBox"))
        self.assertEqual([p.get("d") for p in icon.findall("{*}path")],
                         [p.get("d") for p in brand.findall("{*}path")])
        for p in icon.findall("{*}path"):
            self.assertNotIn("var(", str(p.attrib))
        self.assertIn("prefers-color-scheme:dark", icon.find("{*}style").text)
        self.assertIn("img-src data:", self.html)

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

    def test_story_ranks_and_pga_lines(self):
        for column, indices, period, leaders in [
            ("out", [5], "2023", ["44", "31", "46", "02"]),
            ("in", [6, 7], "2024_2025", ["31", "44", "46", "02"]),
        ]:
            def change(p):
                rates = [item[column+"Rate"] for item in p["years"]]
                return fmean(rates[i] for i in indices) - fmean(rates[:5])

            ranked = sorted(self.rows, key=change, reverse=True)
            self.assertEqual([p["id"] for p in ranked[:4]], leaders)
            self.assertTrue(all(p["affected"] for p in ranked[:4]))
            model = self.data["models"]["pga"][f"{period}_{column}"]
            expected = fmean(change(p) for p in self.rows)
            yhat = [model["intercept"] + 10 * p["pga"] * model["beta_per_01g"] for p in self.rows]
            self.assertAlmostEqual(fmean(yhat), expected)
            rss = sum((change(p) - f) ** 2 for p, f in zip(self.rows, yhat, strict=True))
            tss = sum((change(p) - expected) ** 2 for p in self.rows)
            self.assertAlmostEqual(model["r_squared"], 1 - rss / tss)

    def test_hazard_group_definitions_and_joint_holm(self):
        groups = self.data["hazard"]["groups"]
        ranked = sorted(self.rows, key=lambda p: (-p["pga"], p["id"]))
        self.assertEqual(self.data["hazard"]["primary"], "fixed_020")
        self.assertEqual(set(groups["fixed_020"]["ids"]), {p["id"] for p in ranked if p["pga"] >= .2})
        self.assertEqual(set(groups["top_third"]["ids"]), {p["id"] for p in ranked[:27]})
        self.assertEqual(set(groups["top_quartile"]["ids"]), {p["id"] for p in ranked[:21]})
        tests = sorted((r for g in groups.values() for r in g["models"].values()), key=lambda r: r["p_raw"])
        self.assertEqual(len(tests), 12)
        running = 0
        for i, r in enumerate(tests):
            running = max(running, min(1, (12-i)*r["p_raw"]))
            self.assertAlmostEqual(r["p_holm_all"], running)
            self.assertGreaterEqual(r["p_holm_all"], r["p_holm"])

    def test_istanbul_case_and_flow_margins(self):
        case = self.data["istanbul"]
        city = self.rows[33]
        self.assertEqual((city["id"], case["id"], case["rank"]), ("34", "34", 38))
        for period, indices in [("baseline", range(5)), ("2023", [5]), ("2024_2025", [6, 7])]:
            result = case["periods"][period]
            for direction, field in [("out", "departures"), ("in", "arrivals")]:
                connections = [(p, sum(self.data["flows"][i][33][j] if direction == "out" else
                                       self.data["flows"][i][j][33] for i in indices))
                               for j, p in enumerate(self.rows) if j != 33]
                total = sum(v for p, v in connections)
                self.assertEqual(total, sum(city["years"][i][field] for i in indices))
                self.assertEqual(result["flows"][direction]["total"], total)
                self.assertAlmostEqual(result["flows"][direction]["high_share"],
                                       sum(v for p, v in connections if p["pga"] >= .2)/total)

    def test_direction_and_annual_margins(self):
        flows = self.data["flows"]
        self.assertEqual(len(flows), 8)
        self.assertEqual((flows[5][30][5], flows[5][5][30]), (18356, 2153))
        for i, matrix in enumerate(flows):
            self.assertEqual(sum(n is not None for row in matrix for n in row), 6480)
            for k, p in enumerate(self.rows):
                self.assertIsNone(matrix[k][k])
                self.assertEqual(sum(n for n in matrix[k] if n is not None), p["years"][i]["departures"])
                self.assertEqual(sum(r[k] for j, r in enumerate(matrix) if j != k), p["years"][i]["arrivals"])

    def test_invalid_or_missing_flows_fail_build(self):
        panel = {(r["province_id"], int(r["year"])): r for r in read_csv(build_flows.MIGRATION)}
        valid = build_flows.FLOW_FILE.read_text(encoding="utf-8")
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "flows.csv"
            for bad in (valid.split("\n", 1)[1], valid.replace("2018,01,,", "2018,01,0,", 1),
                        valid.replace("2018,01,,909", "2018,01,,908", 1),
                        valid.replace("2018,01,,909", "2018,01,,", 1)):
                path.write_text(bad, encoding="utf-8")
                with self.assertRaises(ValueError):
                    build_flows.load_flows(panel, path)

    def test_flow_conversion_checks_each_reverse_pair(self):
        records = [dict(Yil=year, VerenIlKodu=i+1, AlanIlKodu=j+1, AldigiGoc=value,
                        VerdigiGoc=matrix[j][i], NetGoc=value-matrix[j][i])
                   for year, matrix in zip(build_flows.YEARS, self.data["flows"], strict=True)
                   for i, row in enumerate(matrix) for j, value in enumerate(row) if i != j]
        converted = build_flows.convert(reversed(records))
        self.assertEqual([row[2:] for row in converted], [row for m in self.data["flows"] for row in m])
        with self.assertRaises(ValueError):
            build_flows.convert(records[:-1])
        with self.assertRaises(ValueError):
            build_flows.convert([*records, records[0]])
        records[0]["VerdigiGoc"] += 1
        records[0]["NetGoc"] -= 1
        with self.assertRaisesRegex(ValueError, "Karşılıklı"):
            build_flows.convert(records)

    def test_grid_cells_and_external_labels(self):
        self.assertEqual(len(self.data["grid"]), 8600)
        self.assertEqual(sum(p["sites"] for p in self.rows), 8111)
        self.assertEqual([p["name"] for p in self.rows if p["anchor"]], ["Yalova", "Kilis"])
        for path, color, label in self.data["grid"]:
            self.assertTrue(path.startswith("M") and path.endswith("Z"))
            self.assertRegex(color, "^#[a-f0-9]{6}$")
            self.assertRegex(label, r"^0,\d{3} g$")

    def test_source_coordinates_and_cell_labels(self):
        grid = self.data["detail"]
        self.assertEqual((grid["nx"], grid["ny"]), (193, 71))
        self.assertEqual(len(grid["values"]), grid["nx"] * grid["ny"])
        self.assertEqual(sum(v is not None for v in grid["values"]), 10680)
        self.assertEqual(len(set(grid["cells"])), 8600)
        for lon, lat, z in build_site.load_pga():
            index = round((lon - grid["x0"]) * 10) + round((lat - grid["y0"]) * 10) * grid["nx"]
            self.assertEqual(grid["values"][index], z)
        for cell, key in zip(self.data["grid"], grid["cells"], strict=True):
            self.assertEqual(cell[2], f'{grid["values"][key]:.3f} g'.replace(".", ","))

    def test_local_geometry_and_distribution(self):
        info = self.data["detail"]["byCode"]
        self.assertEqual(set(info), {p["id"] for p in self.rows})
        self.assertEqual(sum(len(p["districts"]) for p in info.values()), 973)
        for p in self.rows:
            local = info[p["id"]]
            self.assertEqual(sum(local["bins"]), p["sites"])
            self.assertEqual(len(local["bins"]), 40)
            self.assertTrue(0 < local["sd"] < p["high"] - p["low"])
            for k in ["urban", "outline"]:
                self.assertRegex(local[k], r"^M[0-9 .MZ,]+Z$")
            districts = local["districts"]
            self.assertTrue(districts)
            self.assertEqual(len({row[0] for row in districts}), len(districts))
            for name, x, y, radius, path in districts:
                self.assertTrue(name and 0 < x < 1440 and 0 < y < 892 and radius > 0)
                self.assertRegex(path, r"^M[0-9 .MZ,]+Z$")
        self.assertEqual(len(info["06"]["districts"]), 25)
        self.assertEqual(len(info["34"]["districts"]), 39)
        self.assertIn("Adalar", [row[0] for row in info["34"]["districts"]])
        self.assertEqual(info["06"]["sd"], .03760847)
        self.assertEqual(info["06"]["bins"][6], 86)

    def test_laboratory_matches_primary_and_weight_limits(self):
        lab = self.data["lab"]
        self.assertEqual(len(lab["models"]), 288)
        self.assertEqual(len(set(lab["regions"].values())), 26)
        for period in ("2023", "2024_2025"):
            for flow in ("in", "out"):
                old = self.data["models"]["did"][period + "_" + flow]
                row = lab["models"][f"{flow}Rate|full|{period}|all|equal"]
                self.assertAlmostEqual(row["estimate"], old["estimate"])
                self.assertAlmostEqual(row["intervals"]["95"][0], old["ci_low"])
                self.assertAlmostEqual(row["intervals"]["95"][1], old["ci_high"])
        for key, row in lab["models"].items():
            self.assertAlmostEqual(row["affectedChange"] - row["otherChange"], row["estimate"])
            self.assertEqual(len(row["annual"]), 8)
            if key.endswith("pop2022"):
                self.assertIsNone(row["intervals"])
            else:
                for level in ("90", "95", "99"):
                    low, high = row["intervals"][level]
                    self.assertLess(low, row["estimate"])
                    self.assertGreater(high, row["estimate"])
                self.assertGreater(row["intervals"]["99"][1], row["intervals"]["95"][1])

    def test_asset_integrity_and_script_allowlist(self):
        from base64 import b64encode
        from hashlib import sha256
        import re
        import shutil

        with tempfile.TemporaryDirectory() as directory:
            vendor = Path(directory) / "vendor"
            shutil.copytree(build_site.WEB / "vendor", vendor)
            (vendor / "d3.min.js").write_bytes(b"changed")
            with self.assertRaisesRegex(ValueError, "SHA-256"):
                build_site.vendor_assets(vendor)
        with self.assertRaisesRegex(ValueError, "SHA-256"):
            build_site.verified_geometry("districts", "0" * 64)
        self.assertIn("default-src 'none'", self.html)
        scripts = re.findall(r"<script>(.*?)</script>", self.html, re.DOTALL)
        self.assertEqual(len(scripts), 8)
        expected = {b64encode(sha256(src.encode()).digest()).decode() for src in scripts}
        self.assertEqual(set(re.findall(r"'sha256-([^']+)'", self.html)), expected)
        self.assertNotIn("@script-hashes@", self.html)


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

