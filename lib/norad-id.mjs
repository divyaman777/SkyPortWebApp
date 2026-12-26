/**
 * norad-id.mjs
 *
 * Catalogue numbers in two-line elements (TLEs). The field has five characters,
 * and in July 2026 the numbers passed 99999. The official "Alpha-5" scheme
 * makes room by writing the leading digits as a letter: 100000 is A0000,
 * 339999 is Z9999. I and O are skipped because they look like 1 and 0.
 *
 * Plain JS because both the app and scripts/fetch-catalog.mjs use it.
 */

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const FIRST_LETTER_VALUE = 10;
const LAST_ALPHA5 = 339999;

/**
 * @param {number} noradId
 * @returns {string | null} the five characters, or null if the number does not fit
 */
export function encodeNoradId(noradId) {
  if (!Number.isInteger(noradId) || noradId < 1 || noradId > LAST_ALPHA5) return null;
  if (noradId < 100000) return String(noradId).padStart(5, '0');
  const letter = LETTERS[Math.floor(noradId / 10000) - FIRST_LETTER_VALUE];
  return letter + String(noradId % 10000).padStart(4, '0');
}

/**
 * The catalogue number of either TLE line.
 * @param {string} line
 * @returns {number} NaN if the line holds none
 */
export function noradIdOf(line) {
  const field = line.slice(2, 7);
  const leading = LETTERS.indexOf(field[0]);
  return leading < 0
    ? parseInt(field, 10)
    : (leading + FIRST_LETTER_VALUE) * 10000 + parseInt(field.slice(1), 10);
}
