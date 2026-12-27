"""The surroundings of a site as OpenStreetMap has them, for places that nobody has scanned: buildings, tanks,
roads, rails and concrete. Trees stand where the tree height map of Meta and the World Resources Institute
(1 m, CC BY 4.0) has them. Colours are Sentinel-2's: every surface gets its usual reflectance first and is then
corrected until the picture, seen as coarsely as the satellite sees it, sends back what the satellite measured. A few
places have a satellite photo that is 2 m fine: that one stays as it is, and the map only adds what stands up.

What the map does not tell is typical: heights of buildings without a height or a number of floors, and the
widths of roads.
"""
import json, math, os
import numpy as np
import rasterio
from PIL import Image, ImageDraw
from rasterio.enums import Resampling
from rasterio.transform import from_bounds
from rasterio.vrt import WarpedVRT
from scipy import ndimage as nd
from skimage.feature import peak_local_max
import abroad

EARTH_RADIUS_M = 6_371_000
ENOUGH_MAPPED = 5  # buildings that people drew around a site: then those that a computer found in photos are left out

# Reflectance of red, green and blue light, weathered
ASPHALT, CONCRETE, GRAVEL, ROOF, LEAVES = (0.115, 0.113, 0.108), (0.27, 0.26, 0.235), (0.19, 0.17, 0.145), (0.24, 0.24, 0.235), (0.034, 0.05, 0.026)
RAIL_BED_M = 4.6
ROAD_WIDTH_M = {'motorway': 11, 'trunk': 9, 'primary': 8, 'secondary': 7.5, 'tertiary': 7, 'unclassified': 6, 'residential': 5.5, 'service': 4.5, 'track': 3.2, 'footway': 1.8, 'path': 1.2, 'cycleway': 2, 'pedestrian': 5}
UNPAVED = ('unpaved', 'dirt', 'gravel', 'ground', 'sand', 'compacted', 'fine_gravel', 'earth', 'grass')
JOINTS_M = 6
SHOWS_ROADS_M = 4  # a picture finer than this needs nothing painted on it
TREE_M = 2.5  # height from which it is a tree and no bush
MOST_TREES = 4500
SHADOWS_BETWEEN_TREES = 0.5
FELLED_M = {'wenchang-301': 130}  # around pads that were built after the trees were measured


# ─── OpenStreetMap ───────────────────────────────────────────

def features(downloads, place):
    """Everything that map_data.py found around the sites of a place: tags, and lines in metres east and north of the place."""
    seen, out = set(), []
    pads = [spot for site in place['sites'] if site['kind'] == 'launch-pad' for spot in [site['at'], *(at for model in site['models'] for at in model['positions'])]]
    for site in place['sites']:
        file = f"{downloads}/osm/{site['id']}.json"
        if not os.path.exists(file): continue
        elements = json.load(open(file))['elements']
        by_hand = sum(is_building(e['tags']) and e['tags'].get('source') == 'OpenStreetMap' for e in elements)
        if by_hand >= ENOUGH_MAPPED: elements = [e for e in elements if 'ML' not in str(e['tags'].get('source')) and 'Google' not in str(e['tags'].get('source'))]
        for element in elements:
            if (element['type'], element['id']) in seen: continue
            seen.add((element['type'], element['id']))
            points = np.array([(math.radians(p['lon'] - place['lon']) * EARTH_RADIUS_M * math.cos(math.radians(place['lat'])), math.radians(p['lat'] - place['lat']) * EARTH_RADIUS_M) for p in element['geometry']])
            tags = element['tags']
            if 'railway' in tags and not (pads and place['country'].startswith(RAILWAY_COUNTRIES)): continue
            is_closed = len(points) > 3 and np.allclose(points[0], points[-1])
            # A `building` that a rocket or its tower stands on is the pad: launchers roll onto it at ground level
            if is_closed and is_building(tags) and any(contains(points, spot) for spot in pads): tags = {'aeroway': 'launchpad'}
            if len(points) > 1: out.append((tags, points, is_closed))
    return out


def contains(outline, point):
    (x, y), (later_x, later_y) = outline[:-1].T, outline[1:].T
    crosses = (y > point[1]) != (later_y > point[1])
    return bool(np.sum(crosses & (point[0] < x + (later_x - x) * (point[1] - y) / np.where(later_y == y, 1, later_y - y))) % 2)


def area_of(points):
    x, y = points[:, 0], points[:, 1]
    return abs(np.dot(x, np.roll(y, 1)) - np.dot(y, np.roll(x, 1))) / 2


