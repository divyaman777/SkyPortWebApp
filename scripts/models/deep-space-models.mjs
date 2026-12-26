/**
 * Spacecraft at other worlds and what stands on them; settings as in
 * nasa-models.mjs. +X is the side that `faces` names in solar/craft-models.mjs,
 * or the front of a lander or rover; +Y is up.
 *
 *   lowerHalf  keep only the pieces that begin lower than this many metres above the feet
 *
 * Space Curiosity's models are simplified ones, CC BY 4.0: the app says so.
 */

const REPO = 'https://raw.githubusercontent.com/nasa/NASA-3D-Resources/master/3D%20Models/';
const VTAD = 'https://assets.science.nasa.gov/content/dam/science/psd/';
const MARS = `${VTAD}mars/resources/gltf_files/`;
const SPACE_CURIOSITY = 'https://raw.githubusercontent.com/JaswanthKS/spacecraft-models/HEAD/models/deep-space/';
const inRepo = (folder, file = folder) => `${REPO}${encodeURIComponent(folder)}/${encodeURIComponent(file)}.glb`;

const TEXTURED = { keepTextures: true, textureSize: 1024, detailTriangles: 60_000, skip: /^_root/ };
const PLAIN = { detailTriangles: 60_000 };

const LUNAR_MODULE = { source: inRepo('Apollo Lunar Module'), metres: 9.4, forward: '+z', up: '+y', ...TEXTURED,
  finish: [[/blinn1SG/, 'foil', [0.66, 0.33, 0.055]], [/blinn9SG/, 'foil', [0.42, 0.17, 0.03]], [/blinn4SG|blinn3SG/, 'metal', [0.72, 0.72, 0.74]]] };

