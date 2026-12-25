"""İsteğe bağlı ilçe ve yerleşim katmanlarını mevcut atlas izdüşümünde hazırla."""

import argparse
import gzip
import hashlib
import json
import re
import subprocess
import tempfile
from pathlib import Path
from urllib.request import urlopen

import numpy as np
import shapely as shp
from pyproj import Transformer
from scipy import ndimage

from .build_hazard import DATA, CODES, load_pga, read_csv, GRID
from .pga_grid import PROJECTION
from .prepare_population import load_borders, cached_file, SHA_BORDERS

DISTRICT_HASH = "47e6b0c3950a701e205bac52bec9224eeb96b8ce90c221a6ee221ef604e6dce5"
WSF = "https://download.geoservice.dlr.de/WSF2019/files/"
MANIFEST = DATA / "raw/wsf2019.sha256"
TARGET = DATA / "interim"
STEP = 250
EXTENT = (-920000, -400000, 920000, 400000)


def project(source, dest, shapes):
    transform = Transformer.from_crs(source, dest, always_xy=True)
    return shp.transform(shapes, transform.transform, interleaved=False)


def geometry(shape, screen):
    rings = []
    for part in shp.get_parts(shape):
        for ring in shp.get_rings(part):
            coords = [screen(x, y) for x, y in ring.coords[:-1]]
            if len(set(coords)) >= 3:
                rings.append("M" + " ".join(f"{x},{y}" for x, y in coords) + "Z")
    return "".join(rings)


def districts(cache, download):
    provinces = load_borders(cached_file(cache / "nuts3.json", "geometri/nuts3.json", SHA_BORDERS, download))
    features = json.loads(cached_file(cache / "nuts4.json", "geometri/nuts4.json",
                                      DISTRICT_HASH, download).read_bytes())["features"]
    if len({f["properties"]["duzeyKodu"] for f in features}) != 973 or len(features) != 973:
        raise ValueError("İlçe sayısı değişmiş.")
    raw = shp.from_geojson([json.dumps(f["geometry"]) for f in features])
    polygons = shp.make_valid(project(4326, 3035, raw), method="structure", keep_collapsed=False)
    ii, jj = shp.STRtree(provinces).query(polygons)
    areas = np.zeros((len(polygons), 81))
    areas[ii, jj] = shp.area(shp.intersection(polygons[ii], provinces[jj]))
    owners = areas.argmax(axis=1)
    # Genelleştirilmiş il altlığında Adalar yer almıyor. TR10 tek il içerir.
    for idx, props in enumerate(f["properties"] for f in features):
        if props["bolgeKodu"] == "TR10" and props["duzeyKodu"] == 1103:
            owners[idx] = 33
        elif areas[idx].max() < shp.area(polygons[idx]) * .5:
            raise ValueError(f"Belirsiz il eşleşmesi {props}")
    view = project(3035, PROJECTION, provinces)
    left, _, right, top = shp.total_bounds(view)
    scale = 1320 / (right - left)

    def screen(x, y):
        return round(60 + (x - left) * scale, 2), round(158 + (top - y) * scale, 2)

    locations = np.asarray(load_pga())
    tr = Transformer.from_crs(4326, 3035, always_xy=True)
    sites = shp.points(*tr.transform(*locations[:, :2].T))
    idx, province_ids = shp.STRtree(provinces).query(sites, predicate="within")
    polygons = project(3035, PROJECTION, polygons)
    data = {"origin": [left, top, scale], "byCode": {}}
    outlines = []
    for n, row in enumerate(read_csv(GRID)):
        group = []
        code = CODES[n]
        matches = np.flatnonzero(owners == n)
        for k in matches:
            props = features[k]["properties"]
            if props["bolgeKodu"] != row["nuts2"]:
                raise ValueError(f"Bölge uyuşmuyor {props}")
            name = props["name"].replace("İ", "i").replace("I", "ı").lower()
            name = " ".join(word[0].replace("i", "İ").upper() + word[1:] for word in name.split())
            area = polygons[k]
            center, edge = shp.maximum_inscribed_circle(area, tolerance=60).coords
            radius = np.hypot(*(np.subtract(center, edge))) * scale
            group.append([name, *screen(*center), round(radius, 2), geometry(area, screen)])
        outline = shp.union_all(polygons[matches])
        outlines.append(outline)
        values = locations[idx[province_ids == n], 2].tolist()
        if (len(values) != int(row["site_count"]) or code != row["province_id"]
                or abs(sum(values) / len(values) - float(row["mean_pga_g"])) > 1e-8):
            raise ValueError("İl özeti uyuşmuyor.")
        data["byCode"][code] = dict(districts=sorted(group, key=lambda r: -r[3]),
                                    outline=geometry(outline, screen), members=sorted(idx[province_ids == n].tolist()))
    return data, outlines, screen


