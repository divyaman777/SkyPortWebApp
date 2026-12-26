/**
 * Aerial and satellite photos of a square on the ground, from official sources
 * whose licence allows showing them here with a credit.
 *
 * Every source returns { image: sharp, credit, date } in Web Mercator, north up,
 * covering exactly `box` ({ west, south, east, north } in degrees).
 */

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'fs';
import { resolve } from 'path';
import { createHash } from 'crypto';
import sharp from 'sharp';

sharp.cache(false);
const MERCATOR_RADIUS = 6378137;
const rad = degrees => (degrees * Math.PI) / 180;
const HEADERS = { 'User-Agent': 'Mozilla/5.0' };
const ATTEMPTS = 4;

export const mercatorX = lon => MERCATOR_RADIUS * rad(lon);
export const mercatorY = lat => MERCATOR_RADIUS * Math.log(Math.tan(Math.PI / 4 + rad(lat) / 2));
const mercatorBox = box => [mercatorX(box.west), mercatorY(box.south), mercatorX(box.east), mercatorY(box.north)];

/** Downloads once: `cacheDir` keeps every answer. */
export async function fetchCached(cacheDir, url, body) {
  mkdirSync(cacheDir, { recursive: true });
  const file = resolve(cacheDir, createHash('sha1').update(url + (body ?? '')).digest('hex'));
  if (existsSync(file)) return readFileSync(file);
  let failure;
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { ...HEADERS, ...(body && { 'Content-Type': 'application/json' }) },
        ...(body && { method: 'POST', body }),
        signal: AbortSignal.timeout(90_000),
      });
      if (res.status === 404) throw Object.assign(new Error('HTTP 404'), { isMissing: true });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const type = res.headers.get('content-type') ?? '';
      if (type.includes('xml')) throw new Error('the map server answered with an error page');
      const data = Buffer.from(await res.arrayBuffer());
      writeFileSync(`${file}.part`, data);
      renameSync(`${file}.part`, file); // an interrupted download is never mistaken for a whole one
      return data;
    } catch (error) {
      failure = error;
      if (error.isMissing) break;
      await new Promise(done => setTimeout(done, 1500 * (attempt + 1)));
    }
  }
  throw Object.assign(new Error(`${failure.message} for ${url}`), { isMissing: failure.isMissing });
}

// ─── National aerial photos ──────────────────────────────────

const arcgis = (service, credit, operation = 'export') => async (box, pixels, cacheDir) => {
  const url = `${service}/${operation}?bbox=${mercatorBox(box).map(x => x.toFixed(2)).join(',')}`
    + `&bboxSR=3857&imageSR=3857&size=${pixels},${pixels}&format=${operation === 'export' ? 'png24' : 'jpgpng'}&f=image`;
  return { image: sharp(await fetchCached(cacheDir, url)), credit };
};

const wms = (service, layer, credit) => async (box, pixels, cacheDir) => {
  const url = `${service}?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=${layer}&STYLES=&CRS=EPSG:3857`
    + `&BBOX=${mercatorBox(box).map(x => x.toFixed(2)).join(',')}&WIDTH=${pixels}&HEIGHT=${pixels}&FORMAT=image/jpeg`;
  return { image: sharp(await fetchCached(cacheDir, url)), credit };
};

const TILE = 256;
const WORLD = 2 * Math.PI * MERCATOR_RADIUS;

/** A map server has no tile where there is nothing to show, such as the open sea. */
export const orNothing = tile => tile.catch(error => {
  if (error.isMissing) return null;
  throw error;
});

/** A mosaic of standard map tiles, cut to the box. */
async function tileMosaic(box, pixels, { url, maxZoom, cacheDir }) {
  const [x0, y0, x1, y1] = mercatorBox(box);
  const zoom = Math.min(maxZoom, Math.ceil(Math.log2((WORLD / (x1 - x0)) * (pixels / TILE))));
  const scale = (TILE * 2 ** zoom) / WORLD; // pixels per mercator metre
  const [left, right] = [x0, x1].map(x => (x + WORLD / 2) * scale);
  const [top, bottom] = [y1, y0].map(y => (WORLD / 2 - y) * scale);
  const [column0, column1, row0, row1] = [left, right, top, bottom].map(p => Math.floor(p / TILE));
  const parts = [];
  for (let row = row0; row <= row1; row++) {
    for (let column = column0; column <= column1; column++) {
      parts.push(orNothing(fetchCached(cacheDir, url(zoom, column, row)))
        .then(input => input && { input, left: (column - column0) * TILE, top: (row - row0) * TILE }));
    }
  }
  const canvas = { width: (column1 - column0 + 1) * TILE, height: (row1 - row0 + 1) * TILE, channels: 3, background: '#000' };
  const mosaic = await sharp({ create: canvas }).composite((await Promise.all(parts)).filter(Boolean)).png().toBuffer();
  const area = {
    left: Math.round(left - column0 * TILE), top: Math.round(top - row0 * TILE),
    width: Math.round(right - left), height: Math.round(bottom - top),
  };
  return { mosaic, area };
}

