/**
 * Finds out where a photo lies on the sky by matching its stars with the Gaia
 * catalogue, the way observatories do.
 *
 * The published scale and rotation are right to within a percent and a degree,
 * the published centre often is not. So: take pairs of stars in the photo, look
 * for catalogue pairs with that length and direction, and keep the shift that
 * brings the most other stars together. A least-squares fit then refines it.
 */

import sharp from 'sharp';

const RADIANS = Math.PI / 180;
const WORK_SIZE = 1600; // px, longest side
const BLURS = { sharp: 0.8, medium: 3, wide: 6, widest: 18 };

/** Small stars, then large overexposed ones. */
const STAR_SIZES = [
  { image: 'sharp', background: 'wide', reach: 5, weight: 1 },
  { image: 'medium', background: 'widest', reach: 9, weight: 4 },
];
const MIN_CONTRAST = 14; // of 255
const MOST_STARS = 400;
const APART_PX = 8;

const [PHOTO_STARS, CATALOGUE_STARS, TESTED_STARS] = [160, 400, 200];
const MIN_PAIR_SHARE = 0.12; // of the photo's width; shorter pairs say little about the direction
const FIT_ROUNDS = [1.2, 0.8, 0.5, 0.35, 0.35, 0.35]; // × tolerance

// ─── Stars in the photo ──────────────────────────────────────

/** Brightest first, in pixels from the top left. */
async function findStars(file) {
  const base = sharp(file).resize(WORK_SIZE, WORK_SIZE, { fit: 'inside' }).greyscale();
  const { width, height, channels } = (await base.clone().raw().toBuffer({ resolveWithObject: true })).info;
  const layers = {};
  for (const [name, sigma] of Object.entries(BLURS)) layers[name] = await base.clone().blur(sigma).raw().toBuffer();

  const found = [];
  for (const { image, background, reach, weight } of STAR_SIZES) {
    const value = (x, y) => layers[image][(y * width + x) * channels];
    const contrast = (x, y) => value(x, y) - layers[background][(y * width + x) * channels];
    const isPeak = (x, y) => {
      for (let j = -reach; j <= reach; j++) {
        for (let i = -reach; i <= reach; i++) {
          const other = value(x + i, y + j);
          if (other > value(x, y) || (other === value(x, y) && (j < 0 || (j === 0 && i < 0)))) return false;
        }
      }
      return true;
    };
    for (let y = reach; y < height - reach; y++) {
      for (let x = reach; x < width - reach; x++) {
        const peak = contrast(x, y);
        if (peak < MIN_CONTRAST || !isPeak(x, y)) continue;
        let [sum, sumX, sumY] = [0, 0, 0];
        for (let j = -reach; j <= reach; j++) {
          for (let i = -reach; i <= reach; i++) {
            const light = Math.max(0, contrast(x + i, y + j) - peak * 0.4);
            sum += light;
            sumX += light * i;
            sumY += light * j;
          }
        }
        found.push({ x: x + sumX / sum + 0.5, y: y + sumY / sum + 0.5, light: sum * weight });
      }
    }
  }
  const stars = [];
  for (const star of found.sort((a, b) => b.light - a.light)) {
    if (stars.length === MOST_STARS) break;
    if (!stars.some(({ x, y }) => Math.hypot(x - star.x, y - star.y) < APART_PX)) stars.push(star);
  }
  return { width, height, stars };
}

// ─── The sky as a flat picture ───────────────────────────────

/** Arcminutes from the centre, as in a photo with north up: x to the right (west), y down. */
export function project({ ra, dec }, centre) {
  const [a, d, d0] = [(ra - centre.ra) * RADIANS, dec * RADIANS, centre.dec * RADIANS];
  const depth = Math.sin(d0) * Math.sin(d) + Math.cos(d0) * Math.cos(d) * Math.cos(a);
  const east = (Math.cos(d) * Math.sin(a)) / depth;
  const north = (Math.cos(d0) * Math.sin(d) - Math.sin(d0) * Math.cos(d) * Math.cos(a)) / depth;
  return { x: (-east / RADIANS) * 60, y: (-north / RADIANS) * 60 };
}

export function unproject({ x, y }, centre) {
  const [east, north, d0] = [(-x / 60) * RADIANS, (-y / 60) * RADIANS, centre.dec * RADIANS];
  const rho = Math.hypot(east, north);
  if (rho === 0) return { ra: centre.ra, dec: centre.dec };
  const c = Math.atan(rho);
  const dec = Math.asin(Math.cos(c) * Math.sin(d0) + (north * Math.sin(c) * Math.cos(d0)) / rho);
  const ra = centre.ra * RADIANS + Math.atan2(east * Math.sin(c), rho * Math.cos(d0) * Math.cos(c) - north * Math.sin(d0) * Math.sin(c));
  return { ra: ((ra / RADIANS) + 360) % 360, dec: dec / RADIANS };
}

/** Nearest catalogue star within `reach`, found through a grid. */
function neighbourFinder(points, cell) {
  const grid = new Map();
  const keyOf = (x, y) => `${Math.floor(x / cell)},${Math.floor(y / cell)}`;
  for (const point of points) {
    const key = keyOf(point.x, point.y);
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(point);
  }
  return ({ x, y }, reach) => {
    let [nearest, best] = [null, reach];
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        for (const point of grid.get(keyOf(x + i * cell, y + j * cell)) ?? []) {
          const distance = Math.hypot(point.x - x, point.y - y);
          if (distance < best) [nearest, best] = [point, distance];
        }
      }
    }
    return nearest;
  };
}

