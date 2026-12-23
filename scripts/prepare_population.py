"""TÜİK 2022 nüfus hücrelerini tekilleştirip il ve ESHM20 noktasına göre topla."""

import argparse
import hashlib
import json
import time
from pathlib import Path
from urllib.request import urlopen

import numpy as np
import shapely
from mapbox_vector_tile import decode
from pyproj import Transformer
from scipy.spatial import cKDTree

from .build_hazard import DATA, WEIGHTS, COVERAGE, load_pga, read_csv, save_csv

PORTAL = "https://cip.tuik.gov.tr/assets"
MANIFEST = DATA / "raw/tuik/grid_2022_manifest.csv"
SHA_BORDERS = "6b4a652d805ba5c554bb86ab7709cba33006d2a8e689b38797f11dd42bde272c"


def cached_file(path, source, expected, download):
    """Var olan bir dosyayı değiştirmeden doğrula. İndirme isteğe bağlıdır."""
    if not path.exists() and download:
        with urlopen(f"{PORTAL}/{source}", timeout=45) as response:
            data = response.read()
        if hashlib.sha256(data).hexdigest() != expected:
            raise ValueError(f"Kaynak değişti: {source}")
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        time.sleep(0.4)
    if not path.is_file():
        raise FileNotFoundError(f"{path} eksik. İndirme için --download kullanın.")
    if hashlib.sha256(path.read_bytes()).hexdigest() != expected:
        raise ValueError(f"Yerel dosya değişti: {path}")
    return path


def source_files(cache, download):
    borders = cached_file(cache / "nuts3.json", "geometri/nuts3.json", SHA_BORDERS, download)
    paths = []
    for row in read_csv(MANIFEST):
        x, y = int(row["x"]), int(row["y"])
        path = cache / f"tiles/10/{x}/{y}.pbf"
        url = f"veri/grid_katmani/2022/10/{x}/{y}.bin"
        paths.append(cached_file(path, url, row["sha256"], download))
    if len(paths) != 998 or len(set(paths)) != 998:
        raise ValueError("Eksik veya yinelenen harita paftası.")
    return borders, paths


def tile_rows(path):
    """Tam kareleri oku. Komşu paftalarda yinelenen hücreler daha sonra birleşir."""
    layer = decode(path.read_bytes(), default_options={"y_coord_down": True})["default"]
    x, y = int(path.parent.name), int(path.stem)
    extent = layer["extent"]
    rows = []
    ids = []
    for feature in layer["features"]:
        cell = feature["id"]
        ids.append(cell)
        geom = feature["geometry"]
        if geom["type"] != "Polygon" or len(geom["coordinates"]) != 1:
            raise ValueError(f"{path} / {cell} beklenmeyen geometri.")
        ring = geom["coordinates"][0]
        # Tamponun kesik parçalarını kullanma. Tam kare komşu paftada bulunur.
        if len(ring) != 5 or not all(-200 < v < extent + 200 for p in ring for v in p):
            continue
        col = x + sum(p[0] for p in ring[:4]) / (4 * extent)
        row = y + sum(p[1] for p in ring[:4]) / (4 * extent)
        pop = feature["properties"]["toplam_nufus"]
        if not float(pop).is_integer() or (pop < 0 and pop != -9999):
            raise ValueError(f"{path} / {cell} geçersiz nüfus.")
        rows.append((cell, pop, col, row))
    return np.array(rows, dtype=float).reshape(-1, 4), np.array(ids, dtype=np.int64)


def unique_cells(rows, all_ids):
    scale = 2 * np.pi * 6378137 / 1024  # z=10, Web Mercator
    x, y = Transformer.from_crs(3857, 3035, always_xy=True).transform(
        (rows[:, 2] - 512) * scale, (512 - rows[:, 3]) * scale
    )
    coords = np.column_stack((x, y))
    centers = np.floor(coords / 1000) * 1000 + 500
    residual = np.max(np.abs(coords - centers), axis=1)
    if not np.all(residual < 10):
        raise ValueError(f"EPSG:3035 hücre merkezi sapması {residual.max():.2f} m.")
    cells = np.column_stack((rows[:, :2], centers)).astype(np.int64)
    cells = np.unique(cells, axis=0)
    if len(np.unique(cells[:, 0])) != len(cells):
        raise ValueError("Aynı kimlik için konum veya nüfus çelişkisi.")
    if not np.array_equal(cells[:, 0], np.unique(all_ids)):
        raise ValueError(f"{len(np.setdiff1d(all_ids, cells[:, 0]))} hücrenin tam geometrisi yok.")
    if len(np.unique(cells[:, 2:], axis=0)) != len(cells):
        raise ValueError("Bir hücre merkezinin birden fazla kimliği var.")
    return cells


