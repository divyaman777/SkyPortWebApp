/**
 * atmosphere.ts
 *
 * The air at any height: the U.S. Standard Atmosphere of 1976. Up to 86 km its
 * own formulas, layer by layer; above that, where it follows single gases, the
 * densities of its tables as Public Domain Aeronautical Software prints them
 * (https://www.pdas.com/bigtables.html).
 */

export interface Air {
  /** kg/m³ */
  density: number;
  /** Pascals. */
  pressure: number;
  /** Speed of sound, m/s. The standard gives none above 86 km. */
  sound: number | null;
}

const [GRAVITY, GAS_CONSTANT, HEAT_RATIO] = [9.80665, 287.053, 1.4];
const EARTH_RADIUS = 6_356_766; // metres, the one that the standard uses
export const SEA_LEVEL_PRESSURE = 101_325;
const TOP_OF_LAYERS = 86_000;

interface Layer { from: number; temperature: number; lapse: number; pressure: number }

/** Geopotential metres, kelvins there, and kelvins per metre. */
const LAYERS: Layer[] = [];
for (const [from, temperature, lapse] of [
  [0, 288.15, -0.0065], [11_000, 216.65, 0], [20_000, 216.65, 0.001], [32_000, 228.65, 0.0028], [47_000, 270.65, 0], [51_000, 270.65, -0.0028], [71_000, 214.65, -0.002],
] as const) {
  const below = LAYERS.at(-1);
  LAYERS.push({ from, temperature, lapse, pressure: below ? pressureIn(below, from) : SEA_LEVEL_PRESSURE });
}

function pressureIn({ from, temperature, lapse, pressure }: Layer, height: number): number {
  const rise = height - from;
  return lapse === 0
    ? pressure * Math.exp((-GRAVITY * rise) / (GAS_CONSTANT * temperature))
    : pressure * ((temperature + lapse * rise) / temperature) ** (-GRAVITY / (GAS_CONSTANT * lapse));
}

/** Kilometres above the sea, kg/m³. */
const HIGH_DENSITY: readonly (readonly [number, number])[] = [
  [90, 3.44e-6], [95, 1.3873e-6], [100, 5.6044e-7], [105, 2.3325e-7], [110, 9.6734e-8], [115, 4.2794e-8], [120, 2.2199e-8], [130, 8.1494e-9],
  [140, 3.8313e-9], [150, 2.0752e-9], [175, 6.3382e-10], [200, 2.5407e-10], [225, 1.1839e-10], [250, 6.0706e-11], [275, 3.3294e-11], [300, 1.9159e-11],
];

/** Between two rows it thins out evenly. */
function densityAbove(height: number, top: number): number {
  const rows = [[TOP_OF_LAYERS / 1000, top] as const, ...HIGH_DENSITY];
  const km = height / 1000;
  const next = Math.max(1, Math.min(rows.length - 1, rows.findIndex(([at]) => at >= km) >>> 0));
  const [[low, thick], [high, thin]] = [rows[next - 1], rows[next]];
  return thick * (thin / thick) ** ((km - low) / (high - low));
}

/** @param height metres above the sea */
export function airAt(height: number): Air {
  const inside = Math.min(TOP_OF_LAYERS, Math.max(0, height));
  const geopotential = (EARTH_RADIUS * inside) / (EARTH_RADIUS + inside);
  const layer = LAYERS.findLast(({ from }) => from <= geopotential)!;
  const temperature = layer.temperature + layer.lapse * (geopotential - layer.from);
  const pressure = pressureIn(layer, geopotential);
  const density = pressure / (GAS_CONSTANT * temperature);
  // Less than 0.4 pascals are left up there: no engine notices them
  if (height > TOP_OF_LAYERS) return { density: densityAbove(height, density), pressure: 0, sound: null };
  return { density, pressure, sound: Math.sqrt(HEAT_RATIO * GAS_CONSTANT * temperature) };
}
