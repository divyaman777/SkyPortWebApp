"""Ground, buildings, tanks and trees around a site, measured in a laser scan and checked against a newer photo."""
import numpy as np
from scipy import ndimage as nd
from shapely import affinity
from shapely.geometry import Point, Polygon
from scipy.spatial import cKDTree
from skimage import measure as contours
from skimage.segmentation import watershed

HALF, CELL = 256, 0.5
N = int(2 * HALF / CELL)
NOISE, GROUND = (7, 18), (2, 9, 20)  # classes of the scan
LOWEST_THING_M, SMALLEST_THING_M2, STEP_M = 1.8, 9, 1.5
LOWEST_TREE_M = 2.0


def cell_of(metres):
    return min(N - 1, max(0, int(metres / CELL)))


def cells(points):
    column, row = ((points[:, 0] + HALF) / CELL).astype(int), ((HALF - points[:, 1]) / CELL).astype(int)
    inside = (column >= 0) & (column < N) & (row >= 0) & (row < N)
    return row[inside] * N + column[inside], inside


def extreme(points, pick):
    """Highest or lowest point in every cell; cells without any take the nearest one's, eased."""
    at, inside = cells(points)
    grid = np.full(N * N, -np.inf if pick is np.maximum else np.inf)
    pick.at(grid, at, points[inside, 2])
    grid = grid.reshape(N, N)
    hole = ~np.isfinite(grid)
    filled = grid[tuple(nd.distance_transform_edt(hole, return_distances=False, return_indices=True))]
    return np.where(hole, nd.gaussian_filter(filled, 2), filled)


def without_strays(points, *others):
    """Drops echoes from birds, haze and the like: high up, with next to nothing around them."""
    high = np.nonzero(points[:, 2] > np.percentile(points[:, 2], 20) + 12)[0]
    keep = np.ones(len(points), bool)
    if len(high):
        # Only asks for the four nearest others: counting all of them takes minutes in a dense forest
        away, _ = cKDTree(points[high]).query(points[high], k=[5], distance_upper_bound=2.5)
        keep[high[~np.isfinite(away[:, 0])]] = False
    return points[keep], *(other[keep] for other in others)


def roughness(a):
    mean = nd.uniform_filter(a, 5)
    return np.sqrt(np.maximum(0, nd.uniform_filter(a * a, 5) - mean * mean))


def outline_of(mask, rows, columns):
    line = max(contours.find_contours(mask.astype(float), 0.5), key=len)
    return Polygon(np.c_[(line[:, 1] - 2 + columns.start + 0.5) * CELL - HALF, HALF - (line[:, 0] - 2 + rows.start + 0.5) * CELL]).buffer(0)


def long_side(rectangle):
    corners = np.array(rectangle.exterior.coords)
    a, b = corners[1] - corners[0], corners[2] - corners[1]
    return (a, b) if np.hypot(*a) >= np.hypot(*b) else (b, a)


def squared(polygon):
    """The simplest outline that still fits: a rectangle, or steps along its own two directions."""
    rectangle = polygon.minimum_rotated_rectangle
    if polygon.area / rectangle.area > 0.8: return rectangle
    along, _ = long_side(rectangle)
    angle = np.degrees(np.arctan2(along[1], along[0]))
    corners = [list(c) for c in affinity.rotate(polygon, -angle, origin=(0, 0)).simplify(1.2).exterior.coords[:-1]]
    for a, b in zip(corners, corners[1:] + corners[:1]):
        (short, _) = (0, 1) if abs(a[0] - b[0]) < abs(a[1] - b[1]) else (1, 0)
        if abs(a[short] - b[short]) < abs(a[1 - short] - b[1 - short]) * 0.45: a[short] = b[short] = (a[short] + b[short]) / 2
    steps = Polygon(corners).buffer(0)
    if steps.geom_type != 'Polygon' or not 0.75 < steps.area / polygon.area < 1.3: return polygon.simplify(0.8)
    return affinity.rotate(steps, angle, origin=(0, 0))


def is_round(polygon):
    return polygon.length ** 2 / (4 * np.pi * polygon.area) < 1.24 and polygon.intersection(Point(polygon.centroid).buffer(np.sqrt(polygon.area / np.pi))).area > 0.92 * polygon.area


def lies_like_a_tank(polygon, top):
    """Long, and as high in the middle as it is wide, falling off to both sides like a cylinder."""
    along, across = long_side(polygon.minimum_rotated_rectangle)
    length, width = np.hypot(*along), np.hypot(*across)
    if length < 2.2 * width or not 2 < width < 7: return None
    middle, sideways, forwards = np.array(polygon.minimum_rotated_rectangle.centroid.coords[0]), across / width, along / length
    def height(share):
        spots = [middle + sideways * share * width / 2 + forwards * f * length for f in np.linspace(-0.35, 0.35, 15)]
        return np.median([top[cell_of(HALF - n), cell_of(e + HALF)] for e, n in spots])
    drop = height(0) - (height(-0.8) + height(0.8)) / 2
    if not 0.12 * width < drop < 0.45 * width: return None
    return {'lying': [[round(float(v), 2) for v in middle - forwards * length / 2], [round(float(v), 2) for v in middle + forwards * length / 2]], 'width': round(float(width), 2)}


