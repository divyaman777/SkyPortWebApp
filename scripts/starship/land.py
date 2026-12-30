"""The sharp land around Starbase for the Starship film. Sentinel-2 passed over in the season of the flight and tells
the colours; USDA's NAIP aerial photo of October 2024 tells everything that is too fine for the satellite.

Writes public/textures/starship/land.webp (6 km), land-near.webp (the near square of the place), land-close.webp
(the square around Pad 2), land-water.webp (6 km, white where there is water), and for the land farther out, from the
satellite alone, land-beyond.webp and land-beyond-water.webp (40 km). Needs numpy, scipy, pillow and rasterio.
Usage: python scripts/starship/land.py <download-dir> [land] [near] [close] [water] [beyond]
"""
import json, os, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import rasterio
from PIL import Image
from rasterio.enums import Resampling
from rasterio.transform import from_bounds
from rasterio.vrt import WarpedVRT
from scipy import ndimage as nd

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, f'{ROOT}/scripts/sites/closeups')
import naip
from colour import reflectance, stored

WIDE_M = 11  # what is finer than this comes from the aerial photo
OWN_TINT, STRENGTH = 0.4, 1.15
DOWNLOADS = sys.argv[1]
PLACE = json.load(open(f'{ROOT}/public/data/sites/starbase-pad-1.json'))
FAR = PLACE['ground']['far']
SATELLITE = np.asarray(Image.open(f"{ROOT}/public/textures/sites/{FAR['photo']['file']}").convert('RGB')) / 255
SPARE_M = 40  # around a square, for the blurring
BEYOND_M = 40_000  # components/starship/site.tsx knows it
NATIVE_M = 10  # one pixel of the satellite


def satellite_under(east, north, size, pixels):
    per_metre = SATELLITE.shape[0] / FAR['size']
    line = (np.arange(pixels) + 0.5) / pixels * size - size / 2
    columns = (east + line - FAR['east'] + FAR['size'] / 2) * per_metre - 0.5
    rows = (FAR['north'] + FAR['size'] / 2 - north + line) * per_metre - 0.5
    grid = np.meshgrid(rows, columns, indexing='ij')
    return np.stack([nd.map_coordinates(nd.gaussian_filter(band, 0.5), grid, order=1, mode='nearest') for band in reflectance(SATELLITE.transpose(2, 0, 1)).astype('f4')])


