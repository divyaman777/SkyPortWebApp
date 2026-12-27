"""Sharper photos for the near squares, in the colours that Sentinel-2 measured: USDA's NAIP for places
in the USA, the sources of abroad.py for others.

Writes public/textures/sites/<place>-near-<n>.webp and -kinds.webp, and notes them in
scripts/sites/ground/<place>.json. Run it after build-site-ground.mjs and build-sites.mjs, and
build-sites.mjs once more after it.

Usage: near.py <download-dir> [place id ...]
"""
import json, os, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
from scipy import ndimage as nd

import abroad, mapped, naip
from bake import KIND_PIXELS, ROOT, WideGround, centre_of, kinds_from_satellite, kinds_of, to_image
from colour import Calibration, SeamedCalibration, evened, lit, reflectance, renewed, stored, tinted, without_sky_tint
from retouch import PLAIN, filled, modelled_in, without

PIXELS = 2048
IS_US = ('United States', 'USA', 'Puerto')
# What was thrown there by a tower that stands elsewhere in the scene: corners, metres east and north of the place
SHADOWS = {'kourou-ela-4': [[(-76, 58), (-40, 66), (10, 42), (8, 34), (-24, 24), (-22, -24), (-46, -6), (-60, 24)], [(-100, -18), (-96, -6), (-38, 0), (-38, -8)], [(42, 26), (46, 34), (82, 50), (84, 44)]]}
# Where two flights with different colours meet: norths and easts of the seam, metres from the place
SEAMS = {'ksc-lc-39a': ((-9081, -8739, -8651, -8476, -8389, -8301, -8183, -7959, -7735), (3865, 3870, 3864, 3862, 3867, 3871, 3879, 3888, 3900))}
SATELLITE_M, FINE_M = 10, 2.5
MELTS_M = 45  # along its rim a painted square takes on the colours of the wide photo around it  # how fine the wide photo and the photos of the near squares are
COARSE_M = 1.2  # metres per pixel from which half the pixels show as much
# Metres east and north, where surveyed antenna pads in the photo show that the wide photo is a little off
PINNED = {'alma': (3.4, -9.6)}
# Where the photo is older than the pad or dish: metres east and north of the place, and radius
REBUILT = {'spaceport-kii': [(0, 40, 200), (-180, 220, 190), (-290, 470, 200)], 'jaxa-usuda': [(-956, 954, 150), (-850, 780, 130)]}
MIN_LIKENESS = 0.25  # photos of the wrong place reach 0.14 at most


def satellite_of(place_id, far, square):
    """The part of the wide photo under a square."""
    return cut_from(f'{place_id}-far.webp', far, square)


def cut_from(file, far, square):
    """Reflectances in the part of a photo under a square; `far`: where the photo lies."""
    image = np.asarray(Image.open(f'{ROOT}/public/textures/sites/{file}').convert('RGB')) / 255
    per_metre = image.shape[0] / far['size']
    left = (square['east'] - square['size'] / 2 - far['east'] + far['size'] / 2) * per_metre
    top = (far['north'] + far['size'] / 2 - square['north'] - square['size'] / 2) * per_metre
    side = square['size'] * per_metre
    cut = image[round(top):round(top + side), round(left):round(left + side)]
    return reflectance(cut.transpose(2, 0, 1))


def without_haze(photo):
    """From a satellite's raw counts to 0 to 255. The haze below it adds the same light everywhere: the deepest shadow shows how much."""
    haze, bright = np.percentile(photo, (0.01, 99.7), axis=(1, 2))[:, :, None, None]
    return (photo - haze) * (235 / (bright - haze))


def photograph(downloads, place, k, square):
    """The photo of a near square, in place: four bands in the USA, three elsewhere; None where there is none."""
    name = f"{place['id']}@near{k}"
    file = f'{downloads}/photo/{name}.npy'
    is_abroad = place['id'] in abroad.SOURCES
    if not os.path.exists(file):
        lat, lon = centre_of(place, (square['east'], square['north']))
        if is_abroad: abroad.cut(name, place['id'], lat, lon, square['size'] / 2, PIXELS, f'{downloads}/photo')
        else: naip.cut(name, lat, lon, square['size'] / 2, PIXELS, f'{downloads}/photo')
    if not os.path.exists(file): return None
    photo = np.load(file)
    if photo.shape[1] > PIXELS:
        photo, alike, moved = abroad.into_place(photo, satellite_of(place['id'], place['ground']['far'], square), square['size'] / PIXELS, square['size'], PINNED.get(place['id'], (0, 0)))
        print(f'{name}: moved {moved[1]:+.0f} m east, {-moved[0]:+.0f} m north, likeness {alike:.2f}', flush=True)
        if alike < MIN_LIKENESS: raise ValueError(f'{name} does not look like the satellite photo')
    return np.clip(without_haze(photo) if photo.max() > 255 else photo, 0, 255).astype(np.uint8)


