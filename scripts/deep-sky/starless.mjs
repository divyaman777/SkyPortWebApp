/**
 * Takes the stars out of a photo, so that the gas and the stars can each be put
 * at their own depth. Only what looks like a star goes: a point that is brighter
 * than everything around it. Filaments and rims stay.
 */

const CORE_REACH = 3; // px a star may lie from its catalogue place
const MIN_CONTRAST = 5; // of 255
const LARGEST_HALO = 90; // px
const RING_SAMPLES = 48;
const SPIKE_ANGLES = 180;
const OVEREXPOSED = 235; // of 255
const LOOSE_HALO = 3; // px, for points that are not in the catalogue
const BRIGHTEST = 4;
const [COMPARED, SPARE] = [12, 1.25]; // stars of like brightness on either side, and room above their usual size

const LUMINANCE = [0.2126, 0.7152, 0.0722];

export class Picture {
  /** @param data Float32Array of width × height × 3 */
  constructor(data, width, height) {
    Object.assign(this, { data, width, height });
  }
  static from(bytes, width, height) {
    return new Picture(Float32Array.from(bytes), width, height);
  }
  clone() { return new Picture(this.data.slice(), this.width, this.height); }
  at(x, y, channel) {
    const [i, j] = [Math.min(this.width - 1, Math.max(0, x)), Math.min(this.height - 1, Math.max(0, y))];
    return this.data[(j * this.width + i) * 3 + channel];
  }
  light(x, y) { return LUMINANCE.reduce((sum, share, c) => sum + share * this.at(x, y, c), 0); }
}

const median = values => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[sorted.length >> 1];
};

/** Median colour of the ring at each distance: what is round belongs to the star. */
function rings(picture, x, y, reach) {
  return Array.from({ length: reach + 1 }, (_, r) => {
    const samples = r === 0 ? 1 : Math.min(RING_SAMPLES, 6 * r);
    const points = Array.from({ length: samples }, (_, k) => {
      const angle = (2 * Math.PI * k) / samples;
      return [Math.round(x + r * Math.cos(angle)), Math.round(y + r * Math.sin(angle))];
    });
    return [0, 1, 2].map(c => median(points.map(([i, j]) => picture.at(i, j, c))));
  });
}
const lightOf = colour => LUMINANCE.reduce((sum, share, c) => sum + share * colour[c], 0);

/** Where the glow around a star has faded into its surroundings. */
function haloEdge(profile) {
  const light = profile.map(lightOf);
  const peak = light[0] - Math.min(...light.slice(1, 12));
  // An overexposed star is a flat disc at first
  const overexposed = light[0] > OVEREXPOSED ? Math.max(1, light.findIndex(value => value < light[0] * 0.75)) : 1;
  for (let r = overexposed; r < light.length - 4; r++) {
    const ahead = Math.min(...light.slice(r + 1, r + 5));
    if (light[r] - ahead < Math.max(0.8, peak * 0.012)) return r;
  }
  return light.length - 4;
}

/**
 * How large each star may look. Stars of one brightness look alike in one photo;
 * a halo much larger than theirs is the nebula's own glow.
 */
function halosByBrightness(picture, stars) {
  const own = stars.map(({ x, y }) => haloEdge(rings(picture, x, y, LARGEST_HALO)));
  return own.map((_, k) => {
    if (k < BRIGHTEST) return Math.max(2, own[k]); // too few like them to compare
    const alike = own.slice(Math.max(0, k - COMPARED), k + COMPARED + 1).sort((a, b) => a - b);
    return Math.max(2, Math.ceil(alike[Math.floor(alike.length * 0.4)] * SPARE));
  });
}