// ─── Matching ────────────────────────────────────────────────

const move = ({ cos, sin, x: dx, y: dy }, { x, y }) => ({ x: cos * x - sin * y + dx, y: sin * x + cos * y + dy });
const turnBetween = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

function pairsByLength(points) {
  const pairs = [];
  points.forEach((a, i) => points.forEach((b, j) => {
    if (i !== j) pairs.push({ from: a, length: Math.hypot(b.x - a.x, b.y - a.y), angle: Math.atan2(b.y - a.y, b.x - a.x) });
  }));
  return pairs.sort((a, b) => a.length - b.length);
}

function firstLongerThan(pairs, length) {
  let [low, high] = [0, pairs.length];
  while (low < high) {
    const middle = (low + high) >> 1;
    if (pairs[middle].length < length) low = middle + 1;
    else high = middle;
  }
  return low;
}

function bestGuess(stars, catalogue, nearest, { scale, rotation, tolerance, scaleSlack, turnSlack, minLength }) {
  const catalogPairs = pairsByLength(catalogue.slice(0, CATALOGUE_STARS));
  const tested = stars.slice(0, TESTED_STARS);
  let best = { hits: 0, transform: null };
  const candidates = stars.slice(0, PHOTO_STARS);
  candidates.forEach((a, i) => candidates.slice(i + 1).forEach(b => {
    const pixels = Math.hypot(b.x - a.x, b.y - a.y);
    const length = pixels * scale;
    if (length < minLength) return;
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    for (let k = firstLongerThan(catalogPairs, length * (1 - scaleSlack)); k < catalogPairs.length && catalogPairs[k].length < length * (1 + scaleSlack); k++) {
      const pair = catalogPairs[k];
      const turn = pair.angle - angle;
      if (turnBetween(turn, rotation) > turnSlack) continue;
      const size = pair.length / pixels;
      const [cos, sin] = [Math.cos(turn) * size, Math.sin(turn) * size];
      const transform = { cos, sin, x: pair.from.x - (cos * a.x - sin * a.y), y: pair.from.y - (sin * a.x + cos * a.y) };
      const hits = tested.reduce((count, star) => count + (nearest(move(transform, star), tolerance) ? 1 : 0), 0);
      if (hits > best.hits) best = { hits, transform };
    }
  }));
  return best.transform;
}

/** Turn, scale and shift that fit the matched stars best. */
function fit(matches) {
  const mean = pick => matches.reduce((sum, match) => sum + pick(match), 0) / matches.length;
  const [px, py, sx, sy] = [mean(m => m.star.x), mean(m => m.star.y), mean(m => m.sky.x), mean(m => m.sky.y)];
  let [along, across, spread] = [0, 0, 0];
  for (const { star, sky } of matches) {
    const [u, v, x, y] = [star.x - px, star.y - py, sky.x - sx, sky.y - sy];
    along += u * x + v * y;
    across += u * y - v * x;
    spread += u * u + v * v;
  }
  const [cos, sin] = [along / spread, across / spread];
  return { cos, sin, x: sx - cos * px + sin * py, y: sy - sin * px - cos * py };
}

/**
 * @param published { ra, dec, width, north }  degrees, width in arcminutes, north = degrees left of up
 * @param catalogue [{ ra, dec }]  brightest first
 * @param slack     how far the published scale (share) and rotation (degrees) may be off
 */
export async function solvePhoto(file, published, catalogue, { scaleSlack = 0.006, turnSlack = 1, toleranceShare = 0.0012 } = {}) {
  const { width, height, stars } = await findStars(file);
  const sky = catalogue.map(star => project(star, published));
  const nearest = neighbourFinder(sky, published.width / 60);
  const tolerance = published.width * toleranceShare;

  let transform = bestGuess(stars, sky, nearest, {
    scale: published.width / width, rotation: published.north * RADIANS, tolerance,
    scaleSlack, turnSlack: turnSlack * RADIANS, minLength: published.width * MIN_PAIR_SHARE,
  });
  if (!transform) throw new Error(`No match for ${file}`);
  let matches = [];
  for (const round of FIT_ROUNDS) {
    matches = stars.flatMap(star => {
      const match = nearest(move(transform, star), tolerance * round);
      return match ? [{ star, sky: match }] : [];
    });
    if (matches.length < 4) throw new Error(`Too few stars match in ${file}`);
    transform = fit(matches);
  }
  const errors = matches.map(match => {
    const at = move(transform, match.star);
    return (at.x - match.sky.x) ** 2 + (at.y - match.sky.y) ** 2;
  });
  const scale = Math.hypot(transform.cos, transform.sin);
  return {
    ...unproject(move(transform, { x: width / 2, y: height / 2 }), published),
    width: width * scale,
    height: height * scale,
    north: Math.atan2(transform.sin, transform.cos) / RADIANS,
    stars: matches.length,
    errorArcsec: Math.sqrt(errors.reduce((sum, e) => sum + e, 0) / errors.length) * 60,
  };
}
