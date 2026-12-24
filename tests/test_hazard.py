"""Hazır ağırlıklarla çevrimdışı kontroller ve küçük örneklerle hata sınamaları."""

import unittest
import xml.etree.ElementTree as ET

from scripts import build_hazard as hazard


class HazardTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pga = hazard.load_pga()
        cls.weights = hazard.read_csv(hazard.WEIGHTS)
        cls.rates = hazard.weighted_rates(cls.pga, cls.weights)
        cls.coverage = hazard.read_csv(hazard.COVERAGE)
        cls.panel = hazard.read_csv(hazard.MIGRATION)
        cls.grid = hazard.read_csv(hazard.GRID)

    def test_weighted_mean_and_boundary_exclusion(self):
        points = [(30, 40, 0.1), (31, 40, 0.5)]
        rows = [
            dict(province_id="01", site_index=0, population=100, boundary_population=0),
            dict(province_id="01", site_index=1, population=300, boundary_population=200),
        ]
        pga, interior, total, inside, n_sites = hazard.weighted_rates(points, rows)["01"]
        self.assertAlmostEqual(pga, 0.4)
        self.assertAlmostEqual(interior, 0.3)
        self.assertEqual((total, inside, n_sites), (400, 200, 2))

    def test_invalid_weights_are_rejected(self):
        row = dict(province_id="01", site_index=0, population=20, boundary_population=1)
        for bad in ([row, row], [dict(row, site_index=-1)], [dict(row, population=-9999)],
                    [dict(row, boundary_population=21)], [dict(row, boundary_population=20)]):
            with self.subTest(rows=bad), self.assertRaises(ValueError):
                hazard.weighted_rates(self.pga, bad)

    def test_source_and_population_totals(self):
        self.assertEqual(len(self.pga), 10680)
        self.assertEqual(len(self.weights), 9202)
        self.assertEqual(sorted(self.rates), hazard.CODES)
        totals = {key: sum(int(row[key]) for row in self.coverage) for key in [
            "positive_cells", "masked_cells", "weighted_population", "boundary_population",
        ]}
        self.assertEqual(totals, dict(positive_cells=147759, masked_cells=52581,
                                      weighted_population=84303321, boundary_population=1690099))
        self.assertEqual(sum(int(r["population"]) for r in self.weights), 84303321)
        self.assertEqual(sum(int(r["boundary_population"]) for r in self.weights), 1690099)

    def test_join_keeps_all_migration_values(self):
        regions, joined = hazard.build_tables(self.panel, self.rates, self.coverage, self.grid[::-1])
        self.assertEqual((len(regions), len(joined)), (81, 648))
        for r, source in zip(joined, self.panel):
            self.assertEqual({k: r[k] for k in source}, source)
            ref = regions[int(r["province_id"]) - 1]
            grid = self.grid[int(r["province_id"]) - 1]
            self.assertEqual((r["mean_pga_g"], r["nuts2"]), (grid["mean_pga_g"], grid["nuts2"]))
            for k in ("pga_475_g", "pga_475_interior_g"):
                self.assertEqual(r[k], ref[k])
                self.assertGreater(float(r[k]), 0)
        self.assertEqual(regions[30]["pga_475_g"], "0.31584572")
        self.assertEqual(regions[76]["pga_475_interior_g"], "0.44785878")
        self.assertEqual([r["province_id"] for r in regions if float(r["weight_to_adnks_pct"]) > 100],
                         ["27", "41"])

    def test_missing_or_duplicate_keys_rejected(self):
        with self.assertRaises(ValueError):
            hazard.build_tables(self.panel, self.rates, self.coverage[:-1], self.grid)
        with self.assertRaises(ValueError):
            hazard.build_tables(self.panel[:-1] + [self.panel[0]], self.rates, self.coverage, self.grid)
        with self.assertRaises(ValueError):
            hazard.build_tables(self.panel, {**self.rates, "99": self.rates["01"]}, self.coverage, self.grid)
        for change in [dict(province="Hatay"), dict(mean_pga_g="nan"), dict(province_id="02")]:
            with self.subTest(change=change), self.assertRaises(ValueError):
                bad = [dict(self.grid[0], **change), *self.grid[1:]]
                hazard.build_tables(self.panel, self.rates, self.coverage, bad)

    def test_published_outputs_reproducible(self):
        self.assertEqual(hazard.build(check=True), (81, 648))

    def test_map_province_ids(self):
        for name in ("pga_475", "pga_475_provinces", "pga_475_population"):
            svg = ET.parse(hazard.DATA.parent / f"docs/{name}.svg")
            ids = [p.get("id") for p in svg.findall(".//{*}path[@id]") if p.get("id").startswith("il-")]
            self.assertEqual(ids, [f"il-{code}" for code in hazard.CODES])

    def test_grid_cells_preserve_model_values(self):
        svg = ET.parse(hazard.DATA.parent / "docs/pga_475.svg")
        cells = svg.findall(".//{*}g[@id='cells']/{*}path")
        self.assertEqual(len(cells), 8600)
        self.assertEqual(len({p.get("id") for p in cells}), 8600)
        self.assertIsNotNone(svg.find(".//{*}g[@clip-path='url(#land)']"))
        levels = []
        for path in cells:
            index = int(path.get("id")[1:])
            self.assertTrue(0 <= index < len(self.pga))
            value = self.pga[index][2]
            self.assertEqual(path.findtext("{*}title"), f"{value:.3f} g".replace(".", ","))
            levels.append((value, path.get("fill")))
        self.assertGreater(max(levels)[0], 0.60)
        self.assertGreater(len({color for v, color in levels if v > 0.60}), 1)
        self.assert_darker(sorted(levels))

    def test_unweighted_province_summary(self):
        rows = hazard.read_csv(hazard.PROCESSED / "pga_475_provinces.csv")
        self.assertEqual([r["province_id"] for r in rows], hazard.CODES)
        self.assertEqual(sum(int(r["site_count"]) for r in rows), 8111)
        self.assertEqual(rows[33]["mean_pga_g"], "0.24299369")
        self.assertEqual(rows[33]["site_count"], "60")
        for r in rows:
            self.assertGreater(int(r["site_count"]), 0)
            self.assertLessEqual(float(r["min_pga_g"]), float(r["mean_pga_g"]))
            self.assertLessEqual(float(r["mean_pga_g"]), float(r["max_pga_g"]))

    def test_map_pga_labels_and_details(self):
        for name, table, column in (("pga_475_provinces", "pga_475_provinces", "mean_pga_g"),
                                    ("pga_475_population", "earthquake_hazard", "pga_475_g")):
            svg = ET.parse(hazard.DATA.parent / f"docs/{name}.svg")
            rows = hazard.read_csv(hazard.PROCESSED / f"{table}.csv")
            self.assert_labels(svg, rows, column)

    def assert_labels(self, svg, rows, column):
        labels = svg.findall(".//{*}g[@id='labels']/{*}text")
        self.assertEqual(len(labels), 81)
        self.assertIn("PGA (g)", [t.text for t in svg.findall("./{*}text")])
        for row, label in zip(rows, labels):
            code = row["province_id"]
            value = float(row[column])
            with self.subTest(province=code):
                self.assertEqual(label.get("id"), f"pga-{code}")
                self.assertEqual(label.text, f"{value:.2f}".replace(".", ","))
                path = svg.find(f".//{{*}}path[@id='il-{code}']")
                detail = row["province"] + " — " + f"{value:.3f} g".replace(".", ",")
                self.assertEqual(path.findtext("{*}title"), detail)
                self.assertEqual(path.get("tabindex"), "0")

    def test_map_labels_do_not_overlap(self):
        svg = ET.parse(hazard.DATA.parent / "docs/pga_475_provinces.svg")
        boxes = []
        for t in svg.findall(".//{*}g[@id='labels']/{*}text"):
            x, y = float(t.get("x")), float(t.get("y"))
            width, height = float(t.get("textLength")), float(t.get("font-size"))
            for other, ox, oy, ow, oh in boxes:
                self.assertTrue(abs(x - ox) >= (width + ow) / 2 or abs(y - oy) >= max(height, oh),
                                f"{other} ve {t.get('id')} etiketleri çakışıyor.")
            boxes.append((t.get("id"), x, y, width, height))

    def test_map_darkens_as_pga_increases(self):
        svg = ET.parse(hazard.DATA.parent / "docs/pga_475_population.svg")
        scale = [s.attrib["stop-color"] for s in svg.findall(".//{*}stop")]
        self.assertEqual(scale[0], "#ffffff")
        fills = {p.attrib["id"][3:]: p.attrib["fill"] for p in svg.findall(".//{*}path[@id]")}
        levels = sorted((rate[0], fills[code]) for code, rate in self.rates.items())
        self.assert_darker(levels)

    def assert_darker(self, levels):
        previous = (255, 255, 255)
        for _, color in levels:
            red, green, blue = bytes.fromhex(color[1:])
            self.assertEqual(green, blue)
            self.assertGreater(red, green)
            self.assertTrue(all(v <= ref for v, ref in zip((red, green, blue), previous)))
            previous = red, green, blue


if __name__ == "__main__":
    unittest.main()
