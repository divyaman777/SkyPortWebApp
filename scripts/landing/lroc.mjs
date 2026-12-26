/** Heights and photos of lunar landing places, measured by NASA's Lunar Reconnaissance Orbiter. */

import { fetchBytes, openTiff } from './geotiff.mjs';

const ARCHIVE = 'https://pds.mcp.nasa.gov/data/store/img/lunar_reconnaissance_orbiter/pds4/lroc/lro-l-lroc-5-rdr/LROLRC_2001';
const README_BYTES = 8000;
const LABEL_BYTES = 6000;
export const LROC_CREDIT = 'NASA/GSFC/Arizona State University';

async function readText(url, length, cacheDir) {
  const bytes = await fetchBytes(url, 0, length, cacheDir);
  return bytes.toString('latin1');
}

const dateIn = (text, pattern) => {
  const match = text.match(pattern);
  return match && new Date(`${match[1].replace(' ', 'T')}Z`);
};

/** The photos made for one height map: the sharp one and the coarse one of each picture. */
function photosIn(readme, name) {
  const found = new Map();
  for (const [, picture, amount, unit] of readme.matchAll(new RegExp(`NAC_DTM_${name}_(M\\d+[A-Z]*|MOSAIC)_(\\d+)(CM|M)\\.`, 'g'))) {
    const metres = unit === 'CM' ? Number(amount) / 100 : Number(amount);
    const photo = found.get(picture) ?? { picture, files: new Map() };
    photo.files.set(metres, `NAC_DTM_${name}_${picture}_${amount}${unit}`);
    found.set(picture, photo);
  }
  return [...found.values()].map(({ picture, files }) => {
    const [sharp, coarse] = [...files.keys()].sort((a, b) => a - b);
    return { picture, sharp: files.get(sharp), sharpMetres: sharp, coarse: files.get(coarse ?? sharp) };
  });
}

/** Seconds on the camera's clock count the time: one picture with a known date dates the others. */
const picturesIn = readme => [...readme.matchAll(/M(\d{8,10}) ?[LR]/g)].map(([, seconds]) => Number(seconds));

export async function openLroc(name, cacheDir) {
  const folder = `NAC_DTM/${name}`;
  const readme = await readText(`${ARCHIVE}/DATA/SDP/${folder}/NAC_DTM_${name}_README.TXT`, README_BYTES, cacheDir);
  const photos = photosIn(readme, name);
  if (photos.length === 0) throw new Error(`No photos are listed for ${name}`);
  const open = file => openTiff(`${ARCHIVE}/EXTRAS/BROWSE/${folder}/${file}.TIF`, cacheDir);
  return {
    credit: LROC_CREDIT,
    heights: await openTiff(`${ARCHIVE}/DATA/SDP/${folder}/NAC_DTM_${name}.TIF`, cacheDir),
    photos: photos.map(photo => ({
      ...photo,
      openSharp: () => open(photo.sharp),
      openCoarse: () => open(photo.coarse),
      /** Null for a mosaic of pictures from several days. */
      takenAt: async () => (photo.picture === 'MOSAIC' ? null : dateIn(await readText(`${ARCHIVE}/DATA/SDP/${folder}/${photo.sharp}.IMG`, LABEL_BYTES, cacheDir), /START_TIME\s*=\s*([-\dT:]+)/)),
    })),
    pictureSeconds: picturesIn(readme),
    firstTakenAt: dateIn(readme, /start time: ([-\d]+ [\d:]+)/),
    page: `https://data.lroc.im-ldi.com/lroc/view_rdr/NAC_DTM_${name}`,
  };
}