const japan = async (box, pixels, cacheDir) => {
  const { mosaic, area } = await tileMosaic(box, pixels, {
    url: (z, x, y) => `https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/${z}/${x}/${y}.jpg`, maxZoom: 18, cacheDir,
  });
  return { image: sharp(await sharp(mosaic).extract(area).toBuffer()), credit: 'Geospatial Information Authority of Japan' };
};

// New Zealand publishes whole sheets on its own map grid, NZTM2000
const NZTM = { a: 6378137, f: 1 / 298.257222101, lon0: rad(173), k0: 0.9996, east0: 1_600_000, north0: 10_000_000 };

/** Transverse Mercator (Snyder 1987, eq. 8-9 to 8-13). */
function toNztm(lat, lon) {
  const { a, f, lon0, k0, east0, north0 } = NZTM;
  const e2 = f * (2 - f);
  const ep2 = e2 / (1 - e2);
  const phi = rad(lat);
  const N = a / Math.sqrt(1 - e2 * Math.sin(phi) ** 2);
  const T = Math.tan(phi) ** 2;
  const C = ep2 * Math.cos(phi) ** 2;
  const A = (rad(lon) - lon0) * Math.cos(phi);
  const M = a * ((1 - e2 / 4 - (3 * e2 ** 2) / 64 - (5 * e2 ** 3) / 256) * phi
    - ((3 * e2) / 8 + (3 * e2 ** 2) / 32 + (45 * e2 ** 3) / 1024) * Math.sin(2 * phi)
    + ((15 * e2 ** 2) / 256 + (45 * e2 ** 3) / 1024) * Math.sin(4 * phi)
    - ((35 * e2 ** 3) / 3072) * Math.sin(6 * phi));
  return [
    east0 + k0 * N * (A + ((1 - T + C) * A ** 3) / 6 + ((5 - 18 * T + T ** 2 + 72 * C - 58 * ep2) * A ** 5) / 120),
    north0 + k0 * (M + N * Math.tan(phi) * (A ** 2 / 2 + ((5 - T + 9 * C + 4 * C ** 2) * A ** 4) / 24 + ((61 - 58 * T + T ** 2 + 600 * C - 330 * ep2) * A ** 6) / 720)),
  ];
}

const MAHIA = 'https://nz-imagery.s3.ap-southeast-2.amazonaws.com/hawkes-bay/hawkes-bay_2023-2024_0.25m/rgb/2193/';
const MAHIA_SHEETS = ['BJ42_5000_0410', 'BJ43_5000_0401', 'BJ42_5000_0510', 'BJ43_5000_0501'];
const MAHIA_PIXEL_M = 0.25;

