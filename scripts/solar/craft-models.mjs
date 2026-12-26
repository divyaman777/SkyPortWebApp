/**
 * 3D models of craft in public/models/: the file, how many metres of it the
 * view should fit, and what its front looks at. `by` names the author of a
 * simplified model; all others are NASA's own.
 */

const SPACE_CURIOSITY = 'Space Curiosity';
const nasa = (file, metres, faces) => ({ file, metres, faces });
const simplified = (file, metres, faces) => ({ file, metres, faces, by: SPACE_CURIOSITY });

export const MODELS = {
  lro: nasa('lro', 6.2, 'down'),
  'artemis-p1': nasa('themis', 6, 'earth'),
  'artemis-p2': nasa('themis', 6, 'earth'),
  clementine: nasa('clementine', 3.6, 'earth'),
  'mars-reconnaissance-orbiter': nasa('mro', 13.6, 'down'),
  'mars-odyssey': nasa('mars-odyssey', 8.2, 'earth'),
  maven: nasa('maven', 13.1, 'sun'),
  'trace-gas-orbiter': nasa('tgo', 17.5, 'earth'),
  'mars-global-surveyor': nasa('mgs', 12, 'earth'),
  magellan: nasa('magellan', 9.2, 'earth'),
  messenger: nasa('messenger', 6, 'sun'),
  rosetta: nasa('rosetta', 32, 'earth'),
  dawn: nasa('dawn', 19.7, 'earth'),
  'deep-impact': nasa('deep-impact', 3.9, 'earth'),
  stardust: nasa('stardust', 5, 'earth'),
  galileo: nasa('galileo', 13.1, 'earth'),
  cassini: nasa('cassini', 15, 'earth'),
  soho: nasa('soho', 9.5, 'sun'),
  ace: nasa('ace', 8.3, 'sun'),
  'stereo-a': nasa('stereo', 6.5, 'earth'),
  'stereo-b': nasa('stereo', 6.5, 'earth'),
  kepler: nasa('kepler', 4.7, 'sun'),
  spitzer: nasa('spitzer', 4.5, 'sun'),
  roman: nasa('roman', 12.7, 'sun'),
  'james-webb': nasa('jwst', 21.2, 'away-from-sun-line'),

  'chandrayaan-2': simplified('chandrayaan-2', 5.9, 'down'),
  danuri: simplified('danuri', 7, 'down'),
  capstone: simplified('capstone', 1.8, 'earth'),
  'mars-express': simplified('mars-express', 12, 'down'),
  hope: simplified('hope', 7.9, 'earth'),
  imap: simplified('imap', 4.5, 'sun'),
  gaia: simplified('gaia', 10.2, 'sun'),
  'escapade-blue': simplified('escapade', 4.9, 'earth'),
  'escapade-gold': simplified('escapade', 4.9, 'earth'),
  mmx: simplified('mmx', 7, 'earth'),
};
