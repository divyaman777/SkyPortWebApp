"""Bakes the close surroundings of a site, 512 m square, from an aerial photo and a laser scan. Outside
the USA there is only the photo, and only where a sharp one is free to use (abroad.py).

Output:
  public/textures/sites/close/<site>.webp         the photo as surface colour, 2048 px
  public/textures/sites/close/<site>-kinds.webp   what the ground is made of: grass, soil, paving; none of them = water
  public/textures/sites/close/<site>-shade.webp   how much of the sky each spot of the ground sees, 512 px
  public/data/sites/close/<site>.json             buildings, tanks, trees and where all of it comes from
  public/data/sites/close/<site>.heights          gzip of Int16 centimetres above `base`, each the difference
                                                  to the one before; 513 rows from north to south, 1 m apart

Usage: bake.py <download-dir> [site id ...]
"""
import gzip, json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from skimage.registration import phase_cross_correlation

import abroad, mapped, measure, naip, pits, scans
from colour import stored, without_sky_tint
from retouch import PLAIN, modelled_in, without

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
SIZE, NODES, PIXELS, KIND_PIXELS = 512, 513, 2048, 512
EARTH_RADIUS_M = 6_371_000
MAX_SHIFT_M = 8
BLEND_M = 26
SMOOTH_M = 7
DRY_M = 15, 35  # from hardware
LEVEL_REACH_M, LEVEL_MARGIN_M, BANK_M, HILL_M = 90, 8, 35, 120
CONIFEROUS = ('Boreal Forests/Taiga', 'Temperate Conifer Forests')