const newZealand = async (box, pixels, cacheDir) => {
  const sheets = await Promise.all(MAHIA_SHEETS.map(async name => {
    const { geometry } = JSON.parse(await fetchCached(cacheDir, `${MAHIA}${name}.json`));
    const [lon, lat] = geometry.coordinates[0][0]; // the sheet's top left corner
    const { data, info } = await sharp(await fetchCached(cacheDir, `${MAHIA}${name}.tiff`), { limitInputPixels: false }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    return { corner: toNztm(lat, lon), data, info };
  }));
  const [x0, y0, x1, y1] = mercatorBox(box);
  const out = Buffer.alloc(pixels * pixels * 3);
  for (let row = 0; row < pixels; row++) {
    const lat = (2 * Math.atan(Math.exp((y1 + ((y0 - y1) * (row + 0.5)) / pixels) / MERCATOR_RADIUS)) - Math.PI / 2) * (180 / Math.PI);
    for (let column = 0; column < pixels; column++) {
      const lon = ((x0 + ((x1 - x0) * (column + 0.5)) / pixels) / MERCATOR_RADIUS) * (180 / Math.PI);
      const [east, north] = toNztm(lat, lon);
      for (const { corner: [left, top], data, info } of sheets) {
        const x = Math.floor((east - left) / MAHIA_PIXEL_M);
        const y = Math.floor((top - north) / MAHIA_PIXEL_M);
        if (x < 0 || y < 0 || x >= info.width || y >= info.height) continue;
        data.copy(out, (row * pixels + column) * 3, (y * info.width + x) * 3, (y * info.width + x) * 3 + 3);
        break;
      }
    }
  }
  return { image: sharp(out, { raw: { width: pixels, height: pixels, channels: 3 } }), credit: 'Toitū Te Whenua LINZ and Hawke’s Bay councils, CC BY 4.0', date: '2023-02' };
};

const usgsMap = arcgis('https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer', 'USGS The National Map');
const BLOCK = 16;
const EMPTY_WHITE = 252;

/** This server paints parts without a photo, far out at sea, plain white. Turns those black, as elsewhere. */
async function usgs(box, pixels, cacheDir) {
  const { image, credit } = await usgsMap(box, pixels, cacheDir);
  const { data, info: { width, height } } = await image.removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const isWhite = (x, y) => [0, 1, 2].every(c => data[(y * width + x) * 3 + c] >= EMPTY_WHITE);
  const inBlock = (column, row) => {
    const cells = [];
    for (let y = row * BLOCK; y < Math.min(height, (row + 1) * BLOCK); y++) {
      for (let x = column * BLOCK; x < Math.min(width, (column + 1) * BLOCK); x++) cells.push([x, y]);
    }
    return cells;
  };
  const [columns, rows] = [Math.ceil(width / BLOCK), Math.ceil(height / BLOCK)];
  const empty = Array.from({ length: columns * rows }, (_, k) => inBlock(k % columns, Math.floor(k / columns)).every(([x, y]) => isWhite(x, y)));
  empty.forEach((isEmpty, k) => {
    if (!isEmpty) return;
    const [column, row] = [k % columns, Math.floor(k / columns)];
    for (let r = Math.max(0, row - 1); r <= Math.min(rows - 1, row + 1); r++) {
      for (let c = Math.max(0, column - 1); c <= Math.min(columns - 1, column + 1); c++) {
        inBlock(c, r).filter(([x, y]) => isWhite(x, y)).forEach(([x, y]) => data.fill(0, (y * width + x) * 3, (y * width + x) * 3 + 3));
      }
    }
  });
  return { image: sharp(data, { raw: { width, height, channels: 3 } }), credit };
}
const spain = wms('https://www.ign.es/wms-inspire/pnoa-ma', 'OI.OrthoimageCoverage', 'PNOA, © Instituto Geográfico Nacional de España, CC BY 4.0');
const netherlands = wms('https://service.pdok.nl/hwh/luchtfotorgb/wms/v1_0', 'Actueel_orthoHR', 'Beeldmateriaal Nederland, CC BY 4.0');
const newSouthWales = arcgis('https://maps.six.nsw.gov.au/arcgis/rest/services/public/NSW_Imagery/MapServer', '© State of New South Wales (Spatial Services), CC BY');

/**
 * Where the satellite's photo is the better one. The free aerial photo of Starbase
 * shows an empty yard from years ago. KAGRA lies inside its mountain, and the aerial
 * photo shows only the forest above it, in the colours of another season.
 */
const WITHOUT_AERIAL = ['starbase-pad-1', 'kagra'];

/** Sharp aerial photos, by country. Everything else is covered by Sentinel-2. */
export function aerialSource({ id, country }) {
  if (WITHOUT_AERIAL.includes(id)) return null;
  if (['dsn-canberra', 'parkes-murriyang', 'siding-spring-aat'].includes(id)) return newSouthWales;
  if (/^(United States|USA|Puerto Rico)/.test(country)) return usgs;
  return { Spain: spain, Netherlands: netherlands, Japan: japan, 'New Zealand': newZealand }[country] ?? null;
}

// ─── Sentinel-2: anywhere on Earth, 10 m per pixel ───────────

const STAC = 'https://planetarycomputer.microsoft.com/api';
const MAX_CLOUD_PERCENT = 12;
const CANDIDATES = 10;

/** Months without snow or a low Sun, so that the ground is what one sees. */
function season(lat) {
  if (lat > 60) return ['2026-06-01/2026-08-31', '2025-06-01/2025-08-31'];
  if (lat > 34) return ['2026-05-01/2026-10-10', '2025-05-01/2025-10-10'];
  if (lat < -60) return ['2025-12-01/2026-02-15', '2024-12-01/2025-02-15'];
  if (lat < -30) return ['2025-12-01/2026-04-15', '2026-10-15/2026-12-20'];
  return ['2025-11-15/2026-12-20', '2025-01-01/2025-11-14'];
}

/** Share of an RGB image that no photo covers. */
export const blankShare = data => {
  let blank = 0;
  for (let k = 0; k < data.length; k += 3) if (data[k] + data[k + 1] + data[k + 2] === 0) blank++;
  return blank / (data.length / 3);
};

/** Reads NumPy's .npy format: a text header, then one band after the other. */
function readBands(npy) {
  const dataStart = 10 + npy.readUInt16LE(8);
  const header = npy.toString('latin1', 10, dataStart);
  const [bands, height, width] = header.match(/\((\d+), (\d+), (\d+)\)/).slice(1).map(Number);
  const isWide = header.includes('u2');
  const bytes = Uint8Array.from(npy.subarray(dataStart)); // a copy, because 16-bit views must start on an even byte
  const values = isWide ? new Uint16Array(bytes.buffer) : bytes;
  return Array.from({ length: bands }, (_, k) => values.subarray(k * width * height, (k + 1) * width * height));
}

const [DN_OFFSET, DN_PER_UNIT] = [1000, 10_000]; // ESA's processing baseline 4.00 and later
const EXPOSURE = 1.7;

/** Share of light the ground reflects → display value, like a photo exposed for ordinary land; snow does not clip. */
function display(dn) {
  const light = (Math.max(0, dn - DN_OFFSET) / DN_PER_UNIT) * EXPOSURE;
  const soft = light / (1 + light ** 4) ** 0.25;
  return Math.max(1, Math.round(255 * (soft <= 0.0031308 ? 12.92 * soft : 1.055 * soft ** (1 / 2.4) - 0.055)));
}
const DISPLAY = Uint8Array.from({ length: 65536 }, (_, dn) => display(dn));

const [SHADOW, CLOUD, THICK_CLOUD, CIRRUS] = [3, 8, 9, 10]; // classes in ESA's scene map

export async function sentinel(box, pixels, cacheDir, daysToSkip = []) {
  const bbox = [box.west, box.south, box.east, box.north].map(x => Number(x.toFixed(6)));
  const read = async (item, size, assets) => {
    const url = `${STAC}/data/v1/item/bbox/${bbox.join(',')}/${size}x${size}.npy?collection=sentinel-2-l2a&item=${item.id}`
      + assets.map(name => `&assets=${name}`).join('') + `&asset_as_band=true&resampling=${size === pixels ? 'lanczos' : 'nearest'}`;
    return readBands(await fetchCached(cacheDir, url));
  };

  /** One day's photos, which may meet inside the box. */
  const compose = async items => {
    const out = Buffer.alloc(pixels * pixels * 3);
    for (const item of items) {
      const [red, green, blue, mask] = await read(item, pixels, ['B04', 'B03', 'B02']);
      for (let k = 0; k < red.length; k++) {
        if (out[k * 3] || !mask[k] || !red[k]) continue;
        out[k * 3] = DISPLAY[red[k]];
        out[k * 3 + 1] = DISPLAY[green[k]];
        out[k * 3 + 2] = DISPLAY[blue[k]];
      }
    }
    return out;
  };

  /** Share of the box that is under cloud, in shadow or outside the photos. */
  const hiddenShare = async items => {
    const size = 128;
    const seen = new Uint8Array(size * size);
    for (const item of items) {
      const [classes] = await read(item, size, ['SCL']);
      classes.forEach((value, k) => {
        if (value !== 0 && ![SHADOW, CLOUD, THICK_CLOUD, CIRRUS].includes(value)) seen[k] = 1;
      });
    }
    return 1 - seen.reduce((sum, value) => sum + value, 0) / seen.length;
  };

  let best = { hidden: 1 };
  for (const datetime of season((box.south + box.north) / 2)) {
    const query = {
      collections: ['sentinel-2-l2a'], bbox, datetime,
      query: { 'eo:cloud_cover': { lt: MAX_CLOUD_PERCENT } }, sortby: [{ field: 'eo:cloud_cover', direction: 'asc' }], limit: 60,
    };
    const { features } = JSON.parse(await fetchCached(cacheDir, `${STAC}/stac/v1/search`, JSON.stringify(query)));
    const clear = features.filter(item => !daysToSkip.includes(item.properties.datetime.slice(0, 10)));
    const days = Object.values(Object.groupBy(clear, item => item.properties.datetime.slice(0, 16)));
    for (const items of days.slice(0, CANDIDATES)) {
      const hidden = await hiddenShare(items);
      if (hidden < best.hidden) best = { hidden, items };
      if (best.hidden < 0.003) break;
    }
    if (best.hidden < 0.02) break;
  }
  if (!best.items) throw new Error(`No clear Sentinel-2 photo of ${bbox}`);
  const date = best.items[0].properties.datetime.slice(0, 10);
  return {
    image: sharp(await compose(best.items), { raw: { width: pixels, height: pixels, channels: 3 } }),
    credit: `Contains modified Copernicus Sentinel data ${date.slice(0, 4)}`, date, hidden: best.hidden,
  };
}
