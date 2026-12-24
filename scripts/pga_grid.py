"""ESHM20 model noktalarını ve bu noktaların il bazında basit özetini hazırla."""

import json
import math
import re

import numpy as np
import shapely
from pyproj import Transformer

from .build_hazard import CODES

PROJECTION = "+proj=laea +lat_0=39 +lon_0=35 +datum=WGS84"
STEP = 0.1


def region_codes(path):
    """Aynı TÜİK sınır dosyasından her il için İBBS Düzey 2 kodunu al."""
    codes = {}
    for feature in json.loads(path.read_bytes())["features"]:
        props = feature["properties"]
        code = str(props["duzeyKodu"]).zfill(2)
        region = props["bolgeKodu"]
        if (code in codes or not re.fullmatch(r"TR[1-9A-C][0-9]", region)
                or props["nutsKodu"][:-1] != region):
            raise ValueError(f"{code} için geçersiz veya yinelenen bölge kodu.")
        codes[code] = region
    if sorted(codes) != CODES or len(set(codes.values())) != 26:
        raise ValueError("81 il ve 26 İBBS Düzey 2 bölgesi bekleniyor.")
    return codes


def province_summary(points, borders, provinces):
    """Yalnızca merkezi il içinde kalan model noktalarını, birer kez say."""
    if [r["province_id"] for r in provinces] != CODES or len(borders) != len(CODES):
        raise ValueError("Sıralı 81 il bekleniyor.")
    x, y, pga = np.asarray(points).T
    tr = Transformer.from_crs(4326, 3035, always_xy=True)
    sites = shapely.points(*tr.transform(x, y))
    indices, owners = shapely.STRtree(borders).query(sites, predicate="within")
    if len(np.unique(indices)) != len(indices):
        raise ValueError("Bir model noktası birden fazla il içinde.")
    rows = []
    for i, row in enumerate(provinces):
        values = pga[indices[owners == i]]
        if not len(values):
            raise ValueError(f"{row['province']} için model noktası yok.")
        rows.append(dict(province_id=row["province_id"], province=row["province"],
                         site_count=len(values), mean_pga_g=f"{math.fsum(values)/len(values):.8f}",
                         min_pga_g=f"{values.min():.8f}", max_pga_g=f"{values.max():.8f}"))
    return rows


def grid_cells(points, outline):
    """Kara ile kesişen her 0,1° hücre için kaynak indeksi ve dört köşe döndür."""
    x, y, _ = np.asarray(points).T
    ix = np.rint((x - x.min()) / STEP).astype(int)
    iy = np.rint((y - y.min()) / STEP).astype(int)
    if (not np.allclose(x, x.min() + ix * STEP, atol=1e-8, rtol=0)
            or not np.allclose(y, y.min() + iy * STEP, atol=1e-8, rtol=0)
            or len(set(zip(ix, iy))) != len(points)):
        raise ValueError("Model noktaları 0,1 derecelik ızgarayla uyumsuz.")
    # Fazladan bir sıra, ülke sınırında veri eksikse de kontrolü çalıştırır.
    table = np.full((iy.max() + 3, ix.max() + 3), -1, dtype=int)
    table[iy + 1, ix + 1] = np.arange(len(points))
    lon = x.min() + (np.arange(table.shape[1] + 1) - 1.5) * STEP
    lat = y.min() + (np.arange(table.shape[0] + 1) - 1.5) * STEP
    tr = Transformer.from_crs(4326, PROJECTION, always_xy=True)
    nodes = np.stack(tr.transform(*np.meshgrid(lon, lat)), axis=-1)
    corners = np.stack([nodes[:-1, :-1], nodes[:-1, 1:], nodes[1:, 1:], nodes[1:, :-1]], axis=2)
    shapely.prepare(outline)
    inside = shapely.intersects(outline, shapely.polygons(corners))
    if (np.any(table[inside] < 0) or inside[[0, -1], :].any() or inside[:, [0, -1]].any()):
        raise ValueError("Türkiye sınırları içinde eksik PGA hücresi var.")
    return table[inside], corners[inside]
