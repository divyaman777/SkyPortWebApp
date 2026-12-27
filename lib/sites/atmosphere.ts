/**
 * atmosphere.ts
 *
 * Daylight computed from how air scatters it, for somebody standing at a given
 * height. Light that is scattered once is followed step by step; light that is
 * scattered more often is added as in Hillaire (2020), "A Scalable and Production
 * Ready Sky and Atmosphere Rendering Technique". It is followed at six wavelengths
 * and turned into red, green and blue at the end: with three from the start, dusk
 * comes out pink. What the air does at each wavelength is from Bruneton (2017),
 * "Precomputed Atmospheric Scattering", except for the haze: that is far thinner
 * there than on any real day near the ground. Here it is that of a clear day,
 * with an optical depth of 0.06. Lengths are in km.
 *
 * Radiances are relative: sunlight above the air has the irradiance SUN_ABOVE_AIR.
 */

export type Rgb = readonly [number, number, number];

/** Chosen so that a white wall facing a high Sun comes out just below white. */
export const SUN_ABOVE_AIR = 4.2;

const EARTH_RADIUS = 6360;
const AIR_TOP = 6460;

/** Nanometres. Chosen so that light that has crossed any amount of air gets the colour the full spectrum gives it. */
const WAVELENGTHS = [420, 460, 520, 570, 600, 650];
const WAVES = WAVELENGTHS.map((_, w) => w);
/** Red, green and blue of sunlight at each wavelength (ASTM G173 spectrum, CIE 1931 observer). Sunlight above the air is white. */
const WAVE_COLORS = [
  [0.0383, -0.0562, -0.2909, 0.2283, 0.7, 0.3805],
  [-0.0413, 0.0331, 0.5544, 0.4334, 0.0521, -0.0316],
  [0.3376, 0.6826, 0.0646, -0.0575, -0.0226, -0.0047],
];
const RAYLEIGH = WAVELENGTHS.map(nm => 1.24062e-3 * (nm / 1000) ** -4);
const RAYLEIGH_HEIGHT = 8;
const HAZE_HEIGHT = 1.2;
/** Fine dust dims blue more than red: by the wavelength to the power of -1.3 (Ångström). */
const HAZE_EXTINCTION = WAVELENGTHS.map(nm => 0.05 * (nm / 550) ** -1.3);
const HAZE_SCATTERED_SHARE = 0.93;
const HAZE_FORWARDNESS = 0.76;
const OZONE = [2.97e-5, 1.972e-4, 1.1495e-3, 2.5107e-3, 2.6972e-3, 1.2027e-3];
const [OZONE_MIDDLE, OZONE_HALF_WIDTH] = [25, 15];
const GROUND_ALBEDO = 0.25;

type Spectrum = number[];
const newSpectrum = (value = 0): Spectrum => new Array<number>(WAVELENGTHS.length).fill(value);
/** Colours purer than a screen can show lose what would be less than nothing. */
const toRgb = (spectrum: Spectrum, factor = 1): Rgb =>
  WAVE_COLORS.map(weights => Math.max(0, weights.reduce((sum, weight, w) => sum + weight * spectrum[w], 0)) * factor) as unknown as Rgb;

interface Air { rayleigh: number; haze: number; ozone: number }
/** How much of each there is, compared with sea level. */
const airAt = (height: number): Air => ({
  rayleigh: Math.exp(-height / RAYLEIGH_HEIGHT),
  haze: Math.exp(-height / HAZE_HEIGHT),
  ozone: Math.max(0, 1 - Math.abs(height - OZONE_MIDDLE) / OZONE_HALF_WIDTH),
});
const extinction = ({ rayleigh, haze, ozone }: Air, w: number) => rayleigh * RAYLEIGH[w] + haze * HAZE_EXTINCTION[w] + ozone * OZONE[w];

/** Light that air and haze take away, for a ray between two points of the scene. `uAirFoot`: height of y = 0 above the sea, km. */
export const AIR_BETWEEN_GLSL = /* glsl */ `
  uniform float uAirFoot;
  float meanDensity(float low, float high, float fall) {
    float rise = (high - low) / fall;
    return exp(-low / fall) * (abs(rise) < 1e-3 ? 1.0 : (1.0 - exp(-rise)) / rise);
  }
  vec3 airBetween(vec3 from, vec3 to) {
    float low = uAirFoot + from.y * 1e-3, high = uAirFoot + to.y * 1e-3;
    vec3 loss = vec3(${toRgb(RAYLEIGH).map(v => v.toFixed(6))}) * meanDensity(low, high, ${RAYLEIGH_HEIGHT.toFixed(1)})
      + vec3(${toRgb(HAZE_EXTINCTION).map(v => v.toFixed(6))}) * meanDensity(low, high, ${HAZE_HEIGHT.toFixed(1)});
    return exp(-loss * distance(from, to) * 1e-3);
  }`;