def number(text):
    try: return float(str(text).split(';')[0].replace('m', '').strip())
    except ValueError: return None


def height_of(tags, area):
    """As people mapped it, or typical for a building of its size. Heights that a computer estimated are not used: it gave a 50 m dome 3 m."""
    if tags.get('height') and tags.get('height:source', tags.get('source')) == 'OpenStreetMap': return number(tags['height'])
    if number(tags.get('building:levels')): return number(tags['building:levels']) * 3.3
    return 2.8 if area < 40 else 3.8 if area < 200 else 5.5 if area < 700 else 8 if area < 2000 else 11


is_building = lambda tags: tags.get('building', 'no') != 'no' or 'building:part' in tags
is_tank = lambda tags: tags.get('man_made') in ('storage_tank', 'silo', 'gasometer')
is_dome = lambda tags: tags.get('tower:construction') == 'dome'  # a ball that protects an antenna
DOME_HEIGHT = 0.95  # share of its width, typical
SAME_SPOT_M = 3
SMALLEST_BUILDING_M2, LARGEST_BUILDING_M2 = 6, 15_000  # what is larger is a field of antennas or a whole telescope that the map calls a building
LOWEST_BUILDING_M, LONGEST_SHAPE = 1.5, 25
LARGEST_PAD_M2 = 25_000  # what is larger is the fence line of the whole complex


def is_paved_area(tags, points):
    is_pad = tags.get('aeroway') in ('launchpad', 'helipad', 'apron') and tags.get('landuse') != 'military'
    return (is_pad or tags.get('amenity') == 'parking' or 'area:highway' in tags) and area_of(points[:-1]) < LARGEST_PAD_M2


def sides_of(points):
    """Length and width along the longest edge."""
    edges = np.diff(points, axis=0, append=points[:1])
    along = edges[np.hypot(*edges.T).argmax()]
    along = along / max(1e-6, np.hypot(*along))
    return max(0.1, np.ptp(points @ along)), max(0.1, np.ptp(points @ np.array([-along[1], along[0]])))


def is_solid(tags, points):
    """Whether what the map calls a building is one, and stands there with walls."""
    area, (width, length) = area_of(points[:-1]), sorted(sides_of(points[:-1]))
    if tags.get('building') in ('roof', 'collapsed', 'ruins') or not SMALLEST_BUILDING_M2 < area < LARGEST_BUILDING_M2: return False
    return length < LONGEST_SHAPE * width and (is_tank(tags) or height_of(tags, area) > LOWEST_BUILDING_M)


def domes_of(found):
    """East, north and radius of every ball that protects an antenna."""
    return [(*points[:-1].mean(0), math.sqrt(area_of(points[:-1]) / math.pi)) for tags, points, is_closed in found if is_closed and is_dome(tags)]


def things_of(found, square, height_at):
    """Buildings and tanks in the form that measure.py gives them, metres from the middle of the square."""
    middle, out = np.array([square['east'], square['north']]), []
    domes = domes_of(found)
    for tags, points, is_closed in found:
        if not is_closed or not (is_building(tags) or is_tank(tags) or is_dome(tags)): continue
        # The map has most domes twice, as a building too
        if not is_dome(tags) and any(np.hypot(*(points[:-1].mean(0) - dome[:2])) < SAME_SPOT_M for dome in domes): continue
        outline = points[:-1] - middle
        # Domes stand out for kilometres, and nothing in the photos tells them from snow: they are drawn beyond the square too
        if not is_dome(tags) and (np.abs(outline.mean(0)).max() > square['size'] / 2 - 4 or np.abs(outline).max() > square['size'] / 2): continue
        if not is_solid(tags, points): continue
        area = area_of(outline)
        feet = height_at(points[:-1, 0], points[:-1, 1])
        ground = float(feet.min())
        radius = math.sqrt(area / math.pi)
        is_round = len(outline) >= 8 and np.ptp(np.hypot(*(outline - outline.mean(0)).T)) < 0.12 * radius
        tall = min(14, max(4, 1.1 * radius)) if is_tank(tags) and 'height' not in tags else height_of(tags, area)
        top = float(np.median(feet)) + tall
        if is_dome(tags): top, is_round = float(np.median(feet)) + DOME_HEIGHT * 2 * radius, True
        shape = {'round': [*np.round(outline.mean(0), 2).tolist(), round(radius, 2)]} if is_round else {'outline': np.round(outline, 2).tolist()}
        out.append({'top': round(top, 2), 'peak': round(top, 2), 'low': round(top, 2), 'ground': round(ground, 2), **shape, **({'isDome': True} if is_dome(tags) else {})})
    return out


