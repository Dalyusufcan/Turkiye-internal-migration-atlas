"""İsteğe bağlı coğrafi bağımlılıklarla küçük mekânsal eşleştirme sınamaları."""

import unittest

try:
    from scripts import prepare_population as geo
    from scripts import pga_grid
except ModuleNotFoundError as exc:
    if exc.name not in {"numpy", "shapely", "mapbox_vector_tile", "pyproj", "scipy"}:
        raise
    raise unittest.SkipTest("Mekânsal testler için requirements-geo.txt gerekir.") from exc


class SpatialTests(unittest.TestCase):
    def test_grid_rejects_gaps_and_duplicates(self):
        points = [(35.0 + i / 10, 39.0, 0.1) for i in (-1, 0, 1)]
        tr = geo.Transformer.from_crs(4326, pga_grid.PROJECTION, always_xy=True)
        x, y = tr.transform(35.0, 39.0)
        outline = geo.shapely.box(x - 500, y - 500, x + 500, y + 500)
        ids, _ = pga_grid.grid_cells(points, outline)
        self.assertEqual(ids.tolist(), [1])
        for bad in (points[::2], points + [points[1]]):
            with self.assertRaises(ValueError):
                pga_grid.grid_cells(bad, outline)

    def test_grid_summary_uses_each_interior_point_once(self):
        provinces = [dict(province_id=c, province=c) for c in pga_grid.CODES]
        tr = geo.Transformer.from_crs(4326, 3035, always_xy=True)
        points, borders = [], []
        for i in range(81):
            lon = 30 + i / 10
            x, y = tr.transform(lon, 39)
            borders.append(geo.shapely.box(x - 500, y - 500, x + 500, y + 500))
            points.extend([(lon, 39, 0.2), (lon, 39.001, 0.6), (lon, 39.03, 0.7)])
        rows = pga_grid.province_summary(points, borders, provinces)
        self.assertTrue(all(r["site_count"] == 2 and r["mean_pga_g"] == "0.40000000" for r in rows))

    def test_nearest_province_and_tie(self):
        borders = [geo.shapely.box(0, 0, 1, 1), geo.shapely.box(3, 0, 4, 1)]
        xy = geo.np.array([[0.5, 0.5], [2, 0.5], [5, 0.5]])
        ids, distances, ties = geo.assign_provinces(xy, borders)
        self.assertEqual(ids.tolist(), [1, 1, 2])
        self.assertEqual(distances.tolist(), [0, 1, 1])
        self.assertEqual(ties.tolist(), [False, True, False])

    def test_nearest_site_accounts_for_latitude(self):
        tr = geo.Transformer.from_crs(4326, 3035, always_xy=True)
        xy = geo.np.array([tr.transform(30.0, 40.0), tr.transform(30.0, 40.05)])
        pga = geo.np.array([[30.060, 40.0, 0.1], [30.0, 40.05, 0.5]])
        index, km = geo.match_pga(xy, pga)
        self.assertEqual(index.tolist(), [0, 1])
        self.assertAlmostEqual(km[0], 5.11, places=2)
        self.assertLess(km[1], 0.001)

    def test_duplicate_tiles_and_conflicting_counts(self):
        tr = geo.Transformer.from_crs(3035, 3857, always_xy=True)
        x, y = tr.transform(6241500, 2157500)
        scale = 2 * geo.np.pi * 6378137 / 1024
        rows = geo.np.array([[8, 120, x / scale + 512, 512 - y / scale]] * 2)
        ids = geo.np.array([8, 8])
        cells = geo.unique_cells(rows, ids)
        self.assertEqual(cells.tolist(), [[8, 120, 6241500, 2157500]])
        rows[1, 1] = 100
        with self.assertRaises(ValueError):
            geo.unique_cells(rows, ids)
