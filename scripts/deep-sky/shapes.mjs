/**
 * How deep things in the deep sky are, and where: ways to say it.
 *
 * Every function here gives, for a direction on the photo, where the light comes
 * from along the line of sight. Lengths are in half photo widths; x to the
 * right, y up, z towards Earth.
 *
 * @typedef {object} Depth
 * @property {number} front      middle of the nearer sheet of gas
 * @property {number} back       middle of the farther one
 * @property {number} share      share of the light in the nearer one
 * @property {number} haze       half depth of the smooth glow around them
 * @property {number} dust       place of the dark clouds
 * @property {number} darkness   how much of the photo's darkness there is dust, 0 to 1
 */

const RADIANS = Math.PI / 180;
const clamp = (x, low, high) => Math.min(high, Math.max(low, x));
export const smoothstep = (from, to, x) => { const k = clamp((x - from) / (to - from), 0, 1); return k * k * (3 - 2 * k); };
export const mix = (a, b, k) => a + (b - a) * k;

/**
 * A hollow ellipsoid: two sheets, front and back, that meet at the rim.
 * @param axes  half axes: two across the line of sight and one along it, before tilting
 * @param turn  degrees that the first axis is turned anticlockwise from "right"
 * @param tilt  degrees that the long axis leans from the line of sight, towards `turn`
 * @param share of the light on the near side: a number, or what `patches` gives
 */
export function shell({ centre = [0, 0], axes: [a, b, c], turn = 0, tilt = 0, haze = 0.1, share = 0.5 }) {
  const [ct, st, cl, sl] = [Math.cos(turn * RADIANS), Math.sin(turn * RADIANS), Math.cos(tilt * RADIANS), Math.sin(tilt * RADIANS)];
  const shareAt = typeof share === 'function' ? share : () => share;
  return ({ x, y }) => {
    const [dx, dy] = [x - centre[0], y - centre[1]];
    const [u, v] = [dx * ct + dy * st, -dx * st + dy * ct];
    // Points u' = u cos l - z sin l, w = u sin l + z cos l on the ellipsoid: a quadratic in z
    const A = (sl / a) ** 2 + (cl / c) ** 2;
    const B = 2 * u * sl * cl * (1 / c ** 2 - 1 / a ** 2);
    const C = (u * cl / a) ** 2 + (u * sl / c) ** 2 + (v / b) ** 2 - 1;
    const inside = B * B - 4 * A * C;
    const middle = -B / (2 * A);
    const half = inside > 0 ? Math.sqrt(inside) / (2 * A) : 0;
    const full = 1 / Math.sqrt(A);
    // Seen edge-on, a sheet is deeper than it is thick
    const slant = clamp(half / full, 0.12, 1);
    return { front: middle + half, back: middle - half, share: shareAt({ x, y }), haze: Math.min(0.5 * full, haze / slant) };
  };
}

/** By chance, but always the same: a value from 0 to 1 that changes over about this size. */
function chanceMap({ size, seed }) {
  const chance = (i, j) => { const x = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453; return x - Math.floor(x); };
  return ({ x, y }) => {
    const [i, j] = [Math.floor(x / size), Math.floor(y / size)];
    const [u, v] = [smoothstep(0, 1, x / size - i), smoothstep(0, 1, y / size - j)];
    return mix(mix(chance(i, j), chance(i + 1, j), u), mix(chance(i, j + 1), chance(i + 1, j + 1), u), v);
  };
}

/** Patches that belong to the near side, the others to the far one: a share for `shell`. */
export function patches(kind) {
  const value = chanceMap(kind);
  return point => mix(0.06, 0.94, smoothstep(0.42, 0.58, value(point)));
}

/** Its small features stand anywhere in it, not all in the middle. */
export function scattered(depth, kind) {
  const value = chanceMap(kind);
  return point => { const found = depth(point); return { ...found, front: found.front + (value(point) - 0.5) * 2 * found.haze }; };
}

/** A round shell with a hollow in its middle. */
export const thickShell = ({ centre, inner, outer }) => ({ x, y }) => {
  const aside = Math.hypot(x - centre[0], y - centre[1]);
  const depthOf = radius => Math.sqrt(Math.max(0, radius * radius - aside * aside));
  const [near, far] = [depthOf(inner), depthOf(outer)];
  return { front: far * 0.97, back: -far * 0.97, share: 0.5, haze: Math.max(0.06, (far - near) * 0.7) };
};

