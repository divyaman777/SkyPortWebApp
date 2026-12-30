/**
 * daylight.ts
 *
 * The colour of the clear sky for any height of the Sun, worked out from how air
 * scatters sunlight: blue by day, orange low down at sunset, and the deep blue of
 * dusk, which comes from ozone. After Hillaire, "A Scalable and Production Ready
 * Sky and Atmosphere Rendering Technique" (2020).
 */

const GROUND = 6371; // km from the middle of the Earth
const TOP = 6471;

/** For red, green and blue light, per km at sea level. */
const RAYLEIGH = [5.802e-3, 13.558e-3, 33.1e-3];
const HAZE = 3.996e-3;
const HAZE_SWALLOWED = 0.44e-3;
const OZONE = [0.65e-3, 1.881e-3, 0.085e-3];
const [AIR_HEIGHT, HAZE_HEIGHT] = [8, 1.2]; // km in which they thin out to a third
const [OZONE_AT, OZONE_HALF] = [25, 15];
const FORWARD = 0.8; // how strongly haze throws light onwards
/** Light that has been scattered more than once, as a share of what one more scattering gives. */
const SCATTERED_AGAIN = 0.045;

type Colour = [number, number, number];

const airAt = (height: number) => Math.exp(-height / AIR_HEIGHT);
const hazeAt = (height: number) => Math.exp(-height / HAZE_HEIGHT);
const ozoneAt = (height: number) => Math.max(0, 1 - Math.abs(height - OZONE_AT) / OZONE_HALF);

/** How far it is to a sphere from inside or outside, along a ray that rises with `sine`; negative if it misses. */
function reach(radius: number, sine: number, sphere: number, isNear = false): number {
  const discriminant = radius * radius * (sine * sine - 1) + sphere * sphere;
  if (discriminant < 0) return -1;
  return -radius * sine + (isNear ? -1 : 1) * Math.sqrt(discriminant);
}

const THROUGH_STEPS = 24;

/** The share of sunlight that comes through the air down to a height, for each colour. */
function through(radius: number, sine: number): Colour {
  if (sine < 0 && reach(radius, sine, GROUND, true) > 0) return [0, 0, 0];
  const step = reach(radius, sine, TOP) / THROUGH_STEPS;
  let [air, haze, ozone] = [0, 0, 0];
  for (let k = 0; k < THROUGH_STEPS; k++) {
    const t = (k + 0.5) * step;
    const height = Math.sqrt(radius * radius + t * t + 2 * radius * t * sine) - GROUND;
    air += airAt(height) * step;
    haze += hazeAt(height) * step;
    ozone += ozoneAt(height) * step;
  }
  return RAYLEIGH.map((r, c) => Math.exp(-(r * air + (HAZE + HAZE_SWALLOWED) * haze + OZONE[c] * ozone))) as Colour;
}

const STEPS = 18;

/** Light from one direction of the sky, for a Sun of strength 1. Angles in radians. */
export function skyLight(elevation: number, fromSun: number, sunElevation: number): Colour {
  const start = GROUND + 0.05;
  const sine = Math.sin(Math.max(elevation, 0.002));
  const [cos, sunSine, sunCos] = [Math.sqrt(1 - sine * sine), Math.sin(sunElevation), Math.cos(sunElevation)];
  const towardsSun = sine * sunSine + cos * sunCos * Math.cos(fromSun);
  const airPhase = (3 / (16 * Math.PI)) * (1 + towardsSun ** 2);
  const g2 = FORWARD ** 2;
  const hazePhase = ((3 / (8 * Math.PI)) * (1 - g2) * (1 + towardsSun ** 2)) / ((2 + g2) * (1 + g2 - 2 * FORWARD * towardsSun) ** 1.5);

  const whole = reach(start, sine, TOP);
  const light: Colour = [0, 0, 0];
  let [air, haze, ozone] = [0, 0, 0];
  let before = 0;
  for (let k = 1; k <= STEPS; k++) {
    const t = whole * (k / STEPS) ** 2; // closer together where the air is thick
    const [middle, step] = [(before + t) / 2, t - before];
    before = t;
    // The spot on the ray, in the plane through it and the Sun
    const [up, along] = [start + middle * sine, middle * cos];
    const radius = Math.hypot(up, along);
    const height = radius - GROUND;
    const sunThere = (up * sunSine + along * Math.cos(fromSun) * sunCos) / radius;
    const [airHere, hazeHere, ozoneHere] = [airAt(height) * step, hazeAt(height) * step, ozoneAt(height) * step];
    air += airHere / 2;
    haze += hazeHere / 2;
    ozone += ozoneHere / 2;
    const direct = through(radius, sunThere);
    const around = through(radius, Math.max(sunThere, 0.03));
    const fades = Math.min(1, Math.max(0, 1 + sunThere / 0.22)); // the glow of the sky itself goes out after the Sun
    for (let c = 0; c < 3; c++) {
      const arrives = Math.exp(-(RAYLEIGH[c] * air + (HAZE + HAZE_SWALLOWED) * haze + OZONE[c] * ozone));
      const scattered = RAYLEIGH[c] * airHere * airPhase + HAZE * hazeHere * hazePhase;
      const again = (RAYLEIGH[c] * airHere + HAZE * hazeHere) * SCATTERED_AGAIN * fades * fades;
      light[c] += arrives * (scattered * direct[c] + again * around[c]);
    }
    air += airHere / 2;
    haze += hazeHere / 2;
    ozone += ozoneHere / 2;
  }
  return light;
}

export const MAP_SIZE = 40;

/** Where in the map a height above the horizon is kept: finest near the horizon, where the colours change. */
export const rowOf = (elevation: number): number => Math.sqrt(Math.max(0, elevation) / (Math.PI / 2));

export interface SkyMap {
  /** RGBA for each way from the Sun (0 to 180 degrees) and, row by row, each height. */
  light: Float32Array;
  /** Of the whole sky. */
  average: number;
}

/** The whole sky for one height of the Sun, in radians. */
export function mapSky(sunElevation: number): SkyMap {
  const light = new Float32Array(MAP_SIZE * MAP_SIZE * 4);
  let [sum, weights] = [0, 0];
  for (let row = 0; row < MAP_SIZE; row++) {
    const elevation = (row / (MAP_SIZE - 1)) ** 2 * (Math.PI / 2);
    for (let column = 0; column < MAP_SIZE; column++) {
      const colour = skyLight(elevation, (column / (MAP_SIZE - 1)) * Math.PI, sunElevation);
      light.set([...colour, 1], (row * MAP_SIZE + column) * 4);
      const weight = Math.cos(elevation) * (row + 0.5);
      sum += (0.2126 * colour[0] + 0.7152 * colour[1] + 0.0722 * colour[2]) * weight;
      weights += weight;
    }
  }
  return { light, average: sum / weights };
}

/** How much of the stars the daylight leaves, 0 to 1. @param sunElevation degrees */
export const starsShown = (sunElevation: number): number => {
  const t = Math.min(1, Math.max(0, (-2 - sunElevation) / 12));
  return t * t * (3 - 2 * t);
};
