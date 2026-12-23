"""İsteğe bağlı coğrafi bağımlılıklarla küçük mekânsal eşleştirme sınamaları."""

import unittest

try:
    from scripts import prepare_population as geo
except ModuleNotFoundError as exc:
    if exc.name not in {"numpy", "shapely", "mapbox_vector_tile", "pyproj", "scipy"}:
        raise
    raise unittest.SkipTest("Mekânsal testler için requirements-geo.txt gerekir.") from exc


class SpatialTests(unittest.TestCase):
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