def load_borders(path):
    data = path.read_bytes()
    features = json.loads(data)["features"]
    features.sort(key=lambda f: int(f["properties"]["duzeyKodu"]))
    if [int(f["properties"]["duzeyKodu"]) for f in features] != list(range(1, 82)):
        raise ValueError("İl kodları eksik veya tekrarlı.")
    shapes = shapely.from_geojson([json.dumps(f["geometry"]) for f in features])
    project = Transformer.from_crs(4326, 3035, always_xy=True)
    projected = shapely.transform(shapes, project.transform, interleaved=False)
    return shapely.make_valid(projected, method="structure", keep_collapsed=False)


def assign_provinces(xy, borders):
    # Önce uzaklık, eşitlik halinde küçük il kodu. Sınırdaki eşitlikleri işaretle.
    hits, distances = shapely.STRtree(borders).query_nearest(
        shapely.points(xy), return_distance=True, all_matches=True
    )
    order = np.lexsort((hits[1], distances, hits[0]))
    n = np.bincount(hits[0], minlength=len(xy))
    if not np.all(n):
        raise ValueError("En az bir hücreye il atanamadı.")
    idx = order[np.cumsum(n) - n]
    return hits[1, idx] + 1, distances[idx], n > 1


def unit_sphere(lon, lat):
    lon, lat = np.radians(lon), np.radians(lat)
    return np.column_stack((np.cos(lat) * np.cos(lon), np.cos(lat) * np.sin(lon), np.sin(lat)))


def match_pga(xy, pga):
    lon, lat = Transformer.from_crs(3035, 4326, always_xy=True).transform(xy[:, 0], xy[:, 1])
    nodes = cKDTree(unit_sphere(pga[:, 0], pga[:, 1]))
    chord, index = nodes.query(unit_sphere(lon, lat))
    km = 2 * 6371.0088 * np.arcsin(chord / 2)
    return index, km


def aggregate(cells, borders, pga):
    # -9999 yalnızca hücre sayısında raporlanır. Ağırlıklara girmez.
    subset = cells[cells[:, 1] != 0]
    pop, xy = subset[:, 1], subset[:, 2:]
    codes, edge, ties = assign_provinces(xy, borders)
    index, km = match_pga(xy, pga)
    if np.max(km[pop > 0]) > 10 or np.max(edge[pop > 0]) > 10000:
        raise ValueError("10 km eşleştirme sınırını aşan nüfus hücresi var.")

    weights, coverage = [], []
    for code in range(1, 82):
        region = codes == code
        selected = region & (pop > 0)
        uncertain = selected & ((edge > 0) | ties)
        nodes, group = np.unique(index[selected], return_inverse=True)
        total = np.bincount(group, weights=pop[selected])
        sensitive = np.bincount(group, weights=pop[selected] * uncertain[selected])
        for site, count, extra in zip(nodes, total, sensitive):
            weights.append(dict(province_id=f"{code:02d}", site_index=int(site),
                                population=int(count), boundary_population=int(extra)))
        coverage.append(dict(
            province_id=f"{code:02d}", positive_cells=int(selected.sum()),
            masked_cells=int(np.sum(region & (pop == -9999))),
            weighted_population=int(pop[selected].sum()),
            outside_cells=int(np.sum(selected & (edge > 0))),
            outside_population=int(pop[selected & (edge > 0)].sum()),
            tied_cells=int(np.sum(selected & ties)),
            tied_population=int(pop[selected & ties].sum()),
            boundary_population=int(pop[uncertain].sum()),
            max_border_km=f"{edge[selected].max() / 1000:.4f}",
            max_pga_km=f"{km[selected].max():.4f}",
        ))
    return weights, coverage


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=DATA.parent / ".cache/tuik_2022")
    parser.add_argument("--download", action="store_true", help="Eksik kaynakları TÜİK’ten al.")
    parser.add_argument("--check", action="store_true", help="Çıktıları değiştirmeden doğrula.")
    args = parser.parse_args()
    border_path, paths = source_files(args.cache, args.download)
    rows, ids = zip(*(tile_rows(p) for p in paths))
    cells = unique_cells(np.vstack(rows), np.concatenate(ids))
    if not np.array_equal(cells[:, 0], np.arange(786470)):
        raise ValueError("Beklenen 786.470 hücre kimliği bulunamadı.")
    weights, coverage = aggregate(cells, load_borders(border_path), np.array(load_pga()))
    save_csv(WEIGHTS, weights, args.check)
    save_csv(COVERAGE, coverage, args.check)
    print(f"{len(cells)} hücre, {len(weights)} il–PGA noktası çifti, {len(coverage)} il.")


if __name__ == "__main__":
    main()
