"""Sharp photos of places outside the USA, from sources whose licence allows showing them here with a credit.

`cut` gives the same as naip.cut: a north-up square around a point, but in three bands, because
only the American photos come with infrared. `infrared` fetches that from Sentinel-2, 10 m per pixel.
"""
import io, json, math, os, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import rasterio
from PIL import Image
from pyproj import Transformer
from rasterio.enums import Resampling
from rasterio.transform import from_bounds
from rasterio.vrt import WarpedVRT
from scipy import ndimage as nd
from skimage.feature import match_template

Image.MAX_IMAGE_PIXELS = None
QUIET = dict(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_USERAGENT='Mozilla/5.0', GDAL_HTTP_TIMEOUT='90', GDAL_HTTP_CONNECTTIMEOUT='15',
             GDAL_HTTP_MAX_RETRY='4', GDAL_HTTP_RETRY_DELAY='4', VSI_CACHE='TRUE', VSI_CACHE_SIZE='100000000', CPL_VSIL_CURL_CHUNK_SIZE='2097152', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif,.tiff')
WORLD_M = 40_075_016.686


def ground_grid(lat, lon, half, pixels):
    """Longitude and latitude of every pixel of a square on the ground."""
    line = (np.arange(pixels) + 0.5) / pixels * 2 * half - half
    x, y = np.meshgrid(line, -line)
    return Transformer.from_crs(f'+proj=aeqd +lat_0={lat} +lon_0={lon} +datum=WGS84 +units=m', 'EPSG:4326', always_xy=True).transform(x, y)


def download(url):
    request = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    for attempt in range(4):
        try: return urllib.request.urlopen(request, timeout=90).read()
        except Exception:
            if attempt == 3: raise


# ─── Map servers ─────────────────────────────────────────────

def sampled(image, corner, per_pixel, lon, lat, crs):
    """`corner`: its left and top edge in `crs`."""
    x, y = Transformer.from_crs('EPSG:4326', crs, always_xy=True).transform(lon, lat)
    at = [(corner[1] - y) / per_pixel - 0.5, (x - corner[0]) / per_pixel - 0.5]
    return np.stack([nd.map_coordinates(np.asarray(band, 'f4'), at, order=1, mode='nearest') for band in image])


def map_server(url, crs='EPSG:3857', cut_off=0):
    """`cut_off`: share of the picture along each edge that the server writes on."""
    def cut(lat, lon, half, pixels):
        east, north = ground_grid(lat, lon, half, pixels)
        x, y = Transformer.from_crs('EPSG:4326', crs, always_xy=True).transform(lon, lat)
        spare = 1.03 if crs == 'EPSG:3857' else 1.13  # other grids are turned a little against north
        reach = half * (1 / math.cos(math.radians(lat)) if crs == 'EPSG:3857' else 1) * spare / (1 - 2 * cut_off)
        size = min(4000, int(pixels * spare / (1 - 2 * cut_off)))
        tiles = 2 if size > 2000 else 1
        def part(row, column):
            side = 2 * reach / tiles
            left, top = x - reach + column * side, y + reach - row * side
            answer = download(url.format(box=f'{left:.3f},{top - side:.3f},{left + side:.3f},{top:.3f}', px=size // tiles))
            return np.asarray(Image.open(io.BytesIO(answer)).convert('RGB').resize((size // tiles,) * 2))
        whole = np.vstack([np.hstack([part(r, c) for c in range(tiles)]) for r in range(tiles)])
        return sampled(whole.transpose(2, 0, 1), (x - reach, y + reach), 2 * reach / whole.shape[0], east, north, crs)
    return cut


def map_tiles(url, zoom):
    def cut(lat, lon, half, pixels):
        east, north = ground_grid(lat, lon, half, pixels)
        across = (east + 180) / 360 * 2 ** zoom
        down = (1 - np.arcsinh(np.tan(np.radians(north))) / np.pi) / 2 * 2 ** zoom
        left, top, right, bottom = (int(math.floor(v)) for v in (across.min(), down.min(), across.max(), down.max()))
        def tile(spot): return np.asarray(Image.open(io.BytesIO(download(url.format(z=zoom, x=spot[1], y=spot[0])))).convert('RGB'))
        spots = [(row, column) for row in range(top, bottom + 1) for column in range(left, right + 1)]
        with ThreadPoolExecutor(6) as pool: found = list(pool.map(tile, spots))
        wide = right - left + 1
        whole = np.vstack([np.hstack(found[k:k + wide]) for k in range(0, len(found), wide)]).transpose(2, 0, 1)
        at = [(down - top) * 256 - 0.5, (across - left) * 256 - 0.5]
        return np.stack([nd.map_coordinates(band.astype('f4'), at, order=1, mode='nearest') for band in whole])
    return cut


def sheets(*urls):
    """Whole GeoTIFFs that can be read in part; a later one fills what the ones before leave empty."""
    def cut(lat, lon, half, pixels):
        out = np.zeros((3, pixels, pixels), 'f4')
        for url in urls:
            with rasterio.Env(**QUIET), rasterio.open(f'/vsicurl/{url}') as source:
                with WarpedVRT(source, crs=f'+proj=aeqd +lat_0={lat} +lon_0={lon} +datum=WGS84 +units=m', transform=from_bounds(-half, -half, half, half, pixels, pixels),
                               width=pixels, height=pixels, resampling=Resampling.average) as view: part = view.read([1, 2, 3]).astype('f4')
            out = np.where(out.max(0) == 0, part, out)
        return out
    return cut


# ─── CBERS-4A: 2 m in grey, 8 m in colour ────────────────────

CBERS = 'https://data.inpe.br/bdc/data/CB4A-WPM-'
CBERS_REACH_M = 420  # the scenes that nobody has laid over a map of heights lie some hundred metres off


def cbers(scene):
    def cut(lat, lon, half, pixels):
        """Wider than asked for: `into_place` moves it to where it belongs."""
        reach = half + CBERS_REACH_M
        def band(k):
            with rasterio.Env(**QUIET), rasterio.open(f'/vsicurl/{CBERS}{scene}_BAND{k}.tif') as source:
                x, y = Transformer.from_crs('EPSG:4326', source.crs, always_xy=True).transform(lon, lat)
                margin = reach * 1.05
                window = source.window(x - margin, y - margin, x + margin, y + margin).round_offsets().round_lengths()
                data = source.read(1, window=window, boundless=True, fill_value=0).astype('f4')
                left, top = source.window_transform(window) * (0, 0)
                size = round(pixels * reach / half)
                return sampled([data], (left, top), source.res[0], *ground_grid(lat, lon, reach, size), source.crs)[0]
        grey, blue, green, red = map(band, range(4))  # one after the other: the server turns away who asks for more
        metres = 2 * half / pixels
        # Light and shade from the sharp band, colours from the coarse ones
        detail = grey / np.maximum(nd.gaussian_filter(grey, 4 / metres), 1)
        return np.stack([colour * np.clip(detail, 0.4, 2.2) for colour in (red, green, blue)])
    cut.is_loose = True
    return cut


def into_place(photo, satellite, metres_per_pixel, size, further=(0, 0)):
    """Moves a photo that is wider than the satellite's square to where the two look most alike, and `further` by metres east and north."""
    coarse = satellite.shape[1]
    wide = round(photo.shape[1] * metres_per_pixel / (size / coarse))
    def structure(a):
        light = np.sqrt(np.maximum(a.mean(0), 0))
        return light - nd.gaussian_filter(light, 12)
    seen = nd.zoom(np.stack([nd.uniform_filter(band, size / coarse / metres_per_pixel) for band in photo]), (1, wide / photo.shape[1], wide / photo.shape[1]), order=1)
    alike = match_template(structure(seen), structure(satellite))
    row, column = np.unravel_index(alike.argmax(), alike.shape)
    def between(line, k):
        """Top of the parabola through the best value and its neighbours."""
        if not 0 < k < len(line) - 1: return 0.0
        a, b, c = line[k - 1:k + 2]
        return 0.5 * (a - c) / (a - 2 * b + c)
    fine = np.array([row + between(alike[:, column], row), column + between(alike[row], column)]) * size / coarse / metres_per_pixel
    fine += np.array([further[1], -further[0]]) / metres_per_pixel
    pixels = round(size / metres_per_pixel)
    cut = np.stack([nd.affine_transform(band, np.eye(2), offset=fine, output_shape=(pixels, pixels), order=1, mode='nearest') for band in photo])
    middle = (photo.shape[1] - pixels) / 2
    return cut, float(alike.max()), (fine - middle) * metres_per_pixel


# ─── Which place has what ────────────────────────────────────

WMS = '&SERVICE=WMS&REQUEST=GetMap&STYLES=&WIDTH={px}&HEIGHT={px}&BBOX={box}'
SPAIN = map_server('https://www.ign.es/wms-inspire/pnoa-ma?VERSION=1.3.0&LAYERS=OI.OrthoimageCoverage&CRS=EPSG:3857&FORMAT=image/jpeg' + WMS)
NETHERLANDS = map_server('https://service.pdok.nl/hwh/luchtfotorgb/wms/v1_0?VERSION=1.3.0&LAYERS=Actueel_orthoHR&CRS=EPSG:3857&FORMAT=image/jpeg' + WMS)
TUSCANY = map_server('http://www502.regione.toscana.it/ows_ofc/com.rt.wms.RTmap/wms?map=owsofc_rt&VERSION=1.3.0&LAYERS=rt_ofc.5k24.32bit&CRS=EPSG:3857&FORMAT=image/jpeg' + WMS, cut_off=0.05)
SWEDEN = map_server('https://minkarta.lantmateriet.se/map/ortofoto?VERSION=1.1.1&LAYERS=Ortofoto_0.5,Ortofoto_0.4,Ortofoto_0.25,Ortofoto_0.16&SRS=EPSG:3006&FORMAT=image/png&TRANSPARENT=false' + WMS, crs='EPSG:3006')
ARCGIS = '?bbox={box}&bboxSR=3857&imageSR=3857&size={px},{px}&f=image'
CANBERRA = map_server('https://data4.actmapi.act.gov.au/arcgis/rest/services/ACT_IMAGERY_MGA2020/2021_12_full_75mm/ImageServer/exportImage' + ARCGIS + '&format=jpgpng')
NEW_SOUTH_WALES = map_server('https://maps.six.nsw.gov.au/arcgis/rest/services/public/NSW_Imagery/MapServer/export' + ARCGIS + '&format=png24')
JAPAN = map_tiles('https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg', 18)
NEW_ZEALAND = 'https://nz-imagery.s3.ap-southeast-2.amazonaws.com/hawkes-bay/hawkes-bay_2025-2026_0.2m/rgb/2193/'
MAHIA = sheets(*(f'{NEW_ZEALAND}{sheet}.tiff' for sheet in ('BJ42_5000_0410', 'BJ43_5000_0401', 'BJ42_5000_0510', 'BJ43_5000_0501')))

IGN = 'PNOA, © Instituto Geográfico Nacional de España, CC BY 4.0'
GSI = 'Geospatial Information Authority of Japan'
NSW = '© State of New South Wales (Spatial Services), CC BY'
CBERS_SCENES = {
    'kourou-ela-4': ('2025-02-14', 'L2-DN/2025_02/CBERS_4A_WPM_RAW_2025_02_14.14_00_00_ETC2/218_106_0/2_BC_UTM_WGS84/CBERS_4A_WPM_20250214_218_106_L2'),
    'eso-elt': ('2026-10-19', 'L4-DN/2026_10/CBERS_4A_WPM_RAW_2026_10_19.14_25_06_ETC2/232_144_0/4_BC_UTM_WGS84/CBERS_4A_WPM_20261019_232_144_L4'),
    'paranal': ('2026-10-19', 'L4-DN/2026_10/CBERS_4A_WPM_RAW_2026_10_19.14_25_06_ETC2/232_144_0/4_BC_UTM_WGS84/CBERS_4A_WPM_20261019_232_144_L4'),
    'las-campanas-magellan': ('2026-12-25', 'L4-DN/2026_12/CBERS_4A_WPM_RAW_2026_12_25.14_25_16_ETC2/231_150_0/4_BC_UTM_WGS84/CBERS_4A_WPM_20261225_231_150_L4'),
    'la-silla': ('2026-12-25', 'L4-DN/2026_12/CBERS_4A_WPM_RAW_2026_12_25.14_25_16_ETC2/231_150_0/4_BC_UTM_WGS84/CBERS_4A_WPM_20261225_231_150_L4'),
    'cerro-pachon': ('2026-12-25', 'L4-DN/2026_12/CBERS_4A_WPM_RAW_2026_12_25.14_25_16_ETC2/231_151_0/4_BC_UTM_WGS84/CBERS_4A_WPM_20261225_231_151_L4'),
    'alma': ('2026-08-02', 'L4-DN/2026_08/CBERS_4A_WPM_RAW_2026_08_02.14_11_33_ETC2/229_142_0/4_BC_UTM_WGS84/CBERS_4A_WPM_20260802_229_142_L4'),
    'alcantara-innospace': ('2024-08-15', 'L4-DN/2024_08/CBERS_4A_WPM_RAW_2024_08_15.13_28_23_ETC2/205_116_0/4_BC_UTM_WGS84/CBERS_4A_WPM_20240815_205_116_L4'),
    'isro-idsn-byalalu': ('2026-11-10', 'L2-DN/2026_11/CBERS_4A_WPM_RAW_2026_11_11.02_51_55_ETC2/054_097_0/2_BC_UTM_WGS84/CBERS_4A_WPM_20261110_054_097_L2'),
    'sardinia-radio-telescope': ('2020-06-15', 'L2-DN/2020_06/CBERS_4A_WPM_RAW_2020_06_15.03_32_00_ETC2/150_063_0/2_BC_UTM_WGS84/CBERS_4A_WPM_20200614_150_063_L2'),
    'ratan-600': ('2021-05-15', 'L2-DN/2021_05/CBERS_4A_WPM_RAW_2021_05_15.03_04_00_ETC2/110_057_0/2_BC_UTM_WGS84/CBERS_4A_WPM_20210514_110_057_L2'),
    'bta-6': ('2021-05-15', 'L2-DN/2021_05/CBERS_4A_WPM_RAW_2021_05_15.03_04_00_ETC2/110_058_0/2_BC_UTM_WGS84/CBERS_4A_WPM_20210514_110_058_L2'),
}

# Place: how to cut a square out, credit, date where the source tells it, metres per pixel
SOURCES = {
    'dsn-madrid': (SPAIN, IGN, '2023-07', 0.25),
    'esa-cebreros': (SPAIN, IGN, '2023-07', 0.25),
    'iram-30m': (SPAIN, IGN, '2022-07', 0.25),
    'roque-de-los-muchachos': (SPAIN, IGN, '2024-05', 0.2),
    'lofar-superterp': (NETHERLANDS, 'Beeldmateriaal Nederland, CC BY 4.0', None, 0.08),
    'virgo': (TUSCANY, 'Regione Toscana, CC BY 4.0', '2024', 0.2),
    'esa-kiruna': (SWEDEN, '© Lantmäteriet, CC BY 4.0', '2021-07', 0.4),
    'dsn-canberra': (CANBERRA, 'ACTmapi © Australian Capital Territory, CC BY 4.0', '2021-12', 0.075),
    'parkes-murriyang': (NEW_SOUTH_WALES, NSW, None, 0.15),
    'siding-spring-aat': (NEW_SOUTH_WALES, NSW, None, 0.5),
    'mahia-lc-1a': (MAHIA, 'Toitū Te Whenua LINZ, CC BY 4.0', '2026-04', 0.2),
    **{place: (JAPAN, GSI, None, 0.5) for place in ('jaxa-usuda', 'nobeyama-45m', 'spaceport-kii', 'tanegashima-lp-2', 'uchinoura-mu')},
    **{place: (cbers(scene), 'CBERS-4A, INPE, CC BY 4.0', date, 2) for place, (date, scene) in CBERS_SCENES.items()},
}

# Heights of a scan as maps, 1 m apart: the ground, and the surface with all that stands on it
NZ_HEIGHTS = 'https://nz-elevation.s3.ap-southeast-2.amazonaws.com/hawkes-bay/hawkes-bay_2020-2021/{kind}_1m/2193/{sheet}.tiff'
SCANS = {'mahia-lc-1a': (lambda kind: [NZ_HEIGHTS.format(kind=kind, sheet=sheet) for sheet in ('BJ42_10000_0305', 'BJ43_10000_0301')], {'name': 'LINZ, Hawke’s Bay', 'year': '2021'})}


def surface(place_id, lat, lon, half, pixels):
    """Ground and surface heights of a square, in metres above the sea."""
    sheets_of, about = SCANS[place_id]
    out = []
    for kind in ('dem', 'dsm'):
        grid = np.full((pixels, pixels), np.nan, 'f4')
        for url in sheets_of(kind):
            with rasterio.Env(**QUIET), rasterio.open(f'/vsicurl/{url}') as source:
                with WarpedVRT(source, crs=f'+proj=aeqd +lat_0={lat} +lon_0={lon} +datum=WGS84 +units=m', transform=from_bounds(-half, -half, half, half, pixels, pixels),
                               width=pixels, height=pixels, resampling=Resampling.bilinear) as view: part = view.read(1, masked=True).filled(np.nan)
            grid = np.where(np.isnan(grid), part, grid)
        out.append(grid)
    return *out, about


# Patched together from flights in different seasons
PATCHED = ('jaxa-usuda', 'nobeyama-45m', 'tanegashima-lp-2', 'uchinoura-mu')


SHARP_M = 0.3  # metres per pixel that make a photo worth showing close up
is_sharp = lambda place_id: place_id in SOURCES and SOURCES[place_id][3] <= SHARP_M


def cut(name, place_id, lat, lon, half, pixels, out):
    """Keeps <name>.npy, not yet in place where the source lies loosely, and <name>.meta.json."""
    take, credit, date, sharpness = SOURCES[place_id]
    photo = take(lat, lon, half, pixels)
    np.save(f'{out}/{name}.npy', np.clip(photo, 0, 65535).astype(np.uint8 if photo.max() < 256 else np.uint16))
    json.dump({'lat': lat, 'lon': lon, 'half': half, 'pixels': pixels, 'photos': [{'date': date}], 'credit': credit, 'sharpness': sharpness}, open(f'{out}/{name}.meta.json', 'w'))


COLOURS = '/vsicurl/https://esa-worldcover-s2.s3.eu-central-1.amazonaws.com/rgbnir/2021/{folder}/ESA_WorldCover_10m_2021_v200_{tile}_S2RGBNIR.tif'


SOUTH_END = -60  # of the mosaic


def infrared(lat, lon, half, pixels):
    """Red and near infrared reflectances of a square, from ESA WorldCover's yearly Sentinel-2 mosaic."""
    if lat < SOUTH_END: return np.full((2, pixels, pixels), 0.4, 'f4')  # ice and bare rock: no plants, and nothing as dark as water
    south, west = math.floor(lat), math.floor(lon)
    tile = f"{'N' if south >= 0 else 'S'}{abs(south):02d}{'E' if west >= 0 else 'W'}{abs(west):03d}"
    url = COLOURS.format(folder=tile[:3], tile=tile)
    with rasterio.Env(**QUIET), rasterio.open(url) as source:
        with WarpedVRT(source, crs=f'+proj=aeqd +lat_0={lat} +lon_0={lon} +datum=WGS84 +units=m', transform=from_bounds(-half, -half, half, half, pixels, pixels),
                       width=pixels, height=pixels, resampling=Resampling.cubic) as view: return view.read([1, 4]).astype('f4') / 10_000
