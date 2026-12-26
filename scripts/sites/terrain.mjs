/** Heights above sea level, from the open Terrain Tiles on AWS (SRTM, 3DEP, GMTED and others) and Japan's laser survey. */

import sharp from 'sharp';
import { fetchCached, orNothing } from './imagery.mjs';

const TILE = 256;
const CREDIT_URL = 'https://registry.opendata.aws/terrain-tiles/';
export const TERRAIN_CREDIT = { name: 'Terrain Tiles on AWS (SRTM, USGS 3DEP and others)', url: CREDIT_URL };
const rad = degrees => (degrees * Math.PI) / 180;

const WORLDWIDE = {
  url: (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`,
  decode: (r, g, b) => r * 256 + g + b / 256 - 32768,
};

const GSI = 'https://cyberjapandata.gsi.go.jp/xyz';
const [GSI_NOTHING, GSI_WRAP] = [2 ** 23, 2 ** 24];
const gsiLayer = (layer, zoom) => ({
  zoom,
  url: (z, x, y) => `${GSI}/${layer}/${z}/${x}/${y}.png`,
  decode: (r, g, b) => {
    const value = r * 65536 + g * 256 + b;
    return value === GSI_NOTHING ? NaN : (value > GSI_NOTHING ? value - GSI_WRAP : value) / 100;
  },
});
/** Bare ground, the finest first; each has gaps that the next one fills. */
const JAPAN = [gsiLayer('dem5a_png', 15), gsiLayer('dem5b_png', 15), gsiLayer('dem_png', 14)];

/** Japan's own survey, without the buildings and trees that the worldwide radar heights include. The sea is 0. */
export async function loadJapaneseTerrain(box, cacheDir) {
  const layers = await Promise.all(JAPAN.map(({ zoom, ...source }) => loadTerrain(box, zoom, cacheDir, source)));
  return point => {
    for (const heightAt of layers) {
      const height = heightAt(point);
      if (!Number.isNaN(height)) return height;
    }
    return 0;
  };
}

/** Loads what covers `box` at `zoom`; returns the height in metres at any point in it, NaN where there is none. */
export async function loadTerrain(box, zoom, cacheDir, { url, decode } = WORLDWIDE) {
  const size = TILE * 2 ** zoom;
  const pixel = ({ lat, lon }) => [
    ((lon + 180) / 360) * size - 0.5,
    ((1 - Math.asinh(Math.tan(rad(lat))) / Math.PI) / 2) * size - 0.5,
  ];
  const [left, top] = pixel({ lat: box.north, lon: box.west }).map(p => Math.floor((p - 2) / TILE));
  const [right, bottom] = pixel({ lat: box.south, lon: box.east }).map(p => Math.floor((p + 2) / TILE));
  const tiles = new Map();
  await Promise.all(Array.from({ length: (right - left + 1) * (bottom - top + 1) }, async (_, k) => {
    const [x, y] = [left + (k % (right - left + 1)), top + Math.floor(k / (right - left + 1))];
    const tile = await orNothing(fetchCached(cacheDir, url(zoom, x, y)));
    if (tile) tiles.set(`${x}/${y}`, await sharp(tile).removeAlpha().raw().toBuffer());
  }));
  const heightOf = (px, py) => {
    const data = tiles.get(`${Math.floor(px / TILE)}/${Math.floor(py / TILE)}`);
    if (!data) return NaN;
    const k = ((py % TILE) * TILE + (px % TILE)) * 3;
    return decode(data[k], data[k + 1], data[k + 2]);
  };
  return point => {
    const [x, y] = pixel(point);
    const [x0, y0] = [Math.floor(x), Math.floor(y)];
    const [u, v] = [x - x0, y - y0];
    return (heightOf(x0, y0) * (1 - u) + heightOf(x0 + 1, y0) * u) * (1 - v)
      + (heightOf(x0, y0 + 1) * (1 - u) + heightOf(x0 + 1, y0 + 1) * u) * v;
  };
}
