/**
 * Takes the dishes that a 3D model stands for out of an aerial photo, with
 * their shadows. Otherwise each would be seen twice: once standing, once lying
 * flat on the ground. The gap is filled from the ground beside it, blended so
 * that the colours meet along the rim (Pérez et al. 2003, "Poisson image editing").
 */

const DISC = 1.18;           // radii always covered
const REACH = 3.3;           // radii searched for the rim and the shadow
const SMALLEST_PIXELS = 4;
const [SHADOW, GLARE] = [0.52, 1.5]; // share of the ground's usual brightness
const GROW = 3;
const DIRECTIONS = 24;
const ROUNDS = 900;
const PULL = 1.9;            // over-relaxation

const brightness = (data, k) => 0.2126 * data[k] + 0.7152 * data[k + 1] + 0.0722 * data[k + 2];
const median = values => values.sort((a, b) => a - b)[values.length >> 1] ?? 0;

/** The disc, and whatever hangs on to it that is much darker or lighter than the ground around. */
function maskOf(photo, disc, half) {
  const side = half * 2 + 1;
  const [left, top] = [Math.round(disc.x) - half, Math.round(disc.y) - half];
  const isInside = (x, y) => x >= 0 && y >= 0 && x < photo.pixels && y < photo.pixels;
  const at = (column, row) => brightness(photo.data, ((top + row) * photo.pixels + left + column) * 3);
  const ring = [];
  for (let row = 0; row < side; row += 2) {
    for (let column = 0; column < side; column += 2) {
      if (Math.hypot(column - half, row - half) > disc.radius * 1.6 && isInside(left + column, top + row)) ring.push(at(column, row));
    }
  }
  const usual = median(ring);
  const mask = new Uint8Array(side * side);
  const open = [];
  const add = (column, row) => {
    if (column < 1 || row < 1 || column >= side - 1 || row >= side - 1 || mask[row * side + column] || !isInside(left + column, top + row)) return;
    const away = Math.hypot(column - half, row - half);
    const light = at(column, row);
    const isPart = away < disc.radius * DISC || (away < disc.radius * REACH && light < usual * SHADOW) || (away < disc.radius * 1.7 && light > usual * GLARE);
    if (!isPart) return;
    mask[row * side + column] = 1;
    open.push([column, row]);
  };
  add(half, half);
  while (open.length > 0) {
    const [column, row] = open.pop();
    add(column + 1, row);
    add(column - 1, row);
    add(column, row + 1);
    add(column, row - 1);
  }
  let grown = mask;
  for (let round = 0; round < GROW; round++) {
    const next = grown.slice();
    for (let k = side; k < side * (side - 1); k++) if (grown[k - 1] || grown[k + 1] || grown[k - side] || grown[k + side]) next[k] = 1;
    grown = next;
  }
  return { mask: grown, side, left, top };
}

/** Where to copy ground from: the shift whose ground is free and best matches the rim. */
function findPatch(photo, patch, busy, radius) {
  const { mask, side, left, top } = patch;
  const { pixels, data } = photo;
  const inside = [];
  for (let k = 0; k < mask.length; k++) if (mask[k]) inside.push([left + (k % side), top + Math.floor(k / side), k]);
  const rim = inside.filter(([, , k]) => !mask[k - 1] || !mask[k + 1] || !mask[k - side] || !mask[k + side]);
  let best = null;
  for (const distance of [2.6, 3.4, 4.4]) {
    for (let turn = 0; turn < DIRECTIONS; turn++) {
      const angle = (turn / DIRECTIONS) * 2 * Math.PI;
      const [dx, dy] = [Math.round(Math.cos(angle) * distance * radius), Math.round(Math.sin(angle) * distance * radius)];
      const isFree = inside.every(([x, y]) => {
        const [u, v] = [x + dx, y + dy];
        return u >= 0 && v >= 0 && u < pixels && v < pixels && !busy[v * pixels + u];
      });
      if (!isFree) continue;
      let off = 0;
      for (const [x, y] of rim) {
        const [here, there] = [(y * pixels + x) * 3, ((y + dy) * pixels + x + dx) * 3];
        for (let c = 0; c < 3; c++) off += Math.abs(data[here + c] - data[there + c]);
      }
      const light = inside.filter((_, k) => k % 7 === 0).map(([x, y]) => brightness(data, ((y + dy) * pixels + x + dx) * 3));
      const usual = median(light.slice());
      const spread = light.reduce((sum, value) => sum + Math.abs(value - usual), 0) / light.length;
      const score = off / rim.length + spread * 4;
      if (!best || score < best.score) best = { dx, dy, score };
    }
  }
  return best;
}

function blend(photo, { mask, side, left, top }, { dx, dy }) {
  const { pixels, data } = photo;
  for (let c = 0; c < 3; c++) {
    const difference = new Float32Array(mask.length);
    for (let k = 0; k < mask.length; k++) {
      const [x, y] = [left + (k % side), top + Math.floor(k / side)];
      const [u, v] = [x + dx, y + dy];
      if (mask[k] || x < 0 || y < 0 || x >= pixels || y >= pixels || u < 0 || v < 0 || u >= pixels || v >= pixels) continue;
      difference[k] = data[(y * pixels + x) * 3 + c] - data[(v * pixels + u) * 3 + c];
    }
    for (let round = 0; round < ROUNDS; round++) {
      for (let k = 0; k < mask.length; k++) {
        if (mask[k]) difference[k] += PULL * ((difference[k - 1] + difference[k + 1] + difference[k - side] + difference[k + side]) / 4 - difference[k]);
      }
    }
    for (let k = 0; k < mask.length; k++) {
      if (!mask[k]) continue;
      const [x, y] = [left + (k % side), top + Math.floor(k / side)];
      data[(y * pixels + x) * 3 + c] = Math.max(0, Math.min(255, Math.round(data[((y + dy) * pixels + x + dx) * 3 + c] + difference[k])));
    }
  }
}

/** @param dishes [{ at: [east, north], radius }] in metres. */
export function paintOutDishes(photo, square, dishes) {
  const perMetre = photo.pixels / square.size;
  const discs = dishes.map(({ at: [east, north], radius }) => ({
    x: (east - square.east + square.size / 2) * perMetre, y: (square.north + square.size / 2 - north) * perMetre, radius: radius * perMetre,
  })).filter(({ x, y, radius }) => radius >= SMALLEST_PIXELS && x > 0 && y > 0 && x < photo.pixels && y < photo.pixels);
  if (discs.length === 0) return photo;

  const patches = discs.map(disc => maskOf(photo, disc, Math.ceil(disc.radius * REACH) + GROW + 2));
  const busy = new Uint8Array(photo.pixels * photo.pixels);
  for (const { mask, side, left, top } of patches) {
    for (let k = 0; k < mask.length; k++) {
      const [x, y] = [left + (k % side), top + Math.floor(k / side)];
      if (mask[k] && x >= 0 && y >= 0 && x < photo.pixels && y < photo.pixels) busy[y * photo.pixels + x] = 1;
    }
  }
  const cleaned = { ...photo, data: Buffer.from(photo.data) };
  patches.forEach((patch, k) => {
    const source = findPatch(cleaned, patch, busy, discs[k].radius);
    if (source) blend(cleaned, patch, source);
  });
  return cleaned;
}