const rayleighPhase = (cos: number) => (3 / (16 * Math.PI)) * (1 + cos * cos);
/** Cornette and Shanks. */
const hazePhase = (cos: number) => {
  const g2 = HAZE_FORWARDNESS ** 2;
  return ((3 / (8 * Math.PI)) * ((1 - g2) * (1 + cos * cos))) / ((2 + g2) * (1 + g2 - 2 * HAZE_FORWARDNESS * cos) ** 1.5);
};

/** Distance from radius r along a direction to a sphere, or -1. `cos` is measured from straight up. */
function toSphere(r: number, cos: number, sphere: number, isNearer = false): number {
  const inside = r * r * (cos * cos - 1) + sphere * sphere;
  if (inside < 0) return -1;
  return -r * cos + (isNearer ? -1 : 1) * Math.sqrt(inside);
}
const hitsGround = (r: number, cos: number) => cos < 0 && r * r * (cos * cos - 1) + EARTH_RADIUS ** 2 >= 0;

// ─── Sunlight that arrives directly ──────────────────────────

const SUN_STEPS = 40;

/** Share of sunlight that reaches a point whose Sun stands at this cosine from straight up. */
function transmittance(r: number, cos: number): Spectrum {
  if (hitsGround(r, cos)) return newSpectrum();
  const step = toSphere(r, cos, AIR_TOP) / SUN_STEPS;
  const depth = newSpectrum();
  for (let k = 0; k < SUN_STEPS; k++) {
    const along = (k + 0.5) * step;
    const air = airAt(Math.sqrt(r * r + along * along + 2 * r * along * cos) - EARTH_RADIUS);
    for (const w of WAVES) depth[w] += extinction(air, w) * step;
  }
  return depth.map(d => Math.exp(-d));
}

/** A table over height and the Sun's cosine; reading it is far cheaper than following the ray. */
class Table {
  private readonly values: Float32Array;

  constructor(private readonly columns: number, private readonly rows: number, valueAt: (r: number, cos: number) => Spectrum) {
    this.values = new Float32Array(columns * rows * WAVES.length);
    for (let row = 0; row < rows; row++) {
      const r = EARTH_RADIUS + 0.01 + (AIR_TOP - EARTH_RADIUS - 0.02) * (row / (rows - 1)) ** 2;
      for (let column = 0; column < columns; column++) {
        const s = (column / (columns - 1)) * 2 - 1;
        this.values.set(valueAt(r, Math.sign(s) * s * s), (row * columns + column) * WAVES.length); // finest around the horizon
      }
    }
  }

  read(r: number, cos: number, out: Spectrum): void {
    const x = Math.min(this.columns - 1.001, Math.max(0, ((Math.sign(cos) * Math.sqrt(Math.abs(cos)) + 1) / 2) * (this.columns - 1)));
    const y = Math.min(this.rows - 1.001, Math.max(0, Math.sqrt(Math.max(0, r - EARTH_RADIUS) / (AIR_TOP - EARTH_RADIUS)) * (this.rows - 1)));
    const [x0, y0] = [Math.floor(x), Math.floor(y)];
    const [u, v] = [x - x0, y - y0];
    const next = WAVES.length;
    const [a, b] = [(y0 * this.columns + x0) * next, ((y0 + 1) * this.columns + x0) * next];
    for (const w of WAVES) {
      out[w] = (this.values[a + w] * (1 - u) + this.values[a + next + w] * u) * (1 - v) + (this.values[b + w] * (1 - u) + this.values[b + next + w] * u) * v;
    }
  }
}

let sunTable: Table | null = null;
let repeatTable: Table | null = null;
const getSunTable = () => (sunTable ??= new Table(192, 48, transmittance));

// ─── Light that has been scattered more than once ────────────

const [REPEAT_COSINES, REPEAT_ANGLES, REPEAT_STEPS] = [8, 8, 20];

