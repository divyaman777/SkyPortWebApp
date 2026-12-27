"""Laser scans from USGS's 3D Elevation Program, one per American site (scans.json).

The best was picked by hand among those of https://github.com/hobu/usgs-lidar that cover the
site: the newest that is dense enough and shows the pad as it stands today.
"""
import io, json, math, os, urllib.request
from concurrent.futures import ThreadPoolExecutor
import laspy
import numpy as np

SCANS = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'scans.json')))
HALF_M = 270
MERCATOR_RADIUS, ECCENTRICITY_2 = 6378137, 0.00669437999014


def fetch(site, file):
    """Saves its points in metres east and north of the site, with heights, classes and numbers of echoes."""
    base = f"https://s3-us-west-2.amazonaws.com/usgs-lidar-public/{SCANS[site['id']]['name']}/"

    def get(part):
        for attempt in range(4):
            try: return urllib.request.urlopen(urllib.request.Request(base + part, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read()
            except Exception:
                if attempt == 3: raise

    bounds = json.loads(get('ept.json'))['bounds']
    size, lat = bounds[3] - bounds[0], math.radians(site['lat'])
    x, y = MERCATOR_RADIUS * math.radians(site['lon']), MERCATOR_RADIUS * math.log(math.tan(math.pi / 4 + lat / 2))
    # Metres on the ellipsoid per metre of the web map, east and north
    curve = 1 - ECCENTRICITY_2 * math.sin(lat) ** 2
    east, north = math.cos(lat) / math.sqrt(curve), math.cos(lat) * (1 - ECCENTRICITY_2) / curve ** 1.5
    left, right, bottom, top = x - HALF_M / east, x + HALF_M / east, y - HALF_M / north, y + HALF_M / north

    def is_near(key):
        depth, column, row, _ = map(int, key.split('-'))
        side = size / 2 ** depth
        return bounds[0] + column * side < right and bounds[0] + (column + 1) * side > left and bounds[1] + row * side < top and bounds[1] + (row + 1) * side > bottom

    def boxes(pool):
        """Names of all boxes of the scan's tree near the site; a count of -1 points to a further file of names."""
        names, files = set(), {'0-0-0-0'}
        while files:
            listed = [item for answer in pool.map(lambda key: get(f'ept-hierarchy/{key}.json'), files) for item in json.loads(answer).items() if is_near(item[0])]
            names |= {name for name, count in listed if count != -1}
            files = {name for name, count in listed if count == -1} - files
        return names

    def read(name):
        las = laspy.read(io.BytesIO(get(f'ept-data/{name}.laz')))
        px, py = np.asarray(las.x), np.asarray(las.y)
        here = (px > left) & (px < right) & (py > bottom) & (py < top)
        points = np.c_[(px[here] - x) * east, (py[here] - y) * north, np.asarray(las.z)[here]].astype('f4')
        return points, np.asarray(las.classification)[here].astype('u1'), np.asarray(las.number_of_returns)[here].astype('u1')

    with ThreadPoolExecutor(12) as pool: parts = list(pool.map(read, boxes(pool)))
    points, classes, echoes = (np.concatenate([part[k] for part in parts]) for k in range(3))
    os.makedirs(os.path.dirname(file), exist_ok=True)
    np.savez_compressed(file, p=points, c=classes, nr=echoes)