class PhotoCheck:
    """Whether a newer photo still shows an edge where the scan has the outline of a thing."""

    def __init__(self, photo):
        light = nd.gaussian_filter(nd.zoom(photo[:3].astype(float).mean(0), N / photo.shape[1], order=1), 0.8)
        self.edges = nd.maximum_filter(np.hypot(nd.sobel(light, 0), nd.sobel(light, 1)), 3)
        self.usual = nd.uniform_filter(self.edges, 121)

    def shows(self, polygon):
        rim = polygon.exterior
        spots = np.array([rim.interpolate(d).coords[0] for d in np.arange(0, rim.length, 0.5)])
        rows, columns = np.clip(((HALF - spots[:, 1]) / CELL).astype(int), 0, N - 1), np.clip(((spots[:, 0] + HALF) / CELL).astype(int), 0, N - 1)
        return np.median(self.edges[rows, columns] / (self.usual[rows, columns] + 12)) > 1.15


def things_in(top, ground, green, crowded, check):
    tall, rough = top - ground, roughness(top)
    solid = nd.binary_opening((tall > LOWEST_THING_M) & ~green)
    labels, _ = nd.label(nd.binary_opening(solid & (rough < 1.1) & (crowded < 0.8)))
    things, dropped = [], 0
    for number, (rows, columns) in enumerate(nd.find_objects(labels), 1):
        body = labels[rows, columns] == number
        if body.sum() * CELL ** 2 < SMALLEST_THING_M2: continue
        heights = np.sort(tall[rows, columns][body])
        limits = [heights[0] - 1, *(heights[:-1][np.diff(heights) > STEP_M] + STEP_M / 2), heights[-1] + 1]
        for low, high in zip(limits, limits[1:]):
            level = np.pad(body & (tall[rows, columns] > low) & (tall[rows, columns] <= high), 2)
            pieces, count = nd.label(nd.binary_dilation(nd.binary_opening(level)))
            for piece in range(1, count + 1):
                mask = pieces == piece
                polygon = outline_of(mask, rows, columns)
                here = mask[2:-2, 2:-2] & body
                if polygon.geom_type != 'Polygon' or polygon.area < SMALLEST_THING_M2 or here.sum() < 10: continue
                shape = polygon if is_round(polygon) else squared(polygon)
                if not check.shows(shape):
                    dropped += 1
                    continue
                roof, floor = top[rows, columns][here], ground[rows, columns][here]
                thing = {'top': float(np.percentile(roof, 60)), 'peak': float(np.percentile(roof, 98)), 'low': float(np.percentile(roof, 8)), 'ground': float(np.percentile(floor, 5))}
                tank = lies_like_a_tank(polygon, top)
                if is_round(polygon): thing['round'] = [round(v, 2) for v in (polygon.centroid.x, polygon.centroid.y, float(np.sqrt(polygon.area / np.pi)))]
                elif tank: thing.update(tank)
                else: thing['outline'] = [[round(x, 2), round(y, 2)] for x, y in shape.exterior.coords[:-1]]
                things.append(thing)
    return things, dropped


def trees_in(top, ground, plants):
    tall = top - ground
    canopy = nd.gaussian_filter(np.where(plants & (tall > LOWEST_TREE_M), tall, 0), 1.2)
    rows, columns = np.nonzero((nd.maximum_filter(canopy, 7) == canopy) & (canopy > LOWEST_TREE_M * 0.8))
    highest = nd.maximum_filter(tall, 5)
    marks = np.zeros(canopy.shape, int)
    marks[rows, columns] = np.arange(1, len(rows) + 1)
    crowns = np.bincount(watershed(-canopy, marks, mask=canopy > LOWEST_TREE_M * 0.6).ravel(), minlength=len(rows) + 1)[1:]
    radii = np.clip(np.sqrt(crowns * CELL ** 2 / np.pi), 0.7, 9)
    return [[round((c + 0.5) * CELL - HALF, 1), round(HALF - (r + 0.5) * CELL, 1), round(float(highest[r, c]), 1), round(float(radius), 1)] for r, c, radius in zip(rows, columns, radii)]


def measure_maps(ground, top, photo, plants):
    """The same from a scan that its maker has already turned into maps of the ground and of the surface.
    `plants`: share of each cell that they cover."""
    top = np.maximum(ground, top)
    green = (plants > 0.5) & (roughness(top) > 0.25)
    things, dropped = things_in(top, ground, green, np.zeros(top.shape), PhotoCheck(photo))
    return {'ground': ground, 'top': top, 'things': things, 'trees': trees_in(top, ground, plants > 0.5), 'dropped': dropped}


def measure(scan, photo):
    data = np.load(scan)
    good = ~np.isin(data['c'], NOISE)
    points, kinds, returns = without_strays(data['p'][good], data['c'][good], data['nr'][good])
    ground = nd.median_filter(extreme(points[np.isin(kinds, GROUND)], np.minimum), 3)
    top = np.maximum(ground, extreme(points, np.maximum))
    small = nd.zoom(photo.astype(float), (1, N / photo.shape[1], N / photo.shape[2]), order=1)
    greenness = (small[3] - small[0]) / np.maximum(1, small[3] + small[0])
    at, inside = cells(points)
    count, several = np.bincount(at, minlength=N * N), np.bincount(at, weights=returns[inside] > 1, minlength=N * N)
    crowded = nd.uniform_filter((several / np.maximum(1, count)).reshape(N, N), 5)
    green = (greenness > 0.12) & (roughness(top) > 0.25)
    things, dropped = things_in(top, ground, green, crowded, PhotoCheck(photo))
    return {'ground': ground, 'top': top, 'things': things, 'trees': trees_in(top, ground, greenness > 0.1), 'dropped': dropped}