RAILWAY_COUNTRIES = ('Russia', 'Kazakhstan')  # rockets come by railway there; elsewhere the mapped rails lie in concrete, and gantries, cranes and telescopes move on them
GAUGE_M = 1.52
FENCE_M = 2.4


def within(points, half):
    """The pieces of a line that lie inside a square around the origin."""
    pieces, now = [], []
    for start, end in zip(points[:-1], points[1:]):
        way, first, last = end - start, 0.0, 1.0
        for axis in (0, 1):
            if abs(way[axis]) < 1e-9:
                if abs(start[axis]) > half: last = -1.0
                continue
            enter, leave = sorted(((-half - start[axis]) / way[axis], (half - start[axis]) / way[axis]))
            first, last = max(first, enter), min(last, leave)
        if first < last:
            if not now or first > 0: now = [start + way * first]; pieces.append(now)
            now.append(start + way * last)
        if last < 1: now = []
    return [np.round(piece, 2).tolist() for piece in pieces]


def lines_of(found, square):
    """Railway tracks and fences, metres from the middle of the square."""
    middle, half = np.array([square['east'], square['north']]), square['size'] / 2 - 1
    rails = [piece for tags, points, _ in found if tags.get('railway') == 'rail' for piece in within(points - middle, half)]
    fences = [{'line': piece, 'height': number(tags.get('height')) or FENCE_M, **({'isWall': True} if tags['barrier'] == 'wall' else {})}
              for tags, points, _ in found if tags.get('barrier') in ('fence', 'wall') and 'overture' in tags and tags['overture'] in ('fence', 'wall') and 'landuse' not in tags for piece in within(points - middle, half)]
    return {**({'rails': {'gaugeM': GAUGE_M, 'lines': rails}} if rails else {}), **({'fences': fences} if fences else {})}


# ─── Trees ───────────────────────────────────────────────────

CANOPY = '/vsicurl/https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/chm/{key}.tif'
CANOPY_ZOOM = 9
ALIVE = 0.3  # vegetation index from which something high can be a tree and is no building or mast


def canopy(downloads, lat, lon, half, pixels, felled=0):
    """Heights of trees in metres, none within `felled` metres of the middle."""
    heights = measured_canopy(downloads, lat, lon, half, pixels)
    line = np.linspace(-half, half, pixels)
    return np.where(np.hypot(line[:, None], line) < felled, 0, heights)


def measured_canopy(downloads, lat, lon, half, pixels):
    """The map is cut into the tiles of a web map; a square may touch several."""
    saved = f'{downloads}/canopy/{lat:.5f},{lon:.5f},{half:.0f},{pixels}.npz'
    if os.path.exists(saved): return np.load(saved)['heights'].astype('f4') / 10
    count = 2 ** CANOPY_ZOOM
    def tile(la, lo): return int((lo + 180) / 360 * count), int((1 - math.asinh(math.tan(math.radians(la))) / math.pi) / 2 * count)
    down, across = half / 111_320, half / 111_320 / math.cos(math.radians(lat))
    out = np.zeros((pixels, pixels), 'f4')
    for x, y in {tile(lat + a * down, lon + b * across) for a in (-1, 1) for b in (-1, 1)}:
        key = ''.join(str((x >> k & 1) + 2 * (y >> k & 1)) for k in range(CANOPY_ZOOM - 1, -1, -1))
        try:
            with rasterio.open(CANOPY.format(key=key)) as source:
                with WarpedVRT(source, crs=f'+proj=aeqd +lat_0={lat} +lon_0={lon} +datum=WGS84 +units=m', transform=from_bounds(-half, -half, half, half, pixels, pixels),
                               width=pixels, height=pixels, resampling=Resampling.bilinear) as view: out = np.maximum(out, view.read(1).astype('f4'))
        except rasterio.errors.RasterioIOError: continue  # no tile: no land, or no trees
    red, infrared = abroad.infrared(lat, lon, half, pixels)
    is_alive = nd.gaussian_filter((infrared - red) / np.maximum(0.01, infrared + red), 6 * pixels / (2 * half)) > ALIVE
    out = np.where((out > 60) | ~is_alive, 0, out)
    os.makedirs(os.path.dirname(saved), exist_ok=True)
    np.savez_compressed(saved, heights=np.round(out * 10).astype('u2'))
    return out


