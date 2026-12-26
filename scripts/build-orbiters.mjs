#!/usr/bin/env node
/**
 * Records the orbits of spacecraft around the Moon and the planets, from JPL
 * Horizons: from FROM for as long as JPL's own prediction goes, at most until TO.
 *
 * Output: public/data/solar/orbiters.json
 *   { source, made, orbiters: { [id]: OrbiterPath } }
 *   errorKm: 95 out of 100 positions between the records are closer than this.
 *
 * Usage: node scripts/build-orbiters.mjs [id ...]
 */

import { existsSync, readFileSync, writeFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { orbiterOffset } from '../lib/orbiter-path.mjs';
import { dayOf, vectors } from './solar/horizons.mjs';
import { ORBITERS } from './solar/orbiters.mjs';

const OUT_FILE = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data', 'solar', 'orbiters.json');
const FROM = '2026-11-01';
const TO = '2028-06-01';
const DAY_S = 86400;
const FULL_TURN = 2 * Math.PI;
/** Horizons id and gravity (km³/s²) of the worlds: JPL's DE440 constants. */
const HOSTS = {
  moon: ['301', 4902.800118], mars: ['499', 42828.375816], jupiter: ['599', 126686531.9], mercury: ['199', 22031.868551], venus: ['299', 324858.592],
};

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const round = (x, digits) => Number(x.toFixed(digits));

/** The ellipse a spacecraft would follow from here if nothing but its world pulled on it. */
function ellipseAt({ r, v }, gravity) {
  const distance = Math.hypot(...r);
  const a = 1 / (2 / distance - dot(v, v) / gravity);
  const momentum = cross(r, v);
  const [wx, wy, wz] = momentum.map(x => x / Math.hypot(...momentum));
  const [p, q] = [wx / (1 + wz), -wy / (1 + wz)];
  const scale = 1 / (1 + p * p + q * q);
  const f = [(1 - p * p + q * q) * scale, 2 * p * q * scale, -2 * p * scale];
  const g = [2 * p * q * scale, (1 + p * p - q * q) * scale, 2 * q * scale];
  const excess = cross(v, momentum).map((x, n) => x / gravity - r[n] / distance);
  const [h, k] = [dot(excess, g), dot(excess, f)];
  // From the true place in the orbit to the mean longitude
  const e = Math.hypot(h, k);
  const closest = Math.atan2(h, k);
  const anomaly = Math.atan2(dot(r, g), dot(r, f)) - closest;
  const E = 2 * Math.atan2(Math.sqrt(1 - e) * Math.sin(anomaly / 2), Math.sqrt(1 + e) * Math.cos(anomaly / 2));
  return { a, h, k, p, q, longitude: E - e * Math.sin(E) + closest };
}

/** Counts the whole turns between records, which the angles alone do not show. */
function record(samples, host, step) {
  const gravity = HOSTS[host][1];
  const ellipses = samples.map(sample => ellipseAt(sample, gravity));
  const [from] = samples.map(({ t }) => t);
  const turning = ({ a }) => Math.sqrt(gravity / a ** 3) * DAY_S;
  const middle = [...ellipses.map(turning)].sort((x, y) => x - y)[Math.floor(ellipses.length / 2)];
  let total = ellipses[0].longitude;
  let expected = middle * step; // learns from the turns before, which knows about the world's flattening
  const totals = [total];
  for (let n = 1; n < ellipses.length; n++) {
    const guess = total + (n < 4 ? ((turning(ellipses[n - 1]) + turning(ellipses[n])) / 2) * step : expected);
    const next = ellipses[n].longitude + FULL_TURN * Math.round((guess - ellipses[n].longitude) / FULL_TURN);
    expected = n < 4 ? next - total : expected * 0.6 + (next - total) * 0.4;
    total = next;
    totals.push(total);
  }
  const rate = (totals.at(-1) - totals[0]) / (step * (totals.length - 1));
  const at = ellipses.map(({ a, h, k, p, q }, n) => [round(a, 1), ...[h, k, p, q].map(x => round(x, 5)), round(totals[n] - rate * step * n, 4)]);
  return { host, from, step, rate, at };
}

/** Compares with JPL's positions at other times than the recorded ones. */
async function errorOf(path, id, host) {
  const end = path.from + path.step * (path.at.length - 1);
  const samples = await vectors(id, `500@${HOSTS[host][0]}`, path.from + 0.31 * path.step, end - 0.17 * path.step, 611);
  const errors = samples.map(({ t, r }) => Math.hypot(...orbiterOffset(path, t).map((x, n) => x - r[n]))).sort((x, y) => x - y);
  return { typical: errors[Math.floor(errors.length * 0.95)], worst: errors.at(-1), radius: Math.hypot(...samples[0].r) };
}

const only = process.argv.slice(2);
const known = existsSync(OUT_FILE) ? JSON.parse(readFileSync(OUT_FILE, 'utf8')).orbiters : {};
for (const { id, horizons, host, step, to = TO } of ORBITERS) {
  if (only.length > 0 && !only.includes(id)) continue;
  const [from, end] = [dayOf(FROM), dayOf(to)];
  const count = Math.floor((end - from) / step);
  const samples = await vectors(horizons, `500@${HOSTS[host][0]}`, from, from + count * step, count);
  const path = record(samples, host, step);
  const { typical, worst, radius } = await errorOf(path, horizons, host);
  known[id] = { ...path, errorKm: Math.ceil(typical) };
  console.log(`${id.padEnd(16)} ${count} records, 95% within ${typical.toFixed(0)} km, worst ${worst.toFixed(0)} km, at ${radius.toFixed(0)} km from the centre`);
}
writeFileSync(OUT_FILE, `${JSON.stringify({ source: 'JPL Horizons', made: new Date().toISOString().slice(0, 10), orbiters: known })}\n`);
