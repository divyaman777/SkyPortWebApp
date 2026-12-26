/** The land around a landing place out to the horizon, from maps of the whole Moon and Mars. */

import sharp from 'sharp';
import { fetchBytes, openTiff } from './geotiff.mjs';

const TREK = 'https://trek.nasa.gov/tiles';
const TILE = 256;

/** ldem_128: 16-bit half metres, 128 to the degree, from 90° north and 0° east. */
const LOLA = 'https://pds-geosciences.wustl.edu/lro/lro-l-lola-3-rdr-v1/lrolol_1xxx/data/lola_gdr/cylindrical/img/ldem_128.img';
const LOLA_PER_DEGREE = 128;
const LOLA_WIDTH = 360 * LOLA_PER_DEGREE;
const MOLA = 'https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/Mars_MGS_MOLA_DEM_mosaic_global_463m.tif';

const wrap = (value, size) => ((value % size) + size) % size;

const lolaMap = cacheDir => ({
  width: LOLA_WIDTH, height: 180 * LOLA_PER_DEGREE, isAround: true,
  locate: (lat, lon) => [wrap(lon, 360) * LOLA_PER_DEGREE - 0.5, (90 - lat) * LOLA_PER_DEGREE - 0.5],
  async window(left, top, columns, rows) {
    const bytes = await fetchBytes(LOLA, top * LOLA_WIDTH * 2, rows * LOLA_WIDTH * 2, cacheDir);
    return Float32Array.from({ length: columns * rows }, (_, k) =>
      bytes.readInt16LE((Math.floor(k / columns) * LOLA_WIDTH + wrap(left + (k % columns), LOLA_WIDTH)) * 2) / 2);
  },
});

export const WORLDS = {
  moon: {
    radius: 1_737_400,
    openHeights: async cacheDir => lolaMap(cacheDir),
    heightsCredit: 'NASA LRO LOLA',
    darkest: 0.03,
    photo: { layer: 'Moon/EQ/LRO_WAC_Mosaic_Global_303ppd_v02', zoom: 7 },
  },
  mars: {
    radius: 3_396_190,
    openHeights: cacheDir => openTiff(MOLA, cacheDir),
    heightsCredit: 'NASA MGS MOLA',
    photo: { layer: 'Mars/EQ/Mars_Viking_MDIM21_ClrMosaic_global_232m', zoom: 7 },
    // Dust in the air throws light into every shadow, so photos from orbit never get dark
    darkest: 0.34,
  },
};

/** A photo of a whole world from NASA's Trek tiles, as a map that can be asked for windows. */
export function photoMap({ layer, zoom }, cacheDir) {
  const width = 2 ** (zoom + 1) * TILE;
  const perDegree = width / 360;
  const tile = async (row, column) => {
    const url = `${TREK}/${layer}/1.0.0/default/default028mm/${zoom}/${row}/${column}.jpg`;
    const bytes = await fetchWhole(url, cacheDir);
    return sharp(bytes).removeAlpha().toColourspace('srgb').raw().toBuffer();
  };
  return {
    width, height: width / 2, isAround: true, bands: 3,
    locate: (lat, lon) => [(lon + 180) * perDegree - 0.5, (90 - lat) * perDegree - 0.5],
    async window(left, top, columns, rows) {
      const out = new Float32Array(columns * rows * 3);
      for (let row = Math.floor(top / TILE); row * TILE < top + rows; row++) {
        for (let column = Math.floor(left / TILE); column * TILE < left + columns; column++) {
          const data = await tile(row, wrap(column, width / TILE));
          for (let y = Math.max(top, row * TILE); y < Math.min(top + rows, (row + 1) * TILE); y++) {
            for (let x = Math.max(left, column * TILE); x < Math.min(left + columns, (column + 1) * TILE); x++) {
              for (let c = 0; c < 3; c++) out[((y - top) * columns + x - left) * 3 + c] = data[((y - row * TILE) * TILE + x - column * TILE) * 3 + c];
            }
          }
        }
      }
      return out;
    },
  };
}

const MOST_BYTES = 1_000_000;
const fetchWhole = (url, cacheDir) => fetchBytes(url, 0, MOST_BYTES, cacheDir);
