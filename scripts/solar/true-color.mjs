/**
 * What colour the eye would see. Turns a planet's measured reflectivity per
 * colour band into linear sRGB, with sunlight itself as white.
 *
 * Geometric albedos: Mallama, Krobusek & Pavlov 2017, table 7
 * (https://arxiv.org/abs/1609.05048), bands U, B, V, Rc, Ic.
 */

const BAND_CENTERS_NM = [365, 440, 550, 650, 800];
const SUN_TEMPERATURE_K = 5772;

export const PLANET_ALBEDOS = {
  mercury: [0.087, 0.105, 0.142, 0.158, 0.180],
  venus: [0.348, 0.658, 0.689, 0.658, 0.640],
  mars: [0.060, 0.088, 0.170, 0.250, 0.285],
  jupiter: [0.358, 0.443, 0.538, 0.513, 0.389],
  saturn: [0.203, 0.339, 0.499, 0.646, 0.543],
  uranus: [0.502, 0.561, 0.488, 0.264, 0.089],
  neptune: [0.578, 0.562, 0.442, 0.226, 0.072],
};

const lobe = (x, mean, below, above) => Math.exp(-0.5 * ((x - mean) / (x < mean ? below : above)) ** 2);

/** The eye's response (CIE 1931), as fitted by Wyman, Sloan & Shirley 2013. */
const eyeResponse = nm => [
  1.056 * lobe(nm, 599.8, 37.9, 31.0) + 0.362 * lobe(nm, 442.0, 16.0, 26.7) - 0.065 * lobe(nm, 501.1, 20.4, 26.2),
  0.821 * lobe(nm, 568.8, 46.9, 40.5) + 0.286 * lobe(nm, 530.9, 16.3, 31.1),
  1.217 * lobe(nm, 437.0, 11.8, 36.0) + 0.681 * lobe(nm, 459.0, 26.0, 13.8),
];

const sunlight = nm => nm ** -5 / (Math.exp(1.4388e7 / (nm * SUN_TEMPERATURE_K)) - 1);

function reflectivity(albedos, nm) {
  const next = Math.max(1, BAND_CENTERS_NM.findIndex(center => center >= nm));
  const [a, b] = [BAND_CENTERS_NM[next - 1], BAND_CENTERS_NM[next]];
  return albedos[next - 1] + ((albedos[next] - albedos[next - 1]) * (nm - a)) / (b - a);
}

function linearRgb(reflects) {
  const xyz = [0, 0, 0];
  for (let nm = 380; nm <= 720; nm += 2) {
    const light = sunlight(nm) * reflects(nm);
    eyeResponse(nm).forEach((response, k) => { xyz[k] += response * light; });
  }
  const [x, y, z] = xyz;
  return [3.2406 * x - 1.5372 * y - 0.4986 * z, -0.9689 * x + 1.8758 * y + 0.0415 * z, 0.0557 * x - 0.2040 * y + 1.0570 * z];
}

/** Linear sRGB; 1 would reflect all sunlight. */
export function planetColor(id) {
  const white = linearRgb(() => 1);
  return linearRgb(nm => reflectivity(PLANET_ALBEDOS[id], nm)).map((x, k) => Math.max(0, x / white[k]));
}

export const luminance = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
export const toLinear = byte => { const s = byte / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
export const toByte = x => { const c = Math.min(1, Math.max(0, x)); return Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)); };