/** Marks the spikes that the telescope puts on bright stars. */
function markSpikes(picture, mask, x, y, from, reach) {
  const sample = (angle, r) => picture.light(Math.round(x + r * Math.cos(angle)), Math.round(y + r * Math.sin(angle)));
  const step = (2 * Math.PI) / SPIKE_ANGLES;
  for (let k = 0; k < SPIKE_ANGLES; k++) {
    const angle = k * step;
    const aside = 3.2 * step;
    let length = 0;
    for (let r = Math.max(3, from * 0.6); r < reach; r++) {
      const excess = sample(angle, r) - Math.max(sample(angle - aside, r), sample(angle + aside, r));
      if (excess > 4) length = r;
      else if (r - length > 6 && length > 0) break;
    }
    if (length < from * 1.15) continue;
    for (let r = 0; r <= length + 2; r += 0.5) {
      for (const side of [-1.5, -0.75, 0, 0.75, 1.5]) {
        const [i, j] = [Math.round(x + r * Math.cos(angle) - side * Math.sin(angle)), Math.round(y + r * Math.sin(angle) + side * Math.cos(angle))];
        if (i >= 0 && j >= 0 && i < picture.width && j < picture.height) mask[j * picture.width + i] = 1;
      }
    }
  }
}

function markDisc(mask, width, height, x, y, radius) {
  const reach = Math.ceil(radius);
  for (let j = -reach; j <= reach; j++) {
    for (let i = -reach; i <= reach; i++) {
      if (Math.hypot(i, j) > radius || x + i < 0 || y + j < 0 || x + i >= width || y + j >= height) continue;
      mask[(y + j) * width + x + i] = 1;
    }
  }
}

/** Fills the marked pixels from what surrounds them, coarse to fine. */
function fill(picture, mask) {
  const levels = [{ data: picture.data.slice(), weight: Float32Array.from(mask, m => (m ? 0 : 1)), width: picture.width, height: picture.height }];
  while (Math.min(levels.at(-1).width, levels.at(-1).height) > 4) {
    const { data, weight, width, height } = levels.at(-1);
    const next = { width: (width + 1) >> 1, height: (height + 1) >> 1 };
    next.data = new Float32Array(next.width * next.height * 3);
    next.weight = new Float32Array(next.width * next.height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const [from, to] = [y * width + x, (y >> 1) * next.width + (x >> 1)];
        next.weight[to] += weight[from];
        for (let c = 0; c < 3; c++) next.data[to * 3 + c] += data[from * 3 + c] * weight[from];
      }
    }
    for (let i = 0; i < next.weight.length; i++) {
      if (next.weight[i] === 0) continue;
      for (let c = 0; c < 3; c++) next.data[i * 3 + c] /= next.weight[i];
      next.weight[i] = Math.min(1, next.weight[i]);
    }
    levels.push(next);
  }
  for (let level = levels.length - 2; level >= 0; level--) {
    const [fine, coarse] = [levels[level], levels[level + 1]];
    for (let y = 0; y < fine.height; y++) {
      for (let x = 0; x < fine.width; x++) {
        const i = y * fine.width + x;
        if (fine.weight[i] >= 1) continue;
        const [fx, fy] = [Math.max(0, x / 2 - 0.25), Math.max(0, y / 2 - 0.25)];
        const [x0, y0] = [Math.floor(fx), Math.floor(fy)];
        const [x1, y1] = [Math.min(coarse.width - 1, x0 + 1), Math.min(coarse.height - 1, y0 + 1)];
        for (let c = 0; c < 3; c++) {
          const get = (a, b) => coarse.data[(b * coarse.width + a) * 3 + c];
          const smooth = (get(x0, y0) * (x1 - fx || 1) + get(x1, y0) * (fx - x0)) * (y1 - fy || 1) + (get(x0, y1) * (x1 - fx || 1) + get(x1, y1) * (fx - x0)) * (fy - y0);
          fine.data[i * 3 + c] = fine.data[i * 3 + c] * fine.weight[i] + smooth * (1 - fine.weight[i]);
        }
      }
    }
  }
  picture.data.set(levels[0].data);
  // Even out the seams
  for (let pass = 0; pass < 12; pass++) {
    for (let y = 1; y < picture.height - 1; y++) {
      for (let x = 1; x < picture.width - 1; x++) {
        const i = y * picture.width + x;
        if (!mask[i]) continue;
        for (let c = 0; c < 3; c++) {
          const at = i * 3 + c;
          picture.data[at] = (picture.data[at - 3] + picture.data[at + 3] + picture.data[at - picture.width * 3] + picture.data[at + picture.width * 3]) / 4;
        }
      }
    }
  }
}

