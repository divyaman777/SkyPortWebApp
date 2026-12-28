/** The U.S. Standard Atmosphere of 1976, thinning out evenly above 86 km. */

const [G0, R, GAMMA] = [9.80665, 287.053, 1.4];
/** Height, temperature there, change of temperature per metre. */
const LAYERS = [[0, 288.15, -0.0065], [11_000, 216.65, 0], [20_000, 216.65, 0.001], [32_000, 228.65, 0.0028], [47_000, 270.65, 0], [51_000, 270.65, -0.0028], [71_000, 214.65, -0.002]];
const PRESSURES = [101_325];
for (let k = 1; k < LAYERS.length; k++) PRESSURES.push(pressureIn(k - 1, LAYERS[k][0]));

function pressureIn(layer, height) {
  const [from, temperature, lapse] = LAYERS[layer];
  const rise = height - from;
  return lapse === 0
    ? PRESSURES[layer] * Math.exp((-G0 * rise) / (R * temperature))
    : PRESSURES[layer] * ((temperature + lapse * rise) / temperature) ** (-G0 / (R * lapse));
}

const [TOP, SCALE] = [84_852, 5_900];

/** @param height metres above the sea */
export function airAt(height) {
  const geopotential = Math.max(0, (6_356_766 * height) / (6_356_766 + height));
  const inside = Math.min(geopotential, TOP);
  let layer = LAYERS.length - 1;
  while (LAYERS[layer][0] > inside) layer--;
  const temperature = LAYERS[layer][1] + LAYERS[layer][2] * (inside - LAYERS[layer][0]);
  const thinner = Math.exp(-(geopotential - inside) / SCALE);
  const pressure = pressureIn(layer, inside) * thinner;
  return { pressure, density: pressure / (R * temperature), sound: Math.sqrt(GAMMA * R * temperature) };
}
