/**
 * Writes CelesTrak's current orbit format (OMM, as CSV) as the two-line
 * elements the app and satellite.js work with. CelesTrak still offers TLEs, but
 * leaves out every satellite numbered above 99999: all launches since July 2026.
 */

import { encodeNoradId } from '../lib/norad-id.mjs';

const MS_PER_DAY = 86400000;
/** Rounding up to a whole day would name a day that some years do not have. */
const LAST_FRACTION = 0.99999999;

/** Modulo-10 sum of the digits, counting each minus sign as 1. */
function withChecksum(line) {
  let sum = 0;
  for (const c of line) sum += c === '-' ? 1 : (parseInt(c, 10) || 0);
  return line + (sum % 10);
}

/** "2026-12-25T03:59:40.640640" as year and day of year: "26359.16644260". */
function epochField(epoch) {
  const [, year, month, day, hour, minute, second] = epoch.match(/^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):([\d.]+)$/);
  const dayOfYear = (Date.UTC(year, month - 1, day) - Date.UTC(year, 0, 1)) / MS_PER_DAY + 1;
  const dayFraction = Math.min(LAST_FRACTION, (hour * 3600 + minute * 60 + parseFloat(second)) / 86400);
  return year.slice(2) + (dayOfYear + dayFraction).toFixed(8).padStart(12, '0');
}

/** "2026-067CY" as "26067CY ". */
const designatorField = objectId =>
  (/^\d{4}-\d{3}[A-Z]{1,3}$/.test(objectId) ? objectId.slice(2).replace('-', '') : '').padEnd(8);

/** A number below 1 without its leading zero: " .00005576". */
const fractionField = value => (value < 0 ? '-' : ' ') + Math.abs(value).toFixed(8).slice(1);

/** Five digits with an assumed decimal point, then a one-digit power of ten: " 38374-3". */
function exponentField(value) {
  const sign = value < 0 ? '-' : ' ';
  const size = Math.abs(value);
  if (size < 1e-14) return ' 00000+0';
  if (size < 1e-10) return `${sign}${String(Math.round(size * 1e14)).padStart(5, '0')}-9`; // the smallest power there is
  const [digits, power] = size.toExponential(4).split('e');
  const exponent = Number(power) + 1; // 3.8374e-4 is written .38374e-3
  return `${sign}${digits.replace('.', '')}${exponent < 0 ? '-' : '+'}${Math.abs(exponent)}`;
}

/**
 * @param {Record<string, string>} omm one satellite, keyed by OMM field name
 * @returns {{ name: string, noradId: number, line1: string, line2: string } | null}
 *   null if its catalogue number does not fit a TLE
 */
export function ommToTle(omm) {
  const noradId = Number(omm.NORAD_CAT_ID);
  const id = encodeNoradId(noradId);
  if (id === null) return null;

  const angle = field => Number(omm[field]).toFixed(4).padStart(8);
  const line1 = [
    '1', id + omm.CLASSIFICATION_TYPE, designatorField(omm.OBJECT_ID), epochField(omm.EPOCH),
    fractionField(Number(omm.MEAN_MOTION_DOT)), exponentField(Number(omm.MEAN_MOTION_DDOT)),
    exponentField(Number(omm.BSTAR)), omm.EPHEMERIS_TYPE, omm.ELEMENT_SET_NO.padStart(4),
  ].join(' ');
  const line2 = [
    '2', id, angle('INCLINATION'), angle('RA_OF_ASC_NODE'), Number(omm.ECCENTRICITY).toFixed(7).slice(2),
    angle('ARG_OF_PERICENTER'), angle('MEAN_ANOMALY'),
    Number(omm.MEAN_MOTION).toFixed(8).padStart(11) + omm.REV_AT_EPOCH.padStart(5),
  ].join(' ');
  return { name: omm.OBJECT_NAME, noradId, line1: withChecksum(line1), line2: withChecksum(line2) };
}

/** CelesTrak's CSV: a header row, and no quoted or empty fields. */
export function parseOmmCsv(text) {
  const [header, ...rows] = text.split(/\r?\n/).filter(Boolean).map(row => row.split(','));
  if (!header?.includes('NORAD_CAT_ID')) throw new Error(`Not orbit data: ${text.slice(0, 100)}`);
  return rows
    .filter(row => row.length === header.length)
    .map(row => Object.fromEntries(header.map((field, i) => [field, row[i]])));
}