def as_rebuilt(colours, satellite, spots, models, size):
    """The photo with the satellite's newer picture wherever the ground around `spots` has changed. All spots in metres from the photo's middle."""
    metres = size / PIXELS
    wide = np.stack([nd.gaussian_filter(nd.zoom(band, PIXELS / band.shape[0], order=1)[:PIXELS, :PIXELS], 4 / metres) for band in satellite])
    wide = reflectance(without(stored(wide) * 255, models, metres) / 255)
    return renewed(colours, wide, [((size / 2 - north) / metres, (east + size / 2) / metres, radius / metres) for east, north, radius in spots], metres)


def sharpest_of(place, square):
    """The sharpest picture that covers a whole square: its colours, how fine it is in metres, and who took it."""
    covers = lambda near: all(abs(square[axis] - near[axis]) + square['size'] / 2 <= near['size'] / 2 for axis in ('east', 'north'))
    near = next((near for near in place['ground']['near'] if near['photo'] and covers(near)), None)
    if near: return cut_from(near['photo']['file'], near, square), FINE_M, {key: near['photo'][key] for key in ('credit', 'date') if key in near['photo']}
    far = place['ground']['far']
    return satellite_of(place['id'], far, square), SATELLITE_M, {'credit': far['photo']['credit']}


def calibration_of(place, square, photo):
    """Turns the photo of a near square, or a sharper one from the same flight, into reflectances: a function of the photo and its square."""
    satellite = satellite_of(place['id'], place['ground']['far'], square)
    norths, easts = SEAMS.get(place['id'], ((0,), (np.inf,)))
    def is_east(part, pixels):
        line = ((np.arange(pixels) + 0.5) / pixels - 0.5) * part['size']
        return part['east'] + line > np.interp(part['north'] - line, norths, easts)[:, None]
    side = is_east(square, photo.shape[1])
    if side.any() and not side.all(): return SeamedCalibration(photo, satellite, square, is_east)
    curves = Calibration(photo, satellite)
    return lambda other, _: curves(other)


def painted_square(downloads, place, square, pixels):
    """Colours, kinds of ground, credit and whether only the satellite saw it, for a square without a photo sharp enough to stand in: a coarser picture's colours on what is mapped there."""
    metres, centre = square['size'] / pixels, (square['east'], square['north'])
    lat, lon = centre_of(place, centre)
    sites = json.load(open(f"{ROOT}/public/data/sites/{place['id']}.json"))['sites']
    felled = max((mapped.FELLED_M.get(site['id'], 0) for site in sites if tuple(site['at']) == centre), default=0)
    known = mapped.features(downloads, place)
    picture, fineness, credit = sharpest_of(place, square)
    side = picture.shape[1]
    domes = [((centre[1] - north) / square['size'] * side + side / 2, (east - centre[0]) / square['size'] * side + side / 2, radius) for east, north, radius in mapped.domes_of(known)]
    models = modelled_in(sites, centre, square['size'], side) + [dome for dome in domes if 0 <= min(dome[:2]) and max(dome[:2]) < side]
    if fineness == SATELLITE_M: picture = filled(picture, models, square['size'] / side)  # near.py has already taken them out of the finer ones
    on_map = [((column / side - 0.5) * square['size'] + centre[0], (0.5 - row / side) * square['size'] + centre[1], radius) for row, column, radius in models]
    trees = mapped.canopy(downloads, lat, lon, square['size'] / 2, pixels, felled)
    colours, paved, bare, water = mapped.painted(known, square, pixels, picture, fineness, trees, on_map)
    small = lambda share: np.asarray(Image.fromarray(share.astype('f4')).resize((KIND_PIXELS,) * 2, Image.BOX))
    kinds = kinds_from_satellite(colours, *abroad.infrared(lat, lon, square['size'] / 2, KIND_PIXELS))
    paved, bare, water = small(paved), small(bare), small(water)
    kinds = kinds * (1 - paved - bare * (1 - paved)) + np.stack([np.zeros_like(paved), bare * (1 - paved), paved])
    is_from_far = fineness == SATELLITE_M
    if is_from_far: colours = melted(colours, picture, square['size'])
    return colours, kinds * (1 - water), credit, is_from_far