/** Hillaire's estimate: evenly from all sides, per unit of sunlight above the air. */
function repeatedLight(r: number, sunCos: number): Spectrum {
  const sunlight = getSunTable();
  const sunSin = Math.sqrt(1 - sunCos * sunCos);
  const [twice, share, t] = [newSpectrum(), newSpectrum(), newSpectrum()];
  for (let i = 0; i < REPEAT_COSINES; i++) {
    const cos = ((i + 0.5) / REPEAT_COSINES) * 2 - 1;
    const sin = Math.sqrt(1 - cos * cos);
    for (let j = 0; j < REPEAT_ANGLES; j++) {
      const towardsSun = sin * Math.cos(((j + 0.5) / REPEAT_ANGLES) * 2 * Math.PI);
      const isDown = hitsGround(r, cos);
      const length = isDown ? toSphere(r, cos, EARTH_RADIUS, true) : toSphere(r, cos, AIR_TOP);
      const step = length / REPEAT_STEPS;
      const through = newSpectrum(1);
      for (let k = 0; k < REPEAT_STEPS; k++) {
        const along = (k + 0.5) * step;
        const here = Math.sqrt(r * r + along * along + 2 * r * along * cos);
        const air = airAt(here - EARTH_RADIUS);
        sunlight.read(here, (r * sunCos + along * (cos * sunCos + towardsSun * sunSin)) / here, t);
        for (const w of WAVES) {
          const scattering = air.rayleigh * RAYLEIGH[w] + air.haze * HAZE_EXTINCTION[w] * HAZE_SCATTERED_SHARE;
          const total = extinction(air, w);
          const passed = Math.exp(-total * step);
          const gathered = (through[w] * scattering * (1 - passed)) / total;
          share[w] += gathered;
          twice[w] += (gathered * t[w]) / (4 * Math.PI);
          through[w] *= passed;
        }
      }
      if (!isDown) continue;
      const groundCos = (r * sunCos + length * (cos * sunCos + towardsSun * sunSin)) / EARTH_RADIUS;
      sunlight.read(EARTH_RADIUS + 0.01, groundCos, t);
      for (const w of WAVES) twice[w] += (through[w] * t[w] * Math.max(0, groundCos) * GROUND_ALBEDO) / Math.PI;
    }
  }
  const directions = REPEAT_COSINES * REPEAT_ANGLES;
  return WAVES.map(w => twice[w] / directions / (1 - share[w] / directions));
}
const getRepeatTable = () => (repeatTable ??= new Table(32, 24, repeatedLight));

// ─── The sky ─────────────────────────────────────────────────

const VIEW_STEPS = 36;

/** What the sky sends from one direction to an eye at `heightKm`. Angles in radians; the azimuth is counted from the Sun's. */
export function skyRadiance(heightKm: number, sunAltitude: number, altitude: number, azimuthFromSun: number): Rgb {
  const r = EARTH_RADIUS + Math.max(0.01, heightKm);
  const [cos, sin] = [Math.sin(altitude), Math.cos(altitude)];
  const [sunCos, sunSin] = [Math.sin(sunAltitude), Math.cos(sunAltitude)];
  const between = cos * sunCos + sin * sunSin * Math.cos(azimuthFromSun);
  const [clean, hazy] = [rayleighPhase(between), hazePhase(between)];
  const length = hitsGround(r, cos) ? toSphere(r, cos, EARTH_RADIUS, true) : toSphere(r, cos, AIR_TOP);
  const [sunlight, repeated] = [getSunTable(), getRepeatTable()];
  const [out, through, t, m] = [newSpectrum(), newSpectrum(1), newSpectrum(), newSpectrum()];
  let last = 0;
  for (let k = 0; k < VIEW_STEPS; k++) {
    const end = length * ((k + 1) / VIEW_STEPS) ** 2; // the air close by matters most
    const [along, step] = [(last + end) / 2, end - last];
    last = end;
    const here = Math.sqrt(r * r + along * along + 2 * r * along * cos);
    const air = airAt(here - EARTH_RADIUS);
    const sunHere = (r * sunCos + along * between) / here;
    sunlight.read(here, sunHere, t);
    repeated.read(here, sunHere, m);
    for (const w of WAVES) {
      const [byAir, byHaze] = [air.rayleigh * RAYLEIGH[w], air.haze * HAZE_EXTINCTION[w] * HAZE_SCATTERED_SHARE];
      const total = extinction(air, w);
      const passed = Math.exp(-total * step);
      const source = (byAir * clean + byHaze * hazy) * t[w] + (byAir + byHaze) * m[w];
      out[w] += (through[w] * source * (1 - passed)) / total;
      through[w] *= passed;
    }
  }
  return toRgb(out, SUN_ABOVE_AIR);
}

