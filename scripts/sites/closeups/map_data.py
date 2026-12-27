"""Buildings, roads, rails, tanks, masts and water around every site, from Overture Maps: OpenStreetMap, and
the building outlines that Google and Microsoft found on satellite photos where OpenStreetMap has none.

    python map_data.py <downloads> [site ids...]

Writes <downloads>/osm/<site>.json: elements with OpenStreetMap's tags and the coordinates of their line."""
import json, math, os, sys
from concurrent.futures import ThreadPoolExecutor
import duckdb

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
INDEX = 'https://stac.overturemaps.org/2026-12-16.0/collections.parquet'  # which file covers which part of the Earth
REACH_M = 720
KINDS = {
    'building': ("map(['building', 'height', 'height:source', 'building:levels', 'source'], [coalesce(class, subtype, 'yes'), height::varchar, list_filter(sources, lambda s: s.property like '%height%')[1].dataset, num_floors::varchar, sources[1].dataset])", 'not coalesce(is_underground, false)'),
    'segment': ("map([if(subtype = 'rail', 'railway', 'highway'), 'surface', 'width'], [if(subtype = 'rail', 'rail', class), road_surface[1].value, width_rules[1].value::varchar])", "subtype in ('road', 'rail')"),
    'infrastructure': ("map_concat(source_tags, map(['overture'], [class]))", 'true'),
    'land_use': ("map_concat(source_tags, map(['overture'], [class]))", 'true'),
    'land': ("source_tags", "subtype = 'forest'"),
    'water': ("map_concat(source_tags, map(['natural'], ['water']))", "st_geometrytype(geometry) in ('POLYGON', 'MULTIPOLYGON')"),
}


def connected():
    session = duckdb.connect()
    session.execute("install httpfs; load httpfs; install spatial; load spatial; set enable_progress_bar = false; set memory_limit = '2GB'")
    session.execute(f"create table files as select collection, assets.aws.href as href, bbox from '{INDEX}'")
    return session


def rings(shape):
    """The outer lines of any shape, as lists of [longitude, latitude]."""
    kind, points = shape['type'], shape.get('coordinates')
    return {'Point': lambda: [[points]], 'LineString': lambda: [points], 'MultiLineString': lambda: points,
            'Polygon': lambda: points[:1], 'MultiPolygon': lambda: [polygon[0] for polygon in points]}.get(kind, lambda: [])()


def islands(shape):
    """The holes in an area."""
    polygons = {'Polygon': lambda: [shape['coordinates']], 'MultiPolygon': lambda: shape['coordinates']}.get(shape['type'], lambda: [])()
    return [hole for polygon in polygons for hole in polygon[1:]]


def around(session, site):
    down, across = REACH_M / 111_320, REACH_M / 111_320 / math.cos(math.radians(site['lat']))
    west, east, south, north = site['lon'] - across, site['lon'] + across, site['lat'] - down, site['lat'] + down
    elements = []
    overlaps = f'bbox.xmax > {west} and bbox.xmin < {east} and bbox.ymax > {south} and bbox.ymin < {north}'
    for kind, (tags, condition) in KINDS.items():
        files = [href for href, in session.execute(f"select href from files where collection = '{kind}' and {overlaps}").fetchall()]
        if not files: continue
        # A sea reaches round half a continent
        shape = f'st_intersection(geometry, st_makeenvelope({west}, {south}, {east}, {north}))' if kind == 'water' else 'geometry'
        rows = session.execute(f'select id, to_json({tags}), st_asgeojson({shape}) from read_parquet({files}) where {overlaps} and {condition}').fetchall()
        for name, found, shape in rows:
            known = {key: value for key, value in json.loads(found).items() if value is not None}
            shape = json.loads(shape)
            areas = [(known, ring) for ring in rings(shape)] + [({'natural': 'island'}, ring) for ring in islands(shape) if kind == 'water']
            for k, (what, ring) in enumerate(areas):
                elements.append({'type': kind, 'id': f'{name}/{k}', 'tags': what, 'geometry': [{'lon': point[0], 'lat': point[1]} for point in ring]})
    return elements


if __name__ == '__main__':
    downloads, wanted = sys.argv[1], sys.argv[2:]
    os.makedirs(f'{downloads}/osm', exist_ok=True)
    session = connected()
    sites = [site for place in json.load(open(f'{ROOT}/lib/sites/places.json')) for site in place['sites'] if not wanted or site['id'] in wanted]
    def fetch(site):
        found = around(session.cursor(), site)
        with open(f"{downloads}/osm/{site['id']}.json", 'w') as file: json.dump({'elements': found}, file)
        print(site['id'], len(found), flush=True)
    with ThreadPoolExecutor(3) as pool: list(pool.map(fetch, sites))
