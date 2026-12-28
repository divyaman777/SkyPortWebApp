"""The sharp land around Starbase for the Starship film. Sentinel-2 passed over in the season of the flight and tells
the colours; USDA's NAIP aerial photo of October 2024 tells everything that is too fine for the satellite.

Writes public/textures/starship/land.webp (6 km), land-near.webp (the near square of the place), land-close.webp
(the square around Pad 2) and land-water.webp (6 km, white where there is water). Needs numpy, scipy, pillow and rasterio.
Usage: python scripts/starship/land.py <download-dir> [land] [near] [close] [water]
"""
import json, os, sys
import numpy as np
from PIL import Image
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


os.makedirs(f'{ROOT}/public/textures/starship', exist_ok=True)
wanted = sys.argv[2:]
if 'land' in (wanted or ['land']): bake('land', 0, 0, 6000, 4096, 80)  # components/starship/site.tsx knows the size
near = PLACE['ground']['near'][0]
if 'near' in (wanted or ['near']): bake('land-near', near['east'], near['north'], near['size'], 2048, 82)
close = json.load(open(f'{ROOT}/public/data/sites/close/starbase-pad-2.json'))
if 'close' in (wanted or ['close']): bake('land-close', *close['at'], close['size'], 1024, 85)
if 'water' in (wanted or ['water']): bake_water()  # from the photo that 'land' has downloaded