/** A flat, tilted layer. `slope`: rise towards Earth per unit to the right and up. */
export const layer = ({ at = 0, slope = [0, 0], haze }) => ({ x, y }) => {
  const z = at + slope[0] * x + slope[1] * y;
  return { front: z, back: z, share: 1, haze };
};

/**
 * The glowing skin of a cloud, lit by a star in front of it (Wen & O'Dell 1995):
 * gas shines by how much of the star's light falls on it, so its brightness
 * tells how far behind the star it lies.
 *
 * @param star  where the star is on the photo
 * @param gap   how far the skin lies behind the star, straight behind it
 * @param deepest, nearest  limits to what brightness alone may say
 */
export const litSkin = ({ star, gap, deepest = 0.5, nearest = 0.25, at = 0, haze }) => ({ x, y, light, brightest }) => {
  const aside = Math.hypot(x - star[0], y - star[1]);
  const squared = (gap * gap * brightest) / Math.max(light, brightest * 1e-3) - aside * aside;
  const behind = squared > 0 ? Math.sqrt(squared) : -0.6 * Math.sqrt(-squared);
  // Faint gas may be thin as well as far: brightness says less and less there
  const z = at - (behind > 0 ? deepest * Math.tanh(behind / deepest) : Math.max(behind, -nearest));
  return { front: z, back: z, share: 1, haze };
};

export const withDust = (depth, dust) => point => {
  const found = depth(point);
  return { ...found, ...(typeof dust === 'function' ? dust(point, found) : { dust: found.front + dust, darkness: 1 }) };
};

/**
 * The disc of a galaxy, seen at an angle, with a round bulge in its middle.
 * @param lean       degrees between the disc and the plane of the sky: 0 = seen from above, 90 = from the side
 * @param long       degrees anticlockwise from "right" of its longest direction
 * @param nearSide   1 if the side left of `long` is nearer to Earth, -1 if the other one is
 * @param thickness  half thickness of the disc
 * @param bulge      radius of the bulge
 */
export function disc({ centre = [0, 0], lean, long, nearSide = 1, thickness = 0.015, bulge = 0.1 }) {
  const [c, s, steep] = [Math.cos(long * RADIANS), Math.sin(long * RADIANS), Math.tan(lean * RADIANS) * nearSide];
  return ({ x, y }) => {
    const [dx, dy] = [x - centre[0], y - centre[1]];
    const aside = -dx * s + dy * c;
    const inBulge = Math.exp(-(dx * dx + dy * dy) / (bulge * bulge));
    const z = aside * steep;
    // In the bulge light comes from a ball, not from the disc's plane
    return { front: z * (1 - 0.85 * inBulge), back: z, share: 1, haze: thickness / Math.cos(lean * RADIANS) + bulge * 0.7 * inBulge };
  };
}

/**
 * Something else in the photo that lies elsewhere in depth: it goes on the second sheet.
 * @param own  its own depth, if it is not a ball of depth `haze` at `at`
 */
export const withCompanion = (depth, { centre, axes: [a, b], turn = 0, at, haze, own = () => ({ front: at, haze }) }) => {
  const [c, s] = [Math.cos(turn * RADIANS), Math.sin(turn * RADIANS)];
  return point => {
    const found = depth(point);
    const [dx, dy] = [point.x - centre[0], point.y - centre[1]];
    const inside = 1 - smoothstep(0.85, 1.15, Math.hypot((dx * c + dy * s) / a, (-dx * s + dy * c) / b));
    if (inside === 0) return found;
    const companion = own(point);
    return { ...found, back: companion.front, share: found.share * (1 - inside), haze: mix(found.haze, companion.haze, inside) };
  };
};

/**
 * A ball of light with no surface, such as a crowd of stars. Most of the light in
 * any direction comes from where that direction passes closest to the middle, so
 * it is spread about as deep as it is far aside.
 * @param core  size of the bright middle
 */
export const ball = ({ centre = [0, 0], radius, core }) => ({ x, y }) => {
  const aside = Math.hypot(x - centre[0], y - centre[1]);
  const edge = Math.sqrt(Math.max(0, radius * radius - aside * aside));
  return { front: 0, back: 0, share: 1, haze: Math.min(Math.max(edge, 0.15 * radius), 0.9 * Math.hypot(core, aside)) };
};

/** A ball that is longer or shorter along the line of sight than it is wide. */
export const egg = ({ centre, radius, core, depth }) => {
  const round = ball({ centre, radius, core });
  return point => { const found = round(point); return { ...found, haze: (found.haze * depth) / radius }; };
};

