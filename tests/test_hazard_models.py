"""Check membership, estimates and both Holm families against the atlas payload."""
import json
import os
import unittest
from pathlib import Path
from statistics import fmean


def check_payload(test, data):
    provinces = data["provinces"]
    hazard = data["hazard"]
    ranked = sorted(provinces, key=lambda p: (-p["pga"], p["id"]))
    expected = {"fixed_020": [p for p in ranked if p["pga"] >= .2],
                "top_third": ranked[:27], "top_quartile": ranked[:21]}
    test.assertEqual(hazard["primary"], "fixed_020")
    test.assertEqual(set(hazard["groups"]), set(expected))
    for sample, rows in (("groups", provinces), ("outside", [p for p in provinces if not p["affected"]])):
        test.assertEqual(len(rows), 81 if sample == "groups" else 70)
        check_sample(test, hazard[sample], rows, expected)
    fixed = hazard["outside"]["fixed_020"]
    test.assertEqual((fixed["high_n"], fixed["other_n"]), (42, 28))
    out = fixed["models"]["2023_out"]
    for key, value in (("estimate", 1.54353), ("ci_low", -1.06), ("ci_high", 4.14707)):
        test.assertAlmostEqual(out[key], value, places=4)


def check_sample(test, groups, ranked, expected):
    tests = []
    for group_key, members in expected.items():
        h = groups[group_key]
        ids = {p["id"] for p in members if p in ranked}
        test.assertEqual(set(h["ids"]), ids)
        test.assertEqual(h["cutoff"], .2 if group_key == "fixed_020" else members[-1]["pga"])
        test.assertEqual((h["high_n"], h["other_n"]), (len(ids), len(ranked)-len(ids)))
        test.assertEqual(set(h["models"]), {"2023_in", "2023_out", "2024_2025_in", "2024_2025_out"})
        for key, result in h["models"].items():
            period, direction = key.rsplit("_", 1)
            indices = [5] if period == "2023" else [6, 7]
            field = direction + "Rate"
            def delta(p):
                rates = [r[field] for r in p["years"]]
                return fmean(rates[i] for i in indices) - fmean(rates[:5])
            high = fmean(delta(p) for p in ranked if p["id"] in ids)
            other = fmean(delta(p) for p in ranked if p["id"] not in ids)
            test.assertAlmostEqual(result["high_change"], high)
            test.assertAlmostEqual(result["other_change"], other)
            test.assertAlmostEqual(result["estimate"], high-other)
            test.assertLess(result["ci_low"], result["estimate"])
            test.assertLess(result["estimate"], result["ci_high"])
            test.assertGreaterEqual(result["p_holm"], result["p_raw"])
            test.assertGreaterEqual(result["p_holm_all"], result["p_holm"])
            test.assertLessEqual(result["p_holm_all"], 1)
        tests.extend(h["models"].values())
        check_holm(test, h["models"].values(), "p_holm")
    check_holm(test, tests, "p_holm_all")


def check_holm(test, results, key):
    order = sorted(results, key=lambda r: r["p_raw"])
    expected = 0
    for i, r in enumerate(order):
        expected = max(expected, min(1, (len(order)-i)*r["p_raw"]))
        test.assertAlmostEqual(r[key], expected)


class HazardModelsTests(unittest.TestCase):
    def test_hazard_membership_and_contrasts(self):
        # A verified offline preview allows these checks without a full repository checkout.
        preview = os.environ.get("ATLAS_TEST_PREVIEW")
        if preview:
            data = json.loads(Path(preview).read_text().split('id="payload">')[1].split("</script>")[0])
        else:
            from scripts import build_site
            data = build_site.payload()
        check_payload(self, data)