def smoothstep(low, high, x):
    t = np.clip((x - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def edges(a):
    a = nd.gaussian_filter(a, 1.5)
    return np.hypot(nd.sobel(a, 0), nd.sobel(a, 1))


def shift_between(top, photo):
    """How far the photo lies from the scan, in metres east and north, from the edges both show."""
    light = nd.zoom(photo[:3].mean(0), top.shape[0] / photo.shape[1], order=1)
    a, b = np.clip(edges(top), 0, 6), np.clip(edges(light), 0, 120)
    moved, _, _ = phase_cross_correlation(a - a.mean(), b - b.mean(), upsample_factor=4, normalization=None)
    south, east = moved * measure.CELL  # what moves the photo onto the scan
    return float(east), float(-south)


# ─── Colours and materials ───────────────────────────────────

def kinds_of(photo, slope, infrared_all_year):
    """Shares of grass, soil and paving. Infrared tells plants and water apart from everything else. Water is level
    ground that Sentinel-2 finds dark all year (`infrared_all_year`, reflectance); the shadow of a hill is not."""
    small = np.stack([nd.zoom(nd.uniform_filter(band.astype(float), 3), KIND_PIXELS / photo.shape[1], order=1) for band in photo])
    red, green, blue, infrared = small
    plants = smoothstep(0.02, 0.16, (infrared - red) / np.maximum(1, infrared + red))
    wet = smoothstep(0.02, 0.2, (green - infrared) / np.maximum(1, green + infrared)) * smoothstep(110, 60, infrared) * (slope < 0.15) * smoothstep(0.17, 0.11, infrared_all_year)
    wet = nd.binary_opening(wet > 0.5, iterations=2) * wet
    colourful = (small[:3].max(0) - small[:3].min(0)) / np.maximum(1, small[:3].max(0))
    earth = smoothstep(0.10, 0.24, colourful) * (red > blue)
    return np.stack([plants * (1 - wet), (1 - plants) * earth * (1 - wet), (1 - plants) * (1 - earth) * (1 - wet)])


def kinds_from_satellite(colours, red, infrared):
    """The same, for photos without infrared: Sentinel-2 tells where plants grow, the photo's own colours show the details.
    `colours`: reflectances of the photo; `red`, `infrared`: those of the satellite, KIND_PIXELS wide."""
    small = np.stack([nd.zoom(nd.uniform_filter(band, 3), KIND_PIXELS / colours.shape[1], order=1) for band in colours])
    usual_red = nd.gaussian_filter(small[0], 4)
    index = (infrared - red) / np.maximum(0.01, infrared + red)
    greener = (2 * small[1] - small[0] - small[2]) / np.maximum(0.01, small.sum(0))
    darker = (usual_red - small[0]) / np.maximum(0.01, usual_red)  # leaves swallow red light
    plants = smoothstep(0.22, 0.5, index + 1.2 * greener + 0.12 * np.clip(darker, -1, 1))
    # Water is dark in infrared. So is lava, but that is no bluer than red, and nothing grows around it
    is_green_around = nd.gaussian_filter(index, 60) > 0.35
    is_blue = nd.uniform_filter(small[2], 9) > 1.05 * nd.uniform_filter(small[0], 9)
    wet = smoothstep(0.11, 0.06, infrared) * smoothstep(0.5, 0.35, index) * (is_green_around | is_blue)
    wet = nd.binary_opening(wet > 0.5, iterations=2) * wet
    colourful = (small.max(0) - small.min(0)) / np.maximum(0.01, small.max(0))
    earth = smoothstep(0.18, 0.42, colourful) * (small[0] > small[2])
    return np.stack([plants * (1 - wet), (1 - plants) * earth * (1 - wet), (1 - plants) * (1 - earth) * (1 - wet)])


to_image = lambda bands: Image.fromarray(np.round(np.clip(bands, 0, 1) * 255).astype('u1').transpose(1, 2, 0))


def centre_of(place, at):
    """Latitude and longitude of metres east and north, on the same sphere that places.mjs lays them out on."""
    east, north = at
    return place['lat'] + math.degrees(north / EARTH_RADIUS_M), place['lon'] + math.degrees(east / (EARTH_RADIUS_M * math.cos(math.radians(place['lat']))))


def with_roofs(colours, untouched, things):
    """Taking a dome out of the photo takes roofs along that touch it. Those of buildings that stay come back."""
    mask = Image.new('L', (PIXELS, PIXELS))
    for outline in (thing['outline'] for thing in things if 'outline' in thing):
        ImageDraw.Draw(mask).polygon([((east / SIZE + 0.5) * PIXELS, (0.5 - north / SIZE) * PIXELS) for east, north in outline], fill=1)
    return np.where(np.asarray(mask) > 0, untouched, colours)


def surface_colour(downloads, place, site, photo):
    """In the same colours as the near square around it (near.py)."""
    from near import calibration_of, photograph
    east, north = site['at']
    for k, square in enumerate(place['ground']['near']):
        if abs(east - square['east']) < square['size'] / 2 and abs(north - square['north']) < square['size'] / 2:
            return calibration_of(place, square, photograph(downloads, place, k, square))(photo, {'east': east, 'north': north, 'size': SIZE})
    raise ValueError(f"{site['id']} lies in no near square")


# ─── The wide ground it lies in ──────────────────────────────

class WideGround:
    """Heights that scripts/build-site-ground.mjs wrote for the whole place, above its base."""

    def __init__(self, place):
        self.near = place['ground']['near']; self.far = place['ground']['far']
        steps = np.frombuffer(gzip.open(f"{ROOT}/public/data/sites/{place['id']}.heights").read(), '<i2')
        self.grids = np.cumsum(steps).reshape(-1, 129, 129) / 10

    def at(self, east, north):
        out = self._read(self.far, self.grids[0], east, north)
        for square, grid in zip(self.near, self.grids[1:]):
            inside = (abs(east - square['east']) <= square['size'] / 2) & (abs(north - square['north']) <= square['size'] / 2)
            out = np.where(inside, self._read(square, grid, east, north), out)
        return out

    @staticmethod
    def _read(square, grid, east, north):
        cell = square['size'] / 128
        return nd.map_coordinates(grid, [(square['north'] + square['size'] / 2 - north) / cell, (east - square['east'] + square['size'] / 2) / cell], order=1, mode='nearest')


def steady(ground):
    """Takes the scanner's few centimetres of noise out of flat ground and leaves walls and edges."""
    for _ in range(3):
        soft = nd.gaussian_filter(ground, 1.1)
        ground = ground + (soft - ground) * np.exp(-((soft - ground) / 0.12) ** 2)
    return ground


LANDMARK_RADIUS_M = {'green-bank': 80, 'lovell': 45, 'fast': 260, 'chime': 60, 'ratan-600': 300}
STRUCTURE_RADIUS_M = {'mobile-launcher': 34, 'lightning-tower': 17, 'catch-tower': 13}
ROCKET_RADIUS_M = 16
EDGE_SHARE = 0.72  # as in components/sites/models/trees.ts
SLANT = 1.66  # how much longer the mean way of skylight through a layer is than the way straight down
SHADE_REACH_M = 5
OFF_AXIS_M = {'ata': 8}  # its dish hangs in front of the mount
ANNEXE_REACH_M = {'lbt': 42, 'baade': 33, 'hct': 13, 'growth-india': 7}  # buildings that the model has beside the dome


OPEN_WORK = ('lightning-tower', 'launch-tower', 'catch-tower', 'water-tower')
LANDMARK_DISH_M = {'green-bank': 50, 'lovell': 38.1}  # radius
CLEARANCE = 1.1  # a dish that can point at the horizon hangs at least its own radius above the ground
DIRECTIONS, DISTANCES_M = 16, (1.5, 2.5, 4, 6, 9, 13, 19, 28, 40, 60)


def dish_radius(spec):
    if spec['type'] == 'dish': return spec['diameter'] / 2
    return LANDMARK_DISH_M.get(spec.get('name'))


def behind_disc(away, radius, height):
    """Share of an even sky that a level disc hides from level ground, `away` from the spot below its middle."""
    near, far = away ** 2 + height ** 2 - radius ** 2, away ** 2 + height ** 2 + radius ** 2
    return (1 - near / np.sqrt(far ** 2 - 4 * away ** 2 * radius ** 2)) / 2


def open_sky(ground, top, site):
    """Share of the sky's light that reaches each spot of the ground past walls, trees, banks and dishes."""
    side, cell = ground.shape[0], SIZE / ground.shape[0]
    rows, columns = np.mgrid[:side, :side]
    top, past_dishes = top.copy(), np.ones(ground.shape)
    for model in site['models']:
        spec, dish = model['spec'], dish_radius(model['spec'])
        if not dish and spec.get('kind') not in OPEN_WORK: continue
        for east, north in model['positions']:
            row, column = (SIZE / 2 - north + site['at'][1]) / cell, (east - site['at'][0] + SIZE / 2) / cell
            away = np.hypot(rows - row, columns - column) * cell
            here = away < modelled_radius(spec)
            top[here] = ground[here]
            if dish: past_dishes *= 1 - behind_disc(away, dish, dish * CLEARANCE)
    lost = np.zeros(ground.shape)
    for k in range(DIRECTIONS):
        angle = 2 * np.pi * k / DIRECTIONS
        steepest = np.zeros(ground.shape)
        for distance in DISTANCES_M:
            down, across = (int(round(distance / cell * f(angle))) for f in (np.sin, np.cos))
            there = top[np.clip(rows + down, 0, side - 1), np.clip(columns + across, 0, side - 1)]
            steepest = np.maximum(steepest, (there - ground) / distance)
        lost += steepest ** 2 / (1 + steepest ** 2)
    return nd.gaussian_filter((1 - lost / DIRECTIONS) * past_dishes, 0.7)


def under_leaves(trees, side):
    """Share of the sky's light that comes through the trees that are drawn, by Beer's law: the more crowns overhead, the less."""
    if not trees: return np.ones((side, side))
    cell = SIZE / side
    east, north, _, radius = np.array(trees, float).T
    # trees.ts lets the wood thin out towards the edge
    stands = np.clip((1 - np.maximum(abs(east), abs(north)) / (SIZE / 2)) / (1 - EDGE_SHARE), 0, 1)
    crowns, _, _ = np.histogram2d(SIZE / 2 - north, east + SIZE / 2, bins=side, range=[(0, SIZE)] * 2, weights=np.pi * radius ** 2 * stands)
    return np.exp(-SLANT * nd.gaussian_filter(crowns / cell ** 2, SHADE_REACH_M / cell))


def structure_radius(spec):
    if spec['kind'] in STRUCTURE_RADIUS_M: return STRUCTURE_RADIUS_M[spec['kind']]
    if spec['kind'] == 'launch-mount':
        shape = spec['shape']
        return shape.get('radius') or max(shape['width'], shape['depth']) * 0.6
    return max(spec.get('side', 0) * 0.85, spec.get('width', 0) * 0.6, spec.get('depth', 0) * 0.6, spec.get('height', 0) * 0.16)


def modelled_radius(spec):
    if spec['type'] == 'dish': return OFF_AXIS_M.get(spec.get('design'), spec['diameter'] * 0.62)
    if spec['type'] == 'enclosure': return ANNEXE_REACH_M.get(spec.get('design'), spec['diameter'] * 0.6)
    if spec['type'] == 'landmark': return LANDMARK_RADIUS_M[spec['name']]
    return structure_radius(spec)


def modelled_spots(site):
    """Where a model of the real thing stands, which the scan saw too: east, north and radius."""
    spots = [(0, 0, ROCKET_RADIUS_M)] if site['kind'] == 'launch-pad' else []
    for model in site['models']:
        radius = modelled_radius(model['spec'])
        spots += [(east - site['at'][0], north - site['at'][1], radius) for east, north in model['positions']]
    return spots


# Seen by the scan but not in the newer photo, checked by eye: east and north
GONE = {
    # The platform above the dish and the towers that held it, scanned two years before they fell
    'arecibo': [(-2, 3), (-189, -93), (179, -111)],
    'starbase-pad-1': [(28, 91)],
    'ccsfs-slc-37': [(49, -52)],
    'ccsfs-slc-41': [(-162, 234)],
    'vsfb-slc-6': [(-161, 54), (-169, 47), (-176, 39)],  # openings of the old flame ducts, not boxes
}
GONE_RADIUS_M = 9
LEANS_M = 14  # how far something tall can lie from its foot in the photo


def without_modelled(found, spots):
    """Drops what the scan saw of the modelled things, and `trees` that are really their edges behind green ground."""
    def distance(east, north): return min((np.hypot(east - x, north - y) - radius for x, y, radius in spots), default=np.inf)
    def middle(thing): return thing['round'][:2] if 'round' in thing else np.mean(thing.get('outline') or thing['lying'], axis=0)
    found['things'] = [thing for thing in found['things'] if distance(*middle(thing)) > 0]
    usual = np.percentile([tree[2] for tree in found['trees']], 75) if found['trees'] else 0
    def is_tree(east, north, height, radius):
        away = distance(east, north)
        return away > 0 and height < (1.5 if away < LEANS_M else 2.6) * usual + 1 and height < 14 * radius
    found['trees'] = [tree for tree in found['trees'] if is_tree(*tree)]


def bake(downloads, site, place):
    """A site that a laser has scanned."""
    name = site['id']
    scan, picture = f'{downloads}/lidar/{name}.npz', f'{downloads}/photo/{name}.npy'
    if not os.path.exists(scan): scans.fetch(site, scan)
    if not os.path.exists(picture): naip.cut(name, site['lat'], site['lon'], SIZE / 2, PIXELS, f'{downloads}/photo')
    if not os.path.exists(picture): return print(f'{name}: no aerial photo')
    photo = np.load(picture)
    about = json.load(open(f'{downloads}/photo/{name}.meta.json'))
    found = measure.measure(scan, photo)
    east, north = shift_between(found['top'], photo)
    if np.hypot(east, north) > MAX_SHIFT_M: east = north = 0.0
    if np.hypot(east, north) > 0.4:
        photo = nd.shift(photo, (0, -north * PIXELS / SIZE, east * PIXELS / SIZE), order=1, mode='nearest')
        found = measure.measure(scan, photo)

    shade = open_sky(found['ground'], found['top'], site)
    without_modelled(found, modelled_spots(site) + [(*spot, GONE_RADIUS_M) for spot in GONE.get(name, ())])

    slope = np.hypot(*np.gradient(on_nodes(found['ground'])))
    ground, offset = settle(found, site, place)

    raw, photo = photo, without(photo, modelled_in(place['sites'], site['at'], SIZE, PIXELS), SIZE / PIXELS, is_plain=place['id'] in PLAIN)
    lat, lon = centre_of(place, site['at'])
    colours = with_roofs(surface_colour(downloads, place, site, photo), surface_colour(downloads, place, site, raw), found['things'])
    kinds = kinds_of(photo, nd.zoom(slope, KIND_PIXELS / NODES, order=1), abroad.infrared(lat, lon, SIZE / 2, KIND_PIXELS)[1])
    kilobytes = save(name, place, ground, without_sky_tint(colours, kinds, SIZE / PIXELS), kinds, shade, {
        'at': site['at'], 'size': SIZE, 'photo': {'credit': 'USDA NAIP', 'date': max(p['date'] for p in about['photos'])},
        'scan': scans.SCANS[name], 'things': found['things'], 'trees': found['trees'],
    })
    print(f"{name}: photo moved {east:+.1f} {north:+.1f} m, scan {offset:+.1f} m from the wide ground, {len(found['things'])} things ({found['dropped']} not in the photo), {len(found['trees'])} trees, kB {kilobytes}", flush=True)


def from_the_map(downloads, site, place):
    """Buildings, tanks and trees where no laser has been: `found` like measure.py's, and the heights without and with the buildings."""
    square = {'east': site['at'][0], 'north': site['at'][1], 'size': SIZE}
    lat, lon = centre_of(place, site['at'])
    ground = levelled(rounded(*wide_ground_at(site, place)), site)
    known = mapped.features(downloads, place)
    wide = WideGround(place)
    def height_at(east, north):
        x, y = east - site['at'][0], north - site['at'][1]
        near = nd.map_coordinates(ground, [SIZE / 2 - y, x + SIZE / 2], order=1, mode='nearest') - place['ground']['base']
        return np.where(np.maximum(abs(x), abs(y)) < SIZE / 2, near, wide.at(east, north))
    things = mapped.things_of(known, square, height_at)
    heights = mapped.canopy(downloads, lat, lon, SIZE / 2, NODES, mapped.FELLED_M.get(site['id'], 0))
    built = mapped.Canvas(square, NODES).cover([(points, None) for tags, points, is_closed in known if is_closed and mapped.is_building(tags)]) > 0.2
    heights = np.where(nd.binary_dilation(built, iterations=2), 0, heights)
    found = {'things': things, 'trees': mapped.trees_of(heights, SIZE, ~built, 0.16 if has_conifers(place) else 0.22)}
    without_modelled(found, modelled_spots(site))
    ground, down = pits.cut(site['id'], ground, SIZE)
    top = ground.copy()
    for thing in things:
        points = np.array(thing['outline']) if 'outline' in thing else np.array([[thing['round'][0] + thing['round'][2] * math.cos(a), thing['round'][1] + thing['round'][2] * math.sin(a)] for a in np.linspace(0, 2 * np.pi, 24)])
        inside = mapped.Canvas(square, NODES).cover([(points + site['at'], None)]) > 0.5
        top[inside] = np.maximum(top[inside], thing['top'] + place['ground']['base'])
    return found, ground, top, mapped.lines_of(known, square), down


def rounded(ground, to_rim):
    """Straight lines between heights 11 m apart leave creases that a low Sun would show."""
    return ground + (nd.gaussian_filter(ground, SMOOTH_M) - ground) * smoothstep(0, BLEND_M, to_rim)


def without_hills(ground, site):
    rows, columns = np.mgrid[:NODES, :NODES]
    coarse = ground[::4, ::4]
    disc = np.hypot(*np.mgrid[-HILL_M // 8:HILL_M // 8 + 1, -HILL_M // 8:HILL_M // 8 + 1]) <= HILL_M / 8
    opened = nd.zoom(nd.gaussian_filter(nd.grey_opening(coarse, footprint=disc, mode='nearest'), 3), NODES / coarse.shape[0], order=1)
    away = np.hypot(columns - SIZE / 2, SIZE / 2 - rows)
    return opened + (ground - opened) * smoothstep(SIZE * 0.3, SIZE * 0.46, away)


def levelled(ground, site):
    """Heights from space tell places apart that lie 30 m from each other. They miss the level ground that was made for whatever
    stands there, and take high towers for hills: around launch pads, whatever is narrower than HILL_M goes."""
    rows, columns = np.mgrid[:NODES, :NODES]
    spots = [spot for spot in modelled_spots(site) if np.hypot(*spot[:2]) < LEVEL_REACH_M]
    if not spots: return ground
    if site['kind'] == 'launch-pad': ground = without_hills(ground, site)
    away = np.min([np.hypot(columns - SIZE / 2 - east, SIZE / 2 - rows - north) - radius for east, north, radius in spots], axis=0)
    level = np.median(ground[away < LEVEL_MARGIN_M])
    return level + (ground - level) * smoothstep(LEVEL_MARGIN_M, LEVEL_MARGIN_M + BANK_M, away)


def bake_from_map(downloads, site, place):
    """A site that only the satellite and OpenStreetMap show."""
    from near import painted_square
    found, ground, top, lines, down = from_the_map(downloads, site, place)
    square = {'east': site['at'][0], 'north': site['at'][1], 'size': SIZE}
    colours, kinds, credit, is_from_far = painted_square(downloads, place, square, PIXELS)
    colours = pits.painted(colours, down)
    kilobytes = save(site['id'], place, ground, colours, kinds, open_sky(ground, top, site) * under_leaves(found['trees'], NODES), {
        'at': site['at'], 'size': SIZE, 'photo': credit, 'mapped': 'everything', **({'melts': True} if is_from_far else {}), 'things': found['things'], 'trees': found['trees'], **lines,
    })
    print(f"{site['id']}: from the map, {len(found['things'])} things, {len(found['trees'])} trees, kB {kilobytes}", flush=True)


def bake_from_photo(downloads, site, place):
    """A site outside the USA. Few have a scan; without one the heights are those of the wide ground."""
    name = site['id']
    lat, lon = centre_of(place, site['at'])
    if not os.path.exists(f'{downloads}/photo/{name}.npy'): abroad.cut(name, place['id'], lat, lon, SIZE / 2, PIXELS, f'{downloads}/photo')
    about = json.load(open(f'{downloads}/photo/{name}.meta.json'))
    raw = np.load(f'{downloads}/photo/{name}.npy')
    photo = without(raw, modelled_in(place['sites'], site['at'], SIZE, PIXELS), SIZE / PIXELS, is_plain=place['id'] in PLAIN)
    colours = surface_colour(downloads, place, site, photo)
    kinds = kinds_from_satellite(colours, *abroad.infrared(lat, lon, SIZE / 2, KIND_PIXELS))
    found, scan = {'things': [], 'trees': []}, {}
    if place['id'] in abroad.SCANS:
        *heights, scan['scan'] = abroad.surface(place['id'], lat, lon, SIZE / 2, measure.N)
        found = measure.measure_maps(*heights, photo, nd.zoom(kinds[0], measure.N / KIND_PIXELS, order=1))
        shade = open_sky(found['ground'], found['top'], site)
        without_modelled(found, modelled_spots(site))
        ground, _ = settle(found, site, place)
    else:
        found, ground, top, lines, _ = from_the_map(downloads, site, place)
        shade = open_sky(ground, top, site) * under_leaves(found['trees'], NODES)
        scan |= {'mapped': 'things', **lines}
    colours = without_sky_tint(with_roofs(colours, surface_colour(downloads, place, site, raw), found['things']), kinds, SIZE / PIXELS)
    date = about['photos'][0]['date']
    kilobytes = save(name, place, ground, colours, kinds, shade, {
        'at': site['at'], 'size': SIZE, 'photo': {'credit': about['credit'], **({'date': date} if date else {})}, **scan, 'things': found['things'], 'trees': found['trees'],
    })
    print(f"{name}: {len(found['things'])} things, {len(found['trees'])} trees, kB {kilobytes}", flush=True)


def on_nodes(ground):
    line = np.arange(NODES) * (ground.shape[0] / SIZE) - 0.5
    return steady(nd.map_coordinates(ground, np.meshgrid(line, line, indexing='ij'), order=1, mode='nearest'))


def settle(found, site, place):
    """Heights on the nodes, easing into the wide ground towards the rim, and how much higher the scan lay.
    What was found on the ground comes down with it."""
    ground = on_nodes(found['ground'])
    around, rim = wide_ground_at(site, place)
    offset = float(np.median((ground - around)[rim < BLEND_M]))
    for thing in found['things']:
        for key in ('top', 'peak', 'low', 'ground'): thing[key] = round(thing[key] - offset - place['ground']['base'], 2)
    return around + (ground - offset - around) * smoothstep(0, BLEND_M, rim), offset


def wide_ground_at(site, place):
    """Heights above the sea on every node, and how many metres each is from the rim."""
    ee, nn = np.meshgrid(site['at'][0] - SIZE / 2 + np.arange(NODES), site['at'][1] + SIZE / 2 - np.arange(NODES))
    return WideGround(place).at(ee, nn) + place['ground']['base'], np.minimum.reduce([ee - ee.min(), ee.max() - ee, nn - nn.min(), nn.max() - nn])


def has_conifers(place):
    """Whether the region's natural forest is coniferous: RESOLVE Ecoregions 2017, asked once for every place."""
    with open(os.path.join(os.path.dirname(__file__), 'ecoregions.json')) as file: region = json.load(file).get(place['id'])
    return bool(region) and region['biome'] in CONIFEROUS


def dry_around(kinds, spots):
    """The shade of a tower is as dark as water, even in infrared. Nothing is water where hardware stands."""
    if not spots: return kinds
    line = (np.arange(KIND_PIXELS) + 0.5) * SIZE / KIND_PIXELS - SIZE / 2
    east, north = np.meshgrid(line, -line)
    away = np.min([np.hypot(east - e, north - n) - radius for e, n, radius in spots], axis=0)
    paving = np.clip(1 - kinds.sum(0), 0, 1) * smoothstep(DRY_M[1], DRY_M[0], away)
    return kinds + np.stack([np.zeros_like(paving), np.zeros_like(paving), paving])


def save(name, place, ground, colours, kinds, shade, notes):
    kinds = dry_around(kinds, modelled_spots(next(site for site in place['sites'] if site['id'] == name)))
    if has_conifers(place): notes['conifers'] = True
    centimetres = np.round((ground - place['ground']['base']) * 50).astype(int) * 2
    steps = np.diff(centimetres.ravel(), prepend=0)
    data, textures = f'{ROOT}/public/data/sites/close', f'{ROOT}/public/textures/sites/close'
    os.makedirs(data, exist_ok=True); os.makedirs(textures, exist_ok=True)
    with open(f'{data}/{name}.heights', 'wb') as file: file.write(gzip.compress(steps.astype('<i2').tobytes(), 9, mtime=0))
    # The satellite's soft colours have no grain that would hide the blocks of a compressed picture
    to_image(stored(colours)).save(f'{textures}/{name}.webp', quality=92 if notes.get('mapped') == 'everything' else 78, method=6)
    to_image(kinds).save(f'{textures}/{name}-kinds.webp', quality=70, method=6)
    grey = Image.fromarray((np.clip(shade, 0, 1) * 255).astype(np.uint8)).resize((KIND_PIXELS, KIND_PIXELS), Image.LANCZOS)
    grey.save(f'{textures}/{name}-shade.webp', quality=70, method=6)
    with open(f'{data}/{name}.json', 'w') as file: json.dump(notes, file, separators=(',', ':'))
    return [os.path.getsize(f) // 1024 for f in (f'{data}/{name}.heights', f'{data}/{name}.json', f'{textures}/{name}.webp', f'{textures}/{name}-kinds.webp')]


if __name__ == '__main__':
    downloads, wanted = sys.argv[1], sys.argv[2:]
    places = json.load(open(f'{ROOT}/lib/sites/places.json'))
    for entry in places:
        can = lambda site: site['id'] in scans.SCANS or abroad.is_sharp(entry['id']) or os.path.exists(f"{downloads}/osm/{site['id']}.json")
        ids = [s['id'] for s in entry['sites'] if can(s) and (not wanted or s['id'] in wanted)]
        if not ids: continue
        place = json.load(open(f"{ROOT}/public/data/sites/{entry['id']}.json"))
        for site in place['sites']:
            if site['id'] not in ids: continue
            how = bake if site['id'] in scans.SCANS else bake_from_photo if abroad.is_sharp(place['id']) else bake_from_map
            how(downloads, site, place)