def trees_of(heights, size, is_free, slimness):
    """East, north, height and radius of every tree: the tops of the height map. `slimness`: metres of radius per metre of height, typical of the kind of forest."""
    cell = size / heights.shape[0]
    soft = nd.gaussian_filter(heights, 0.8 / cell)
    tops = peak_local_max(soft, min_distance=max(1, round(1.8 / cell)), threshold_abs=TREE_M, exclude_border=4)
    tops = [(row, column) for row, column in tops if is_free[row, column]]
    out = []
    for row, column in tops:
        height = float(heights[max(0, row - 1):row + 2, max(0, column - 1):column + 2].max())
        out.append([round((column + 0.5) * cell - size / 2, 1), round(size / 2 - (row + 0.5) * cell, 1), round(height, 1), round(min(7.5, 0.9 + slimness * height), 1)])
    if len(out) > MOST_TREES: out = [out[k] for k in np.random.default_rng(3).choice(len(out), MOST_TREES, replace=False)]
    return out


# ─── The picture ─────────────────────────────────────────────

class Canvas:
    """Shares of each pixel that lines and areas cover."""

    def __init__(self, square, pixels):
        self.square, self.pixels, self.metres = square, pixels, square['size'] / pixels

    def cover(self, shapes):
        """`shapes`: points, the width of a line or None for an area, and whether it is a hole in the areas before it."""
        image = Image.new('L', (self.pixels * 2,) * 2)
        draw = ImageDraw.Draw(image)
        for points, width, *is_hole in shapes:
            line = [((e - self.square['east'] + self.square['size'] / 2) / self.metres * 2, (self.square['north'] + self.square['size'] / 2 - n) / self.metres * 2) for e, n in points]
            if width is None: draw.polygon(line, fill=0 if any(is_hole) else 255)
            else:
                wide = max(1, round(width / self.metres * 2))
                draw.line(line, fill=255, width=wide, joint='curve')
                if wide > 3:
                    for x, y in (line[0], line[-1]): draw.ellipse((x - wide / 2, y - wide / 2, x + wide / 2, y + wide / 2), fill=255)
        return np.asarray(image.resize((self.pixels,) * 2, Image.BOX), 'f4') / 255


def mottled(pixels, metres, sizes, seed):
    """Uneven wear: noise of several sizes, about 1 on average."""
    chance, out = np.random.default_rng(seed), np.zeros((pixels, pixels), 'f4')
    for size in sizes:
        coarse = chance.standard_normal((max(4, math.ceil(pixels * metres / size) + 3),) * 2).astype('f4')
        out += nd.zoom(coarse, pixels / (coarse.shape[0] - 3), order=3)[:pixels, :pixels]
    return out / math.sqrt(len(sizes)) / 0.7


COARSER = 8