def density_raster(cache, download):
    paths = []
    for line in MANIFEST.read_text().splitlines():
        expected, rel = line.split()
        if not re.fullmatch(r"wsf/WSF2019_v1_\d{2}_\d{2}\.tif", rel):
            raise ValueError(rel)
        path = cache / rel
        if not path.exists() and download:
            path.parent.mkdir(parents=True, exist_ok=True)
            with urlopen(WSF + path.name, timeout=90) as source:
                chunk = source.read()
            if hashlib.sha256(chunk).hexdigest() != expected:
                raise ValueError(path.name)
            path.write_bytes(chunk)
        if hashlib.sha256(path.read_bytes()).hexdigest() != expected:
            raise ValueError(path.name)
        paths.append(str(path.resolve()))
    if len(set(paths)) != 37:
        raise ValueError("37 WSF paftası gerekli.")
    with tempfile.TemporaryDirectory() as tmp:
        vrt = str(Path(tmp) / "settlement.vrt")
        tif = str(Path(tmp) / "density.tif")
        subprocess.run(["gdalbuildvrt", "-q", vrt, *paths], check=True)
        # Tam çözünürlüklü 0/255 maskesini alan payına dönüştür. Hazır piramitleri kullanma.
        subprocess.run(["gdalwarp", "-q", "-of", "GTiff", "-co", "COMPRESS=LZW", "-t_srs", PROJECTION,
                        "-te", *map(str, EXTENT), "-tr", "250", "250", "-ovr", "NONE", "-r", "average",
                        "-wm", "200", "-multi", "-wo", "NUM_THREADS=2", vrt, tif], check=True)
        return read_density(tif)


def read_density(tif):
    with tempfile.TemporaryDirectory() as tmp:
        raw = Path(tmp) / "share.bin"
        subprocess.run(["gdal_translate", "-q", "-of", "ENVI", str(tif), str(raw)], check=True)
        return np.fromfile(raw, dtype=np.uint8).reshape(3200, 7360)


def settlements(density, outlines, screen):
    # 250 m hücrede en az %20 yerleşim. Kenar komşusu en az 8 hücre (0,5 km²).
    labels, _ = ndimage.label(density >= 51)
    keep = np.bincount(labels.ravel()) >= 8
    keep[0] = False
    mask = keep[labels]
    r, a = np.nonzero(mask & ~np.pad(mask[:, :-1], ((0, 0), (1, 0))))
    _, b = np.nonzero(mask & ~np.pad(mask[:, 1:], ((0, 0), (0, 1))))
    left, _, _, top = EXTENT
    runs = shp.box(left + a * STEP, top - (r + 1) * STEP, left + (b + 1) * STEP, top - r * STEP)
    shapes = shp.get_parts(shp.union_all(runs).simplify(140))
    tree = shp.STRtree(shapes)
    result = {}
    for code, outline in zip(CODES, outlines, strict=True):
        hit = tree.query(outline, predicate="intersects")
        result[code] = "".join(geometry(part, screen) for part in
                               shp.get_parts(shp.intersection(shapes[np.sort(hit)], outline)))
    if any(not v for v in result.values()):
        raise ValueError("Yerleşim katmanı eksik.")
    return result


def save(name, obj, check=False):
    body = json.dumps(obj, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode()
    path = TARGET / (name + ".json.gz")
    if check:
        if gzip.decompress(path.read_bytes()) != body:
            raise ValueError(f"Güncel olmayan dosya {path}")
    else:
        path.write_bytes(gzip.compress(body, mtime=0))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=DATA.parent / ".cache/detail")
    parser.add_argument("--download", action="store_true")
    parser.add_argument("--check", action="store_true")
    options = parser.parse_args()
    detail, shapes, transform = districts(options.cache, options.download)
    urban = settlements(density_raster(options.cache, options.download), shapes, transform)
    save("districts", detail, options.check)
    save("settlements", urban, options.check)