export const DEEP_SPACE_MODELS = {
  // ── On the ground ──
  'apollo-lm': LUNAR_MODULE,
  'apollo-lm-descent': { ...LUNAR_MODULE, lowerHalf: 3 },
  'viking-lander': { source: inRepo('Viking Lander'), metres: 3.9, forward: '+x', up: '+y', ...PLAIN },
  mer: { source: `${MARS}24883_MER_static.glb`, metres: 2.28, forward: '+z', up: '+y', ...TEXTURED },
  curiosity: { source: `${MARS}24584_Curiosity_static.glb`, metres: 3.94, forward: '+z', up: '+y', ...TEXTURED },
  insight: { source: `${MARS}24880_InSight_deployed.glb`, metres: 6.14, forward: '+z', up: '+y', ...TEXTURED },
  perseverance: { source: `${MARS}25042_Perseverance.glb`, metres: 4.11, forward: '+z', up: '+y', ...TEXTURED },
  ingenuity: { source: `${MARS}25043_Ingenuity_v3.glb`, metres: 1.18, forward: '+z', up: '+y', ...TEXTURED },
  vikram: { source: `${SPACE_CURIOSITY}chandrayaan-3.glb`, metres: 4.58, forward: '-x', up: '+y', ...TEXTURED },

  // "Pragyan Rover" by sohamr.sr, CC BY 4.0, sketchfab.com/3d-models/pragyan-rover-2a84cfca3dc54359a3bd834fb279e9fd
  pragyan: { source: 'https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-099/2a84cfca3dc54359a3bd834fb279e9fd.glb', metres: 0.92, forward: '+z', up: '+y', ...TEXTURED },

  // ── In space, by NASA ──
  lro: { source: inRepo('Lunar Reconnaissance Orbiter (B)'), metres: 6.23, forward: '+z', up: '+y', ...TEXTURED },
  clementine: { source: inRepo('Clementine'), metres: 3.6, forward: '+z', up: '+y', ...TEXTURED },
  mro: { source: `${MARS}24884_MRO.glb`, metres: 13.6, forward: '+z', up: '+y', ...TEXTURED },
  'mars-odyssey': { source: `${MARS}24885_Odyssey.glb`, metres: 8.22, forward: '+x', up: '+y', ...TEXTURED },
  maven: { source: `${MARS}24882_Maven.glb`, metres: 13.13, forward: '+y', up: '+z', ...TEXTURED },
  tgo: { source: `${VTAD}solar/2023/09/t/TGO.glb`, metres: 17.5, forward: '-y', up: '+z', ...TEXTURED },
  mgs: { source: inRepo('Mars Global Surveyor'), metres: 12, forward: '+x', up: '+y', ...TEXTURED },
  magellan: { source: inRepo('Magellan'), metres: 9.2, forward: '+y', up: '+z', ...TEXTURED },
  messenger: { source: inRepo('MErcury Surface, Space ENvironment, GEochemistry, and Ranging (MESSENGER)'), metres: 6, forward: '+x', up: '+y', ...TEXTURED },
  rosetta: { source: inRepo('Rosetta'), metres: 32, forward: '+z', up: '+y', ...TEXTURED },
  dawn: { source: inRepo('Dawn'), metres: 19.7, forward: '+z', up: '+y', ...TEXTURED },
  'deep-impact': { source: inRepo('Deep Impact (EPOXI)', 'EPOXI'), metres: 3.9, forward: '-z', up: '+y', ...TEXTURED },
  stardust: { source: inRepo('Stardust'), metres: 5, forward: '+y', up: '+z', ...TEXTURED },
  galileo: { source: inRepo('Galileo'), metres: 13.1, forward: '+z', up: '+y', ...PLAIN,
    finish: [[/bus/, 'foil', [0.035, 0.035, 0.04]], [/ribs/, 'metal', [0.71, 0.45, 0.12]], [/gold/, 'foil', [0.5, 0.26, 0.05]]] },
  cassini: { source: `${VTAD}solar/2023/09/c/Cassini.glb`, metres: 17.98, forward: '+y', up: '+z', ...TEXTURED },
  soho: { source: inRepo('Solar and Heliospheric Observatory'), metres: 9.5, forward: '+y', up: '+z', ...PLAIN },
  ace: { source: inRepo('Advanced Composition Explorer'), metres: 8.3, forward: '+y', up: '+z', ...PLAIN },
  stereo: { source: inRepo('Solar TErrestrial RElations Observatory (STEREO)'), metres: 6.5, forward: '+z', up: '+y', ...PLAIN },
  kepler: { source: inRepo('Kepler (A)'), metres: 4.7, forward: '-x', up: '+y', ...TEXTURED },
  spitzer: { source: 'https://assets.science.nasa.gov/content/dam/science/astro/exo-explore/2023/09/SPITZER-1.glb', metres: 4.45, forward: '+x', up: '+y', ...TEXTURED },
  roman: { source: inRepo('Nancy Grace Roman Space Telescope (A)'), metres: 12.7, forward: '+y', up: '-x', ...PLAIN },

  // ── In space, by Space Curiosity ──
  'chandrayaan-2': { source: `${SPACE_CURIOSITY}chandrayaan-2.glb`, metres: 5.92, forward: '+z', up: '+y', ...TEXTURED },
  danuri: { source: `${SPACE_CURIOSITY}danuri.glb`, metres: 6.99, forward: '+z', up: '+y', ...TEXTURED },
  capstone: { source: `${SPACE_CURIOSITY}capstone.glb`, metres: 1.82, forward: '+z', up: '+y', ...TEXTURED },
  'mars-express': { source: `${SPACE_CURIOSITY}mars-express.glb`, metres: 40.09, forward: '+z', up: '+y', ...TEXTURED },
  hope: { source: `${SPACE_CURIOSITY}hope.glb`, metres: 7.9, forward: '+y', up: '+z', ...TEXTURED },
  lucy: { source: `${SPACE_CURIOSITY}lucy.glb`, metres: 15.8, forward: '+z', up: '+y', ...TEXTURED },
  psyche: { source: `${SPACE_CURIOSITY}psyche.glb`, metres: 24.8, forward: '+z', up: '+y', ...TEXTURED },
  hayabusa2: { source: `${SPACE_CURIOSITY}hayabusa2.glb`, metres: 6.02, forward: '+y', up: '+z', ...TEXTURED },
  imap: { source: `${SPACE_CURIOSITY}imap.glb`, metres: 4.48, forward: '+y', up: '+z', ...TEXTURED },
  gaia: { source: `${SPACE_CURIOSITY}gaia.glb`, metres: 10.2, forward: '-y', up: '+z', ...TEXTURED },
  escapade: { source: `${SPACE_CURIOSITY}escapade.glb`, metres: 4.91, forward: '+z', up: '+y', ...TEXTURED },
  mmx: { source: `${SPACE_CURIOSITY}mmx.glb`, metres: 7, forward: '+z', up: '+y', ...TEXTURED },
};
