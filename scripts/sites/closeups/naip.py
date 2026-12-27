"""Cuts a north-up square around a point out of the newest NAIP aerial photo.
naip.py id lat lon half_m pixels outdir  ->  id.npy (4 bands, uint8), id.jpg, id.meta.json"""
import json, sys, os, urllib.request
import numpy as np, rasterio
from rasterio.enums import Resampling
from rasterio.vrt import WarpedVRT
from rasterio.transform import from_bounds
from PIL import Image
API = 'https://planetarycomputer.microsoft.com/api'
UA = {'User-Agent': 'Mozilla/5.0', 'Content-Type': 'application/json'}
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif', GDAL_HTTP_MAX_RETRY='5', GDAL_HTTP_RETRY_DELAY='2', GDAL_HTTP_TIMEOUT='30', GDAL_HTTP_CONNECTTIMEOUT='10', GDAL_HTTP_MULTIPLEX='YES', GDAL_HTTP_MERGE_CONSECUTIVE_RANGES='YES', VSI_CACHE='TRUE')
def ask(url, body=None):
    return json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA, data=body and json.dumps(body).encode()), timeout=40))
def cut(name, lat, lon, half, pixels, out):
    # Local metres (azimuthal equidistant): x east, y north of the site
    crs = f'+proj=aeqd +lat_0={lat} +lon_0={lon} +datum=WGS84 +units=m'
    d = half / 111000 * 1.02; dx = d / np.cos(np.radians(lat))
    found = ask(f'{API}/stac/v1/search', {'collections': ['naip'], 'bbox': [lon - dx, lat - d, lon + dx, lat + d], 'limit': 100})['features']
    if not found: return print(name, 'no photo')
    token = ask(f'{API}/sas/v1/token/naip')['token']
    found.sort(key=lambda f: f['properties']['datetime'], reverse=True)
    target = from_bounds(-half, -half, half, half, pixels, pixels)
    image = np.zeros((4, pixels, pixels), np.uint8); used = []
    for f in found:
        blank = image.max(0) == 0
        if blank.mean() < 0.0005: break
        try:
            with rasterio.open(f"/vsicurl/{f['assets']['image']['href']}?{token}") as src:
                with WarpedVRT(src, crs=crs, transform=target, width=pixels, height=pixels, resampling=Resampling.cubic) as view: part = view.read([1, 2, 3, 4])
        except Exception as e: print(name, f['id'], 'failed', str(e)[:80]); continue
        take = blank & (part.max(0) > 0)
        if take.mean() < 0.0005: continue
        image[:, take] = part[:, take]
        used.append({'id': f['id'], 'date': f['properties']['datetime'][:10], 'gsd': f['properties'].get('gsd'), 'share': round(float(take.mean()), 4)})
    np.save(f'{out}/{name}.npy', image)
    Image.fromarray(image[:3].transpose(1, 2, 0)).save(f'{out}/{name}.jpg', quality=92)
    json.dump({'lat': lat, 'lon': lon, 'half': half, 'pixels': pixels, 'photos': used}, open(f'{out}/{name}.meta.json', 'w'))
    print(name, pixels, used)
if __name__ == '__main__':
    n, a, o, h, p, d = sys.argv[1:7]; cut(n, float(a), float(o), float(h), int(p), d)
