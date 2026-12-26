/**
 * The orbit of a moon as a slowly turning ellipse. Shared by the app and by
 * scripts/build-moons.mjs, which fits the numbers to JPL Horizons and records
 * how far off the result ever is.
 *
 * @typedef {object} MoonOrbit
 * @property {number} a          mean distance, km
 * @property {number} e          eccentricity
 * @property {number} i          tilt against the reference plane, rad
 * @property {[number, number]} pole  reference plane's pole: ecliptic longitude and latitude, rad
 * @property {[number, number]} node  at t = 0, and per day, rad
 * @property {[number, number]} peri  longitude of the closest point: at t = 0, and per day, rad
 * @property {[number, number]} lon   mean longitude: at t = 0, and per day, rad
 * @property {[number, number, number][]} waves  tugs by other moons and the Sun on the
 *                               longitude: amplitude (rad), rate (rad/day), phase (rad)
 */

/** Eccentric anomaly by Newton's method; e < 0.99. */
export function eccentricAnomaly(meanAnomaly, e) {
  const m = meanAnomaly % (2 * Math.PI);
  let anomaly = m + e * Math.sin(m);
  for (let k = 0; k < 12; k++) {
    const step = (anomaly - e * Math.sin(anomaly) - m) / (1 - e * Math.cos(anomaly));
    anomaly -= step;
    if (Math.abs(step) < 1e-12) break;
  }
  return anomaly;
}

/**
 * Position relative to the planet, km, ecliptic J2000 axes.
 * @param {MoonOrbit} orbit
 * @param {number} t  days since J2000 (TT)
 * @returns {[number, number, number]}
 */
export function moonOffset(orbit, t) {
  const { a, e, i } = orbit;
  const node = orbit.node[0] + orbit.node[1] * t;
  const peri = orbit.peri[0] + orbit.peri[1] * t;
  let lon = orbit.lon[0] + orbit.lon[1] * t;
  for (const [amplitude, rate, phase] of orbit.waves) lon += amplitude * Math.sin(rate * t + phase);

  const E = eccentricAnomaly(lon - peri, e);
  const along = a * (Math.cos(E) - e);
  const across = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const [cw, sw] = [Math.cos(peri - node), Math.sin(peri - node)];
  // In the orbit's plane, measured from the node
  const u = along * cw - across * sw;
  const w = along * sw + across * cw;
  // In the reference plane
  const [cn, sn, ci, si] = [Math.cos(node), Math.sin(node), Math.cos(i), Math.sin(i)];
  const x = u * cn - w * sn * ci;
  const y = u * sn + w * cn * ci;
  const z = w * si;
  // Tilt the reference pole into place: about y by its colatitude, then about z
  const [poleLon, poleLat] = orbit.pole;
  const [cc, sc, cl, sl] = [Math.sin(poleLat), Math.cos(poleLat), Math.cos(poleLon), Math.sin(poleLon)];
  const tilted = x * cc + z * sc;
  return [tilted * cl - y * sl, tilted * sl + y * cl, z * cc - x * sc];
}
