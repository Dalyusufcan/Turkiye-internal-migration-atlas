"""Verify the high-PGA model against the canonical build data."""
import unittest
from statistics import fmean
from scripts import build_site

class HazardModelsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.payload = build_site.payload()

    def test_hazard_membership_and_contrasts(self):
        provinces = self.payload["provinces"]
        h = self.payload["hazard"]
        ranked = sorted(provinces, key=lambda p: (-p["pga"], p["id"]))
        self.assertEqual(set(h["ids"]), {p["id"] for p in ranked[:21]})
        self.assertEqual(h["cutoff"], ranked[20]["pga"])
        self.assertEqual((h["high_n"], h["other_n"]), (21, 60))
        for key, result in h["models"].items():
            period, direction = key.rsplit("_", 1)
            indices = [5] if period == "2023" else [6, 7]
            field = direction + "Rate"
            def delta(p):
                rates = [r[field] for r in p["years"]]
                return fmean(rates[i] for i in indices) - fmean(rates[:5])
            high = fmean(delta(p) for p in ranked[:21])
            other = fmean(delta(p) for p in ranked[21:])
            self.assertAlmostEqual(result["high_change"], high)
            self.assertAlmostEqual(result["other_change"], other)
            self.assertAlmostEqual(result["estimate"], high-other)
            self.assertLess(result["ci_low"], result["estimate"])
            self.assertLess(result["estimate"], result["ci_high"])
            self.assertGreaterEqual(result["p_holm"], result["p_raw"])
            self.assertLessEqual(result["p_holm"], 1)
        order = sorted(h["models"].values(), key=lambda r:r["p_raw"])
        expected = 0
        for i, r in enumerate(order):
            expected = max(expected, min(1, (4-i)*r["p_raw"]))
            self.assertAlmostEqual(r["p_holm"], expected)