/** Points that no filament runs through: brighter than all of the ring around them. */
function* loosePoints(picture) {
  const reach = 4;
  const ring = Array.from({ length: 16 }, (_, k) => [Math.round(reach * Math.cos((k * Math.PI) / 8)), Math.round(reach * Math.sin((k * Math.PI) / 8))]);
  for (let y = reach; y < picture.height - reach; y++) {
    for (let x = reach; x < picture.width - reach; x++) {
      const light = picture.light(x, y);
      if (light < picture.light(x - 1, y) || light < picture.light(x + 1, y) || light < picture.light(x, y - 1) || light < picture.light(x, y + 1)) continue;
      const around = Math.max(...ring.map(([i, j]) => picture.light(x + i, y + j)));
      if (light - around > MIN_CONTRAST + around * 0.03) yield { x, y };
    }
  }
}

/**
 * @param stars [{ x, y, ... }] in pixels, brightest first
 * @returns {{ gas: Picture, stars: object[] }} the stars found in the photo, with `colour` = light taken out, per channel
 */
export function removeStars(original, stars) {
  const gas = original.clone();
  const { width, height } = gas;
  const mask = new Uint8Array(width * height);
  const seen = [];

  const take = (star, x, y, largest) => {
    const profile = rings(gas, x, y, largest + 5);
    const edge = Math.min(largest, haloEdge(profile));
    const contrast = lightOf(profile[0]) - lightOf(profile[edge]);
    if (contrast < MIN_CONTRAST) return;
    const rim = profile[edge];
    // The round glow goes; the nebula under it stays
    for (let j = -edge; j <= edge; j++) {
      for (let i = -edge; i <= edge; i++) {
        const r = Math.hypot(i, j);
        if (r >= edge || x + i < 0 || y + j < 0 || x + i >= width || y + j >= height) continue;
        const [inner, share] = [Math.floor(r), r % 1];
        for (let c = 0; c < 3; c++) {
          const glow = profile[inner][c] * (1 - share) + profile[inner + 1][c] * share - rim[c];
          const at = ((y + j) * width + x + i) * 3 + c;
          gas.data[at] = Math.max(0, gas.data[at] - Math.max(0, glow));
        }
      }
    }
    const steep = profile.findIndex((colour, r) => r > 0 && lightOf(colour) - lightOf(rim) < contrast * 0.12);
    markDisc(mask, width, height, x, y, Math.max(1.6, (steep < 0 ? edge : steep) + 1));
    if (contrast > 90 && edge > 7) markSpikes(original, mask, x, y, edge, edge * 4);
    seen.push({ ...star, x, y, edge });
  };

  const placed = stars.flatMap(star => {
    const [x0, y0] = [Math.round(star.x), Math.round(star.y)];
    if (x0 < 1 || y0 < 1 || x0 >= width - 1 || y0 >= height - 1) return [];
    let [x, y] = [x0, y0];
    for (let j = -CORE_REACH; j <= CORE_REACH; j++) {
      for (let i = -CORE_REACH; i <= CORE_REACH; i++) if (gas.light(x0 + i, y0 + j) > gas.light(x, y)) [x, y] = [x0 + i, y0 + j];
    }
    return [{ star, x, y }];
  });
  const halos = halosByBrightness(gas, placed);
  placed.forEach(({ star, x, y }, k) => take(star, x, y, halos[k]));
  for (const { x, y } of loosePoints(gas)) if (!mask[y * width + x]) take({}, x, y, LOOSE_HALO);
  fill(gas, mask);

  for (const star of seen) {
    star.colour = [0, 0, 0];
    const reach = Math.min(star.edge, 24);
    for (let j = -reach; j <= reach; j++) {
      for (let i = -reach; i <= reach; i++) {
        if (Math.hypot(i, j) > reach) continue;
        for (let c = 0; c < 3; c++) star.colour[c] += Math.max(0, original.at(star.x + i, star.y + j, c) - gas.at(star.x + i, star.y + j, c)) / 255;
      }
    }
  }
  return { gas, stars: seen };
}
