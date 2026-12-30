/**
 * magnetic-field.ts
 *
 * How far a compass needle points away from true north. Phones report the
 * magnetic direction (Safari does so by design), and the sky needs the true one:
 * in some cities the two are more than 10 degrees apart.
 *
 * World Magnetic Model 2025 of NOAA and the British Geological Survey, in the
 * public domain, valid until the end of 2029:
 * https://www.ncei.noaa.gov/products/world-magnetic-model
 */

const MODEL_YEAR = 2025;
const VALID_YEARS = 5;
const DEGREES = 12;
const EQUATOR_KM = 6378.137;
const POLE_KM = 6356.7523142;
const REFERENCE_KM = 6371.2;

/** g and h in nanotesla, and their change in a year, for degree 1, orders 0 and 1, then degree 2, and so on. */
const COEFFICIENTS: [g: number, h: number, gYearly: number, hYearly: number][] = [
  [-29351.8, 0, 12, 0], [-1410.8, 4545.4, 9.7, -21.5],
  [-2556.6, 0, -11.6, 0], [2951.1, -3133.6, -5.2, -27.7], [1649.3, -815.1, -8, -12.1],
  [1361, 0, -1.3, 0], [-2404.1, -56.6, -4.2, 4], [1243.8, 237.5, 0.4, -0.3], [453.6, -549.5, -15.6, -4.1],
  [895, 0, -1.6, 0], [799.5, 278.6, -2.4, -1.1], [55.7, -133.9, -6, 4.1], [-281.1, 212, 5.6, 1.6], [12.1, -375.6, -7, -4.4],
  [-233.2, 0, 0.6, 0], [368.9, 45.4, 1.4, -0.5], [187.2, 220.2, 0, 2.2], [-138.7, -122.9, 0.6, 0.4], [-142, 43, 2.2, 1.7], [20.9, 106.1, 0.9, 1.9],
  [64.4, 0, -0.2, 0], [63.8, -18.4, -0.4, 0.3], [76.9, 16.8, 0.9, -1.6], [-115.7, 48.8, 1.2, -0.4], [-40.9, -59.8, -0.9, 0.9], [14.9, 10.9, 0.3, 0.7], [-60.7, 72.7, 0.9, 0.9],
  [79.5, 0, 0, 0], [-77, -48.9, -0.1, 0.6], [-8.8, -14.4, -0.1, 0.5], [59.3, -1, 0.5, -0.8], [15.8, 23.4, -0.1, 0], [2.5, -7.4, -0.8, -1], [-11.1, -25.1, -0.8, 0.6], [14.2, -2.3, 0.8, -0.2],
  [23.2, 0, -0.1, 0], [10.8, 7.1, 0.2, -0.2], [-17.5, -12.6, 0, 0.5], [2, 11.4, 0.5, -0.4], [-21.7, -9.7, -0.1, 0.4], [16.9, 12.7, 0.3, -0.5], [15, 0.7, 0.2, -0.6], [-16.8, -5.2, 0, 0.3], [0.9, 3.9, 0.2, 0.2],
  [4.6, 0, 0, 0], [7.8, -24.8, -0.1, -0.3], [3, 12.2, 0.1, 0.3], [-0.2, 8.3, 0.3, -0.3], [-2.5, -3.3, -0.3, 0.3], [-13.1, -5.2, 0, 0.2], [2.4, 7.2, 0.3, -0.1], [8.6, -0.6, -0.1, -0.2], [-8.7, 0.8, 0.1, 0.4], [-12.9, 10, -0.1, 0.1],
  [-1.3, 0, 0.1, 0], [-6.4, 3.3, 0, 0], [0.2, 0, 0.1, 0], [2, 2.4, 0.1, -0.2], [-1, 5.3, 0, 0.1], [-0.6, -9.1, -0.3, -0.1], [-0.9, 0.4, 0, 0.1], [1.5, -4.2, -0.1, 0], [0.9, -3.8, -0.1, -0.1], [-2.7, 0.9, 0, 0.2], [-3.9, -9.1, 0, 0],
  [2.9, 0, 0, 0], [-1.5, 0, 0, 0], [-2.5, 2.9, 0, 0.1], [2.4, -0.6, 0, 0], [-0.6, 0.2, 0, 0.1], [-0.1, 0.5, -0.1, 0], [-0.6, -0.3, 0, 0], [-0.1, -1.2, 0, 0.1], [1.1, -1.7, -0.1, 0], [-1, -2.9, -0.1, 0], [-0.2, -1.8, -0.1, 0], [2.6, -2.3, -0.1, 0],
  [-2, 0, 0, 0], [-0.2, -1.3, 0, 0], [0.3, 0.7, 0, 0], [1.2, 1, 0, -0.1], [-1.3, -1.4, 0, 0.1], [0.6, 0, 0, 0], [0.6, 0.6, 0.1, 0], [0.5, -0.1, 0, 0], [-0.1, 0.8, 0, 0], [-0.4, 0.1, 0, 0], [-0.2, -1, -0.1, 0], [-1.3, 0.1, 0, 0], [-0.7, 0.2, -0.1, -0.1],
];

