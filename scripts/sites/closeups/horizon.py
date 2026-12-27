"""The land out to the horizon of every place: 120 km square, coarse, in the colours of a year without clouds.

Heights: the terrain tiles of scripts/sites/terrain.mjs. Colours: the Sentinel-2 composite of ESA WorldCover 2021,
which holds the share of light the ground reflects.

Output:
  public/textures/sites/horizon/<place>.webp      surface colour, 768 px
  public/data/sites/horizon/<place>.heights       gzip of Int16 metres above the sea, each the difference to the
                                                  one before; 257 rows from north to south, 468.75 m apart

Usage: horizon.py <download-dir> [place id ...]
"""
import glob, gzip, json, math, os, sys, threading
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import rasterio
from PIL import Image
from pyproj import Transformer
from scipy import ndimage as nd
import urllib.request

from colour import stored

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
SIZE, SIDE, PIXELS = 120_000, 257, 768
COLOURS = '/vsicurl/https://esa-worldcover-s2.s3.eu-central-1.amazonaws.com/rgbnir/2021/{folder}/ESA_WorldCover_10m_2021_v200_{tile}_S2RGBNIR.tif'
HEIGHTS = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'
ZOOM, FINE_ZOOM = 9, 13  # about 300 m and 20 m per pixel
SPOT_M, HILL_M2 = 350, 50_000  # masts and errors cover up to 16,000 m2, islets and hills 100,000 and more
OPEN_SEA = (0.006, 0.016, 0.028)
SNOW = (0.86, 0.88, 0.9)
QUIET = dict(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_TIMEOUT='30', GDAL_HTTP_CONNECTTIMEOUT='10', GDAL_HTTP_MAX_RETRY='2', VSI_CACHE='TRUE', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif')


def flat_map(place): return f"+proj=aeqd +lat_0={place['lat']} +lon_0={place['lon']} +datum=WGS84 +units=m"


def tile_name(south, west): return f"{'N' if south >= 0 else 'S'}{abs(south):02d}{'E' if west >= 0 else 'W'}{abs(west):03d}"


def read_tile(tile, cache):
    """One degree square at a sixteenth of its full size, about 160 m per pixel; None where there is nothing but sea."""
    path = f'{cache}/{tile_name(*tile)}.npy'
    if os.path.exists(path):
        kept = np.load(path)
        return kept if kept.size else None
    name = tile_name(*tile)
    try:
        with rasterio.Env(**QUIET), rasterio.open(COLOURS.format(folder=name[:3], tile=name)) as source:
            data = source.read((1, 2, 3), out_shape=(3, source.height // 16, source.width // 16)).astype('float32') / 10_000
    except rasterio.errors.RasterioIOError as error:
        if not any(text in str(error) for text in ('404', 'not recognized', 'does not exist')): raise
        data = np.zeros(0, 'float32')
    np.save(path, data)
    return data if data.size else None


def colours(place, cache):
    middle = (np.arange(PIXELS) + 0.5) / PIXELS * SIZE - SIZE / 2
    x, y = np.meshgrid(middle, -middle)
    lon, lat = Transformer.from_crs(flat_map(place), 'EPSG:4326', always_xy=True).transform(x, y)
    south, west = np.floor(lat).astype(int), np.floor(lon).astype(int)
    out, found = np.zeros((3, PIXELS, PIXELS), 'float32'), 0
    tiles = sorted(set(zip(south.ravel().tolist(), west.ravel().tolist())))
    with ThreadPoolExecutor(6) as pool: parts = list(pool.map(lambda tile: read_tile(tile, cache), tiles))
    for tile, part in zip(tiles, parts):
        if part is None: continue
        found += 1
        inside = (south == tile[0]) & (west == tile[1])
        row, column = (tile[0] + 1 - lat[inside]) * part.shape[1] - 0.5, (lon[inside] - tile[1]) * part.shape[2] - 0.5
        for band in range(3): out[band][inside] = nd.map_coordinates(part[band], [row, column], order=1, mode='nearest')
    return out, found


def height_tile(zoom, column, row, cache):
    path = f'{cache}/{zoom}-{column % 2 ** zoom}-{row}.png'
    if not os.path.exists(path):
        request = urllib.request.Request(HEIGHTS.format(z=zoom, x=column % 2 ** zoom, y=row), headers={'User-Agent': 'Mozilla/5.0'})
        data = urllib.request.urlopen(request, timeout=30).read()
        partly = f'{path}.{threading.get_ident()}'  # another thread may want the same tile
        with open(partly, 'wb') as file: file.write(data)
        os.replace(partly, path)
    rgb = np.asarray(Image.open(path).convert('RGB'), float)
    return rgb[..., 0] * 256 + rgb[..., 1] + rgb[..., 2] / 256 - 32768


def on_the_map(lat, lon, zoom):
    """Column and row in tiles of the web map."""
    row = (1 - np.arcsinh(np.tan(np.radians(np.clip(lat, -85, 85)))) / np.pi) / 2
    return (lon + 180) / 360 * 2 ** zoom, row * 2 ** zoom


def hill_area(lat, lon, half_way, cache):
    """Square metres around a point that reach half of its height, in the finest heights there are."""
    column, row = on_the_map(lat, lon, FINE_ZOOM)
    pixel = 40_075_017 * math.cos(math.radians(lat)) / 2 ** FINE_ZOOM / 256
    left, top = math.floor(column - 0.5), math.floor(row - 0.5)
    fine = np.vstack([np.hstack([height_tile(FINE_ZOOM, left + c, top + r, cache) for c in (0, 1)]) for r in (0, 1)])
    x, y, reach = round((column - left) * 256), round((row - top) * 256), max(1, round(SPOT_M / pixel))
    return (fine[max(0, y - reach):y + reach + 1, max(0, x - reach):x + reach + 1] > half_way).sum() * pixel ** 2


def without_masts(ground, lat, lon, cache):
    """Radar measured tall masts as well, and has a few wild errors: high points of next to no area with flat land all around."""
    around = np.ones((3, 3), bool); around[1, 1] = False
    highest, lowest = nd.maximum_filter(ground, footprint=around), nd.minimum_filter(ground, footprint=around)
    usual = nd.median_filter(ground, footprint=around)
    alone = np.argwhere(ground - highest > np.maximum(12, 1.5 * (highest - lowest)))
    with ThreadPoolExecutor(8) as pool:
        areas = pool.map(lambda at: hill_area(lat[tuple(at)], lon[tuple(at)], (ground[tuple(at)] + usual[tuple(at)]) / 2, cache), alone)
    for at, area in zip(alone, areas):
        if area < HILL_M2: ground[tuple(at)] = usual[tuple(at)]
    return ground


def heights(place, cache):
    line = np.linspace(-SIZE / 2, SIZE / 2, SIDE)
    x, y = np.meshgrid(line, -line)
    lon, lat = Transformer.from_crs(flat_map(place), 'EPSG:4326', always_xy=True).transform(x, y)
    column, row = on_the_map(lat, lon, ZOOM)
    left, top = int(column.min()), int(row.min())
    wide, high = int(column.max()) - left + 1, int(row.max()) - top + 1
    with ThreadPoolExecutor(8) as pool: loaded = list(pool.map(lambda at: height_tile(ZOOM, left + at[0], top + at[1], cache), [(c, r) for r in range(high) for c in range(wide)]))
    mosaic = np.vstack([np.hstack(loaded[r * wide:(r + 1) * wide]) for r in range(high)])
    found = nd.map_coordinates(mosaic, [(row - top) * 256 - 0.5, (column - left) * 256 - 0.5], order=1, mode='nearest')
    return without_masts(np.maximum(0, found), lat, lon, cache)  # the sea floor is not the ground


def bake(place, cache):
    ground = heights(place, cache)
    colour, found = colours(place, cache)
    missing = colour.sum(0) == 0
    if missing.any():
        is_polar = abs(place['lat']) > 60 and not found
        level = nd.zoom(ground, PIXELS / SIDE, order=1)[:PIXELS, :PIXELS]
        fill = np.where(level > 1, np.array(SNOW if is_polar else (0.12, 0.12, 0.08))[:, None, None], np.array(OPEN_SEA)[:, None, None])
        colour = np.where(missing, fill, colour)
    steps = np.diff(np.round(ground).astype(int).ravel(), prepend=0).astype('<i2')
    with open(f"{ROOT}/public/data/sites/horizon/{place['id']}.heights", 'wb') as file: file.write(gzip.compress(steps.tobytes(), 9, mtime=0))
    image = f"{ROOT}/public/textures/sites/horizon/{place['id']}.webp"
    display = np.clip(np.round(stored(colour) * 255), 1, 255).astype('uint8').transpose(1, 2, 0)
    Image.fromarray(display).save(image, quality=72, method=6)
    kilobytes = [os.path.getsize(p) // 1024 for p in (image, f"{ROOT}/public/data/sites/horizon/{place['id']}.heights")]
    return f"{place['id']}: {found} colour tiles, {missing.mean():.0%} without colour, {ground.max():.0f} m highest, kB {kilobytes}"


if __name__ == '__main__':
    downloads, only = sys.argv[1], sys.argv[2:]
    cache = f'{downloads}/horizon'
    for folder in (cache, f'{ROOT}/public/data/sites/horizon', f'{ROOT}/public/textures/sites/horizon'): os.makedirs(folder, exist_ok=True)
    places = [json.load(open(path)) for path in sorted(glob.glob(f'{ROOT}/public/data/sites/*.json')) if os.path.basename(path) != 'index.json']
    places = [place for place in places if 'ground' in place and (not only or place['id'] in only)]

    def attempt(place):
        try: return bake(place, cache)
        except Exception as error: return f"{place['id']}: FAILED {type(error).__name__} {error}"
    with ThreadPoolExecutor(4) as pool:
        for line in pool.map(attempt, places): print(line, flush=True)