def open_ground_of(seen, plain, metres):
    """The satellite's colours with everything closed over that is no bare ground. Worked out coarsely: it is smooth."""
    small = lambda band: np.asarray(Image.fromarray(band.astype('f4')).resize((plain.shape[1] // COARSER,) * 2, Image.BOX))
    known, bands = small(plain), np.stack([small(band * plain) for band in seen])
    out = np.zeros_like(bands)
    for spread in (120, 40, 14):
        blur = lambda band: nd.gaussian_filter(band, spread / metres / COARSER)
        share = blur(known)
        trust = np.clip(share * 5, 0, 1) if spread < 120 else np.ones_like(share)
        out = out * (1 - trust) + np.stack([blur(band) for band in bands]) / np.maximum(share, 1e-4) * trust
    return np.stack([np.asarray(Image.fromarray(band).resize(plain.shape[::-1], Image.BICUBIC)) for band in out])


def painted(found, square, pixels, picture, fineness, heights, models):
    """Reflectances of the ground, and the shares of pavement, bare earth and water in it.
    `picture`: what was seen from above, `fineness`: the metres that it can tell apart; `heights`: of the trees; `models`: east, north and radius of what stands there as a model and needs no roof on the ground."""
    is_model = lambda points: any(np.hypot(*(points[:-1].mean(0) - (east, north))) < radius and area_of(points[:-1]) < 5 * radius ** 2 for east, north, radius in models)
    canvas = Canvas(square, pixels)
    metres = canvas.metres
    roads = [(tags, points, number(tags.get('width')) or ROAD_WIDTH_M.get(tags.get('highway', '').replace('_link', ''), 0)) for tags, points, _ in found if 'highway' in tags and tags.get('tunnel') != 'yes']
    def is_dirt(tags): return tags.get('surface') in UNPAVED or 'surface' not in tags and tags['highway'] in ('track', 'path')
    asphalt = canvas.cover([(points, width) for tags, points, width in roads if width and not is_dirt(tags)])
    dirt = canvas.cover([(points, width) for tags, points, width in roads if width and is_dirt(tags)])
    concrete = canvas.cover([(points, None) for tags, points, is_closed in found if is_closed and is_paved_area(tags, points)])
    roofs = canvas.cover([(points, None) for tags, points, is_closed in found if is_closed and (is_building(tags) or is_tank(tags)) and is_solid(tags, points) and not is_model(points)])
    is_island = lambda tags: tags.get('natural') == 'island'
    wet = [(points, None, is_island(tags)) for tags, points, is_closed in found if is_closed and (is_island(tags) or tags.get('natural') == 'water' or tags.get('landuse') in ('basin', 'reservoir') and tags.get('intermittent') != 'yes')]
    water = canvas.cover(sorted(wet, key=lambda area: -area_of(area[0][:-1])))  # islands in the sea, then ponds on the islands
    lines = [points for tags, points, _ in found if tags.get('railway') == 'rail']
    bed = canvas.cover([(points, RAIL_BED_M) for points in lines])
    leaves = np.clip((heights - 1.5) / 1.5, 0, 1)
    paved, bare = np.clip(asphalt + concrete + roofs, 0, 1), np.maximum(dirt, bed)

    seen = np.stack([nd.gaussian_filter(np.asarray(Image.fromarray(band.astype('f4')).resize((pixels, pixels), Image.BICUBIC)), 0.3 * fineness / metres) for band in picture])
    made = np.max([asphalt, concrete, roofs, bed, dirt], axis=0)
    if fineness < SHOWS_ROADS_M: return np.clip(seen, 0.004, 0.8), paved, np.clip(bare - paved, 0, 1), water
    # The colour of the open ground, from where nothing is mapped and no tree stands
    plain = nd.gaussian_filter(np.maximum(made, leaves), 8 / metres) < 0.12
    open_ground = seen * 1.15 if plain.mean() < 0.002 else open_ground_of(seen, plain, metres)
    wear = mottled(pixels, metres, (1.4, 4, 11), 5)
    out = open_ground.copy()
    def lay(colour, share): out[:] = out * (1 - share) + np.array(colour, 'f4')[:, None, None] * share
    crowns = 1 + 0.55 * np.clip((heights - nd.gaussian_filter(heights, 3 / metres)) / np.maximum(3, 0.25 * heights), -1, 1)
    under_trees = nd.gaussian_filter(leaves, 3 / metres)  # a sharp edge would show as an outline around every wood
    lay(LEAVES, 0.6 * under_trees); out *= 1 + (crowns - 1) * under_trees * leaves
    out *= 1 + 0.28 * dirt * (1 - leaves)
    lay(GRAVEL, bed)
    lay(ASPHALT, asphalt); lay(CONCRETE, concrete); lay(ROOF, roofs)
    out *= 1 + 0.07 * wear * np.maximum(asphalt, concrete) + 0.05 * wear * (1 - made)
    out *= 1 - 0.2 * joints(found, canvas) * concrete * (1 - roofs)
    for _ in range(3):
        coarse = np.stack([nd.gaussian_filter(band, 0.6 * fineness / metres) for band in out])
        out *= np.stack([nd.gaussian_filter(np.clip(band, 0.55, 1.8), 0.4 * fineness / metres) for band in seen / np.maximum(coarse, 0.004)])
    # The satellite saw the trees' shadows as well, and the scene casts them itself
    out *= 1 + SHADOWS_BETWEEN_TREES * nd.gaussian_filter(leaves, 8 / metres)
    return np.clip(out, 0.004, 0.8), paved, np.clip(bare - paved, 0, 1), water


def joints(found, canvas):
    """Gaps between the slabs of concrete areas, along their longest side."""
    out = np.zeros((canvas.pixels,) * 2, 'f4')
    if canvas.metres > 0.4: return out
    rows, columns = np.mgrid[:canvas.pixels, :canvas.pixels] * canvas.metres
    for tags, points, is_closed in found:
        if not is_closed or not is_paved_area(tags, points): continue
        inside = canvas.cover([(points, None)]) > 0.5
        if not inside.any(): continue
        sides = np.diff(points, axis=0)
        east, north = sides[np.hypot(*sides.T).argmax()]
        turn = math.atan2(north, east)
        along, across = columns * math.cos(turn) - rows * math.sin(turn), columns * math.sin(turn) + rows * math.cos(turn)
        gap = np.minimum(np.abs((along / JOINTS_M) % 1 - 0.5), np.abs((across / JOINTS_M) % 1 - 0.5)) * JOINTS_M
        out = np.maximum(out, inside * np.clip(1.2 - gap / 0.16, 0, 1))
    return out