/** Coordinates in a tilted disc: along its long axis, to the left of that, and depth. */
const inPlane = ({ centre, lean, long, nearSide }) => {
  const [c, s, flat, steep] = [Math.cos(long * RADIANS), Math.sin(long * RADIANS), Math.cos(lean * RADIANS), Math.tan(lean * RADIANS) * nearSide];
  return ({ x, y }) => {
    const [dx, dy] = [x - centre[0], y - centre[1]];
    const aside = -dx * s + dy * c;
    return { radius: Math.hypot(dx * c + dy * s, aside / Math.max(Math.abs(flat), 0.02)), z: aside * steep };
  };
};

/** A galaxy seen almost edge-on: the light beside its narrow disc belongs to the round halo around it. */
export function discInHalo({ radius, thickness, halo, ...plane }) {
  const [placeOn, haloAt] = [inPlane(plane), ball({ centre: plane.centre, ...halo })];
  return point => {
    const { radius: out, z } = placeOn(point);
    const inside = 1 - smoothstep(0.9, 1.25, out / radius);
    const depth = clamp(z, -radius, radius);
    // Only dust in front of the stars makes a shadow
    return { front: depth * inside, back: 0, share: 1, haze: mix(haloAt(point).haze, thickness * 2, inside), dust: Math.max(depth, thickness), darkness: inside };
  };
}

/** Dust in rings of different tilts, for `withDust`. Each ring: radius, tilt, long axis. */
export function tiltedRings({ centre, direction, kiloparsec, rings }) {
  const placed = rings.map(([radius, lean, longAxis]) => ({ radius: radius * kiloparsec, placeOn: inPlane({ centre, lean, long: direction(longAxis), nearSide: 1 }) }));
  const widest = Math.max(...placed.map(({ radius }) => radius));
  const reach = 0.15 * kiloparsec;
  return point => {
    let [sum, total] = [reach * 1e-4, 1e-4];
    for (const { radius, placeOn } of placed) {
      const { radius: out, z } = placeOn(point);
      if (z <= 0) continue; // what lies behind the stars casts no shadow on them
      const weight = Math.exp(-Math.abs(out - radius) / reach);
      sum += weight * Math.min(z, radius);
      total += weight;
    }
    return { dust: sum / total, darkness: 1 - smoothstep(1, 1.4, Math.hypot(point.x - centre[0], point.y - centre[1]) / widest) };
  };
}

/** Two thick rings around the same star at different tilts; `radius` is their outer edge. */
export function twoRings({ centre, inner, outer, haze }) {
  const [onInner, onOuter] = [inner, outer].map(ring => inPlane({ centre, ...ring }));
  return point => {
    const [near, wide] = [onInner(point), onOuter(point)];
    const inInner = 1 - smoothstep(0.92, 1.12, near.radius / inner.radius) + 1e-3;
    const inOuter = Math.exp(-(((wide.radius / outer.radius - 0.9) / 0.16) ** 2)) * (1 - 0.6 * inInner);
    const beyond = 1 - smoothstep(1.05, 1.6, wide.radius / outer.radius);
    return { front: near.z * beyond, back: wide.z * beyond, share: inInner / (inInner + inOuter), haze };
  };
}

/**
 * Depth of a star in a round cluster whose stars thin out as (1 + r²/core²)^(-5/2)
 * (Plummer 1911): given how far aside it is, chance decides how deep.
 * @param flatness  its depth compared to its width
 */
export function depthInCluster({ centre = [0, 0], core, edge, flatness = 1 }) {
  return ({ x, y }, random) => {
    const aside = Math.hypot(x - centre[0], y - centre[1]);
    const width = Math.sqrt(core * core + aside * aside);
    const deepest = Math.sqrt(Math.max(0, edge * edge - aside * aside));
    // Share of the light within t = z / width: (3t + 2t³) / (2 (1 + t²)^(3/2)); solved by halving
    const shareWithin = t => (3 * t + 2 * t ** 3) / (2 * (1 + t * t) ** 1.5);
    const wanted = random() * shareWithin(deepest / width);
    let [low, high] = [0, deepest / width];
    for (let k = 0; k < 24; k++) {
      const middle = (low + high) / 2;
      if (shareWithin(middle) < wanted) low = middle; else high = middle;
    }
    return (random() < 0.5 ? -1 : 1) * low * width * flatness;
  };
}
