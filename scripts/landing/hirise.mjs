/** Heights and photos of landing places on Mars, measured by the HiRISE camera on NASA's Mars Reconnaissance Orbiter. */

import { fetchBytes, openTiff } from './geotiff.mjs';

const TERRAIN = 'https://astrogeo-ard.s3-us-west-2.amazonaws.com/mars/mro/hirise/controlled/dtm';
const LABELS = 'https://hirise-pds.lpl.arizona.edu/PDS/RDR';
const LABEL_BYTES = 40_000;
export const HIRISE_CREDIT = 'NASA/JPL-Caltech/University of Arizona';

/** PSP_001719_2025 → 2006-12-10, from the label of the picture itself. */
async function takenAt(picture, cacheDir) {
  const [phase, orbit] = picture.split('_');
  const hundred = Math.floor(Number(orbit) / 100) * 100;
  const folder = [hundred, hundred + 99].map(value => String(value).padStart(6, '0')).join('_');
  const label = (await fetchBytes(`${LABELS}/${phase}/ORB_${folder}/${picture}/${picture}_RED.LBL`, 0, LABEL_BYTES, cacheDir)).toString('latin1');
  const start = label.match(/\sSTART_TIME\s*=\s*([-\dT:.]+)/)?.[1];
  if (!start) throw new Error(`The label of ${picture} does not say when it was taken`);
  return new Date(`${start}Z`);
}

/** `pair`: the two pictures the heights were measured from; `photos`: those to lay over them, best first. */
export async function openHirise({ pair, heights, photos }, cacheDir) {
  const open = (picture, sharpness) => openTiff(`${TERRAIN}/${pair}/${picture}_RED_${sharpness}_01_ORTHO.tif`, cacheDir);
  return {
    credit: HIRISE_CREDIT,
    page: `https://www.uahirise.org/dtm/${pair.slice(0, 15)}`,
    heights: await openTiff(`${TERRAIN}/${pair}/${heights}.tif`, cacheDir),
    // Some of the sharp files are published empty: then the coarse one has to do
    photos: [['A', 0.25], ['C', 1]].flatMap(([sharpness, sharpMetres]) => photos.map(picture => ({
      picture, sharpMetres,
      openSharp: () => open(picture, sharpness),
      openCoarse: () => open(picture, 'C'),
      takenAt: () => takenAt(picture, cacheDir),
    }))),
  };
}