const indexOf = (n: number, m: number): number => (n * (n + 1)) / 2 + m - 1;

/** From Gauss's normalisation, in which the functions are easy to work out, to Schmidt's, for which the coefficients are given. */
const SCHMIDT = (() => {
  const factors: number[] = [];
  for (let n = 1; n <= DEGREES; n++) {
    factors[indexOf(n, 0)] = ((n === 1 ? 1 : factors[indexOf(n - 1, 0)]) * (2 * n - 1)) / n;
    for (let m = 1; m <= n; m++) factors[indexOf(n, m)] = factors[indexOf(n, m - 1)] * Math.sqrt(((n - m + 1) * (m === 1 ? 2 : 1)) / (n + m));
  }
  return factors;
})();

const yearOf = (date: Date): number => {
  const start = Date.UTC(date.getUTCFullYear(), 0, 1);
  return date.getUTCFullYear() + (date.getTime() - start) / (Date.UTC(date.getUTCFullYear() + 1, 0, 1) - start);
};

/** The field towards the north and the east, nanotesla. @param years since the model's own year */
export function horizontalField(lat: number, lon: number, years: number, altitudeKm = 0): { north: number; east: number } {
  const [phi, lambda] = [(lat * Math.PI) / 180, (lon * Math.PI) / 180];
  // From the flattened Earth of maps to the distance from its middle
  const squash = (POLE_KM / EQUATOR_KM) ** 2;
  const curve = EQUATOR_KM / Math.sqrt(1 - (1 - squash) * Math.sin(phi) ** 2);
  const [outward, upward] = [(curve + altitudeKm) * Math.cos(phi), (curve * squash + altitudeKm) * Math.sin(phi)];
  const radius = Math.hypot(outward, upward);
  const [cos, sin] = [upward / radius, Math.max(outward / radius, 1e-10)]; // of the angle from the pole

  // Legendre functions of each degree and order, and their slopes
  const p = [[1]], slope = [[0]];
  let [south, east, down] = [0, 0, 0];
  for (let n = 1; n <= DEGREES; n++) {
    p[n] = [];
    slope[n] = [];
    const shrink = (REFERENCE_KM / radius) ** (n + 2);
    for (let m = 0; m <= n; m++) {
      if (m === n) {
        p[n][m] = sin * p[n - 1][m - 1];
        slope[n][m] = sin * slope[n - 1][m - 1] + cos * p[n - 1][m - 1];
      } else {
        const k = n > 1 && m <= n - 2 ? ((n - 1) ** 2 - m ** 2) / ((2 * n - 1) * (2 * n - 3)) : 0;
        p[n][m] = cos * p[n - 1][m] - k * (p[n - 2]?.[m] ?? 0);
        slope[n][m] = cos * slope[n - 1][m] - sin * p[n - 1][m] - k * (slope[n - 2]?.[m] ?? 0);
      }
      const [g0, h0, gYearly, hYearly] = COEFFICIENTS[indexOf(n, m)];
      const [g, h] = [g0 + gYearly * years, h0 + hYearly * years].map(value => value * SCHMIDT[indexOf(n, m)] * shrink);
      const [c, s] = [Math.cos(m * lambda), Math.sin(m * lambda)];
      south -= (g * c + h * s) * slope[n][m];
      east += (m * (g * s - h * c) * p[n][m]) / sin;
      down -= (n + 1) * (g * c + h * s) * p[n][m];
    }
  }
  // Down is not quite towards the middle of a flattened Earth
  const tilt = Math.atan2(upward, outward) - phi;
  return { north: -south * Math.cos(tilt) - down * Math.sin(tilt), east };
}

/** Degrees by which magnetic north lies east of true north. */
export function magneticDeclination(lat: number, lon: number, date: Date): number {
  const years = Math.min(VALID_YEARS, Math.max(0, yearOf(date) - MODEL_YEAR));
  const { north, east } = horizontalField(lat, lon, years);
  return (Math.atan2(east, north) * 180) / Math.PI;
}