def melted(colours, picture, size):
    """The painted colours, with those of the wide photo along the rim, as the graphics card draws them between its pixels."""
    pixels = colours.shape[1]
    beyond = np.stack([np.asarray(Image.fromarray(band.astype('f4')).resize((pixels, pixels), Image.BILINEAR)) for band in picture])
    from_middle = np.abs(np.arange(pixels) + 0.5 - pixels / 2) * size / pixels
    share = np.clip((np.maximum(from_middle, from_middle[:, None]) - size / 2 + MELTS_M) / MELTS_M, 0, 1)
    return colours + (beyond - colours) * share * share * (3 - 2 * share)


def ground_kinds(photo, colours, place, square):
    red, infrared = abroad.infrared(*centre_of(place, (square['east'], square['north'])), square['size'] / 2, KIND_PIXELS)
    if len(photo) == 4: return kinds_of(photo, slope_of(place, square), infrared)
    return kinds_from_satellite(colours, red, infrared)


def slope_of(place, square):
    metres = square['size'] / KIND_PIXELS
    line = (np.arange(KIND_PIXELS) + 0.5) * metres - square['size'] / 2
    heights = WideGround(place).at(*np.meshgrid(square['east'] + line, square['north'] - line))
    return np.hypot(*np.gradient(heights, metres))


def bake(downloads, place):
    path = f"{ROOT}/scripts/sites/ground/{place['id']}.json"
    notes = json.load(open(path))
    place = {**place, 'ground': notes}
    for k, square in enumerate(notes['near']):
        photo = photograph(downloads, place, k, square)
        if photo is None: continue
        calibration = calibration_of(place, square, photo)
        sites = json.load(open(f"{ROOT}/public/data/sites/{place['id']}.json"))['sites']
        models = modelled_in(sites, (square['east'], square['north']), square['size'], PIXELS)
        photo = without(photo, models, square['size'] / PIXELS, is_plain=place['id'] in PLAIN)
        colours = calibration(photo, square)
        if place['id'] in abroad.PATCHED: colours = evened(colours, satellite_of(place['id'], notes['far'], square), square['size'] / PIXELS)
        if place['id'] in abroad.CBERS_SCENES: colours = tinted(colours, satellite_of(place['id'], notes['far'], square))
        for outline in SHADOWS.get(place['id'], ()):
            corners = [((east - square['east']) / square['size'] + 0.5, 0.5 - (north - square['north']) / square['size']) for east, north in outline]
            colours = lit(colours, np.array(corners) * PIXELS, 2 * PIXELS / square['size'])
        if place['id'] in REBUILT:
            spots = [(east - square['east'], north - square['north'], radius) for east, north, radius in REBUILT[place['id']]]
            colours = as_rebuilt(colours, satellite_of(place['id'], notes['far'], square), spots, models, square['size'])
        about = json.load(open(f"{downloads}/photo/{place['id']}@near{k}.meta.json"))
        file = f"{place['id']}-near-{k}"
        kinds = ground_kinds(photo, colours, place, square)
        image = to_image(stored(without_sky_tint(colours, kinds, square['size'] / PIXELS)))
        is_coarse = about.get('sharpness', 0) > COARSE_M
        if is_coarse: image = image.resize((PIXELS // 2,) * 2, Image.LANCZOS)
        image.save(f'{ROOT}/public/textures/sites/{file}.webp', quality=90 if is_coarse else 74, method=6)
        to_image(kinds).save(f'{ROOT}/public/textures/sites/{file}-kinds.webp', quality=60, method=6)
        dates = [p['date'] for p in about['photos'] if p['date']]
        square['photo'] = {'file': f'{file}.webp', 'kinds': f'{file}-kinds.webp', 'credit': about.get('credit', 'USDA NAIP'), **({'date': max(dates)} if dates else {})}
        print(f"{file}: {square['size']:.0f} m, {dates}, {os.path.getsize(f'{ROOT}/public/textures/sites/{file}.webp') // 1024} kB", flush=True)
    json.dump(notes, open(path, 'w'), indent=1)


if __name__ == '__main__':
    downloads, wanted = sys.argv[1], sys.argv[2:]
    places = [p for p in json.load(open(f'{ROOT}/lib/sites/places.json')) if (p['country'].startswith(IS_US) or p['id'] in abroad.SOURCES) and (not wanted or p['id'] in wanted)]
    with ThreadPoolExecutor(3) as pool:
        for place, job in [(p, pool.submit(bake, downloads, p)) for p in places]:
            try: job.result()
            except Exception as error: print(place['id'], 'FAILED', repr(error)[:200])
