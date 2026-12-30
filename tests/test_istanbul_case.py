"""Check the descriptive Istanbul analysis against the directed source matrix."""
import json
import os
import unittest
from pathlib import Path
from statistics import fmean

from scripts.istanbul_case import build_istanbul_case, PERIODS


class IstanbulCaseTests(unittest.TestCase):
    def test_case(self):
        preview = os.environ.get("ATLAS_TEST_PREVIEW")
        if preview:
            data = json.loads(Path(preview).read_text().split('id="payload">')[1].split("</script>")[0])
        else:
            from scripts import build_site
            data = build_site.payload()
        provinces, flows = data["provinces"], data["flows"]
        case = data["istanbul"]
        self.assertEqual(case, build_istanbul_case(provinces, flows))
        self.assertEqual(case["rank"], 38)
        idx = next(i for i, p in enumerate(provinces) if p["id"] == "34")
        city = provinces[idx]
        self.assertAlmostEqual(city["pga"], .24299369)
        for period, years in PERIODS.items():
            p = case["periods"][period]
            for direction, field in (("in", "arrivals"), ("out", "departures")):
                values = {other["id"]: sum(flows[i][j][idx] if direction == "in" else flows[i][idx][j] for i in years)
                          for j, other in enumerate(provinces) if j != idx}
                self.assertEqual(p["flows"][direction]["total"], sum(values.values()))
                self.assertAlmostEqual(p["mean"][field], fmean(city["years"][i][field] for i in years))
                self.assertAlmostEqual(p["flows"][direction]["high_share"],
                    sum(values[other["id"]] for other in provinces if other["id"] != "34" and other["pga"] >= .2) / sum(values.values()))
                top = sorted(values, key=lambda k: (-values[k], k))[:3]
                self.assertEqual([r["id"] for r in p["flows"][direction]["top"]], top)
            for field in ("inRate", "outRate", "netRate"):
                self.assertAlmostEqual(p["other"][field], fmean(other["years"][i][field]
                    for i in years for other in provinces if other["id"] != "34"))
        self.assertEqual(case["periods"]["2023"]["mean"]["departures"], 581330)
        self.assertEqual(case["periods"]["2023"]["mean"]["arrivals"], 412707)