def bake(file, east, north, size, pixels, quality):
    half = max(abs(east), abs(north)) + size / 2 + SPARE_M  # the photo is cut around the place itself
    per_metre = pixels / size
    name = f'{file}-photo'
    if not os.path.exists(f'{DOWNLOADS}/{name}.npy'): naip.cut(name, PLACE['lat'], PLACE['lon'], half, round(2 * half * per_metre), DOWNLOADS)
    photo = np.load(f'{DOWNLOADS}/{name}.npy')[:3]
    detail = ((photo.astype('f4') + 1) / 256) ** 2.2
    smooth = np.stack([nd.gaussian_filter(band, WIDE_M * per_metre) for band in detail])
    own, grey = np.clip(detail / smooth, 0.2, 4), np.clip(detail.mean(0) / smooth.mean(0), 0.2, 4)
    finer = (OWN_TINT * own + (1 - OWN_TINT) * grey) ** STRENGTH
    left, top = round((half + east - size / 2) * per_metre), round((half - north - size / 2) * per_metre)
    colours = np.maximum(satellite_under(east, north, size, pixels), 0.004) * finer[:, top:top + pixels, left:left + pixels]
    path = f'{ROOT}/public/textures/starship/{file}.webp'
    Image.fromarray((np.clip(stored(colours), 0, 1) * 255 + 0.5).astype(np.uint8).transpose(1, 2, 0)).save(path, quality=quality, method=6)
    print(file, f'{size / pixels:.2f} m', os.path.getsize(path) // 1024, 'kB')


def bake_water(pixels=2048):
    # Water swallows infrared light, which plants and sand send back
    green, infrared = (nd.gaussian_filter(band.astype('f4'), 0.7) + 1 for band in np.load(f'{DOWNLOADS}/land-photo.npy')[[1, 3]])
    wetness = (green - infrared) / (green + infrared)
    # Waves and lone dark roofs are not shores
    water = nd.median_filter(np.clip((wetness - 0.02) / 0.16, 0, 1), 5)
    pools, count = nd.label(water > 0.3)
    small = nd.sum_labels(np.ones_like(water), pools, np.arange(count + 1)) < 5000 / (6000 / 4096) ** 2  # square metres
    small[0] = False
    water[nd.binary_dilation(small[pools], iterations=2)] = 0
    spare = round((water.shape[0] - 4096) / 2)
    path = f'{ROOT}/public/textures/starship/land-water.webp'
    Image.fromarray((water[spare:spare + 4096, spare:spare + 4096] * 255).astype(np.uint8)).resize((pixels, pixels), Image.BOX).save(path, quality=70, method=6)
    print('land-water', f'{(water > 0.5).mean():.2f} is water', os.path.getsize(path) // 1024, 'kB')


def beyond_bands():
    """Blue, green, red and infrared reflectance of the 40 km around, from the same pass as the 12 km photo of the place: only then do both have one colour."""
    kept = f'{DOWNLOADS}/land-beyond.npy'
    if os.path.exists(kept): return np.load(kept)
    pixels, half, day = BEYOND_M // NATIVE_M, BEYOND_M / 2, FAR['photo']['date']
    d = half / 111_000 * 1.02
    dx = d / np.cos(np.radians(PLACE['lat']))
    scenes = naip.ask(f'{naip.API}/stac/v1/search', {
        'collections': ['sentinel-2-l2a'], 'datetime': f'{day}T00:00:00Z/{day}T23:59:59Z', 'limit': 20,
        'bbox': [PLACE['lon'] - dx, PLACE['lat'] - d, PLACE['lon'] + dx, PLACE['lat'] + d],
    })['features']
    token = naip.ask(f'{naip.API}/sas/v1/token/sentinel-2-l2a')['token']
    here = f"+proj=aeqd +lat_0={PLACE['lat']} +lon_0={PLACE['lon']} +datum=WGS84 +units=m"
    counts = np.zeros((4, pixels, pixels), 'uint16')
    for scene in sorted(scenes, key=lambda scene: scene['properties']['s2:nodata_pixel_percentage']):
        def read(name):
            with rasterio.open(f"/vsicurl/{scene['assets'][name]['href']}?{token}") as source, WarpedVRT(
                source, crs=here, transform=from_bounds(-half, -half, half, half, pixels, pixels), width=pixels, height=pixels, resampling=Resampling.cubic) as view:
                return view.read(1)
        blank = counts.max(0) == 0
        if not blank.any(): break
        with ThreadPoolExecutor(4) as pool: counts[:, blank] = np.stack(list(pool.map(read, ('B02', 'B03', 'B04', 'B08'))))[:, blank]
        print(scene['id'], f'{blank.mean():.2f} was missing')
    assert counts.max(0).min() > 0, 'parts of the land have no photo'
    bands = (np.maximum(counts.astype('f4') - 1000, 0) / 10_000).astype('f4')  # ESA's processing baseline 4.00 and later
    np.save(kept, bands)
    return bands


def bake_beyond(pixels=3072, water_pixels=1024):
    blue, green, red, infrared = beyond_bands()
    colours = np.stack([red, green, blue])
    save = lambda picture, name, size, quality: picture.resize((size, size), Image.LANCZOS).save(f'{ROOT}/public/textures/starship/{name}.webp', quality=quality, method=6)
    save(Image.fromarray((np.clip(stored(colours), 0, 1) * 255 + 0.5).astype(np.uint8).transpose(1, 2, 0)), 'land-beyond', pixels, 78)
    # Water swallows infrared light, which plants and sand send back
    wetness = (green - infrared) / np.maximum(green + infrared, 1e-3)
    water = nd.median_filter(np.clip(wetness / 0.2, 0, 1), 3)
    save(Image.fromarray((water * 255).astype(np.uint8)), 'land-beyond-water', water_pixels, 70)
    for name in ('land-beyond', 'land-beyond-water'): print(name, os.path.getsize(f'{ROOT}/public/textures/starship/{name}.webp') // 1024, 'kB')


os.makedirs(f'{ROOT}/public/textures/starship', exist_ok=True)
wanted = sys.argv[2:]
if 'land' in (wanted or ['land']): bake('land', 0, 0, 6000, 4096, 80)  # components/starship/site.tsx knows the size
near = PLACE['ground']['near'][0]
if 'near' in (wanted or ['near']): bake('land-near', near['east'], near['north'], near['size'], 2048, 82)
close = json.load(open(f'{ROOT}/public/data/sites/close/starbase-pad-2.json'))
if 'close' in (wanted or ['close']): bake('land-close', *close['at'], close['size'], 1024, 85)
if 'water' in (wanted or ['water']): bake_water()  # from the photo that 'land' has downloaded
if 'beyond' in (wanted or ['beyond']): bake_beyond()