const SUN_RADIUS = 0.00465; // radians

/** Direct sunlight on a surface facing the Sun. The disc sinks below the horizon bit by bit. */
export function sunIrradiance(heightKm: number, sunAltitude: number): Rgb {
  const r = EARTH_RADIUS + Math.max(0.01, heightKm);
  const horizon = -Math.acos(Math.min(1, EARTH_RADIUS / r));
  const risen = Math.min(1, Math.max(0, (sunAltitude - horizon + SUN_RADIUS) / (2 * SUN_RADIUS)));
  if (risen === 0) return [0, 0, 0];
  return toRgb(transmittance(r, Math.sin(Math.max(sunAltitude, horizon + 1e-4))), risen * SUN_ABOVE_AIR);
}

export interface SkyMap {
  /** Columns: azimuth from the Sun, 0 to 180°. Rows: altitude, see `rowOf`. RGBA. */
  data: Float32Array;
  columns: number;
  rows: number;
  /** What the whole sky sends down on level ground. */
  irradiance: Rgb;
}

const [MAP_COLUMNS, MAP_ROWS] = [96, 72];
/** Rows crowd around the horizon, where the sky changes most. The lower half looks down through the air to the ground. */
const altitudeOf = (row: number): number => {
  const s = (row / (MAP_ROWS - 1)) * 2 - 1;
  return Math.sign(s) * s * s * (Math.PI / 2);
};

export function mapSky(heightKm: number, sunAltitude: number): SkyMap {
  const data = new Float32Array(MAP_COLUMNS * MAP_ROWS * 4);
  const irradiance = [0, 0, 0];
  for (let row = 0; row < MAP_ROWS; row++) {
    const altitude = altitudeOf(row);
    const [low, high] = [altitudeOf(Math.max(0, row - 0.5)), altitudeOf(Math.min(MAP_ROWS - 1, row + 0.5))];
    const band = Math.max(0, Math.sin(Math.max(0, high)) ** 2 - Math.sin(Math.max(0, low)) ** 2) / 2; // ∫ sin·cos over the row
    for (let column = 0; column < MAP_COLUMNS; column++) {
      const azimuth = (column / (MAP_COLUMNS - 1)) ** 1.5 * Math.PI; // finest around the Sun
      const color = skyRadiance(heightKm, sunAltitude, altitude, azimuth);
      const [before, after] = [column - 0.5, column + 0.5].map(x => (Math.min(MAP_COLUMNS - 1, Math.max(0, x)) / (MAP_COLUMNS - 1)) ** 1.5 * Math.PI);
      const k = (row * MAP_COLUMNS + column) * 4;
      for (let c = 0; c < 3; c++) {
        data[k + c] = color[c];
        irradiance[c] += color[c] * band * (after - before) * 2;
      }
      data[k + 3] = 1;
    }
  }
  return { data, columns: MAP_COLUMNS, rows: MAP_ROWS, irradiance: [irradiance[0], irradiance[1], irradiance[2]] };
}

/** Reads the map in a shader: needs `uSky` (the map) and `uSunFlat` (the Sun's compass direction as a unit vector in x and z). */
export const SKY_MAP_GLSL = /* glsl */ `
  uniform sampler2D uSky;
  uniform vec2 uSunFlat;
  vec3 skyFrom(vec3 d) {
    float altitude = asin(clamp(d.y, -1.0, 1.0)) / 1.5707963;
    float row = sign(altitude) * sqrt(abs(altitude)) * 0.5 + 0.5;
    vec2 flat2 = d.xz / max(length(d.xz), 1e-5);
    float azimuth = acos(clamp(dot(flat2, uSunFlat), -1.0, 1.0)) / 3.14159265;
    vec2 size = vec2(${MAP_COLUMNS}.0, ${MAP_ROWS}.0);
    return texture2D(uSky, (vec2(pow(azimuth, 0.6666667), row) * (size - 1.0) + 0.5) / size).rgb;
  }`;
