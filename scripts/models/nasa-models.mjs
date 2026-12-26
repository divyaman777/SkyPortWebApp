/**
 * NASA's public spacecraft models and how to turn each into one of ours.
 *
 * Every spacecraft ends up in the same body axes (see lib/attitude.ts):
 * +X forward, +Y away from Earth (or towards the Sun, for the ones that stare
 * at it), +Z to starboard.
 *
 *   source     path in NASA's repository, or a full URL
 *   metres     real length of the model's longest side
 *   forward/up which way those point in NASA's file
 *   mirrored   the file is a mirror image of the real thing
 *   hinges     solar-array joints; `pick` chooses the parts that turn
 *              (part/material names, and a box in metres, body axes);
 *              `isCanted` measures the tilt of an array not mounted square
 *   lit        materials on the sunny side of the arrays
 *   finish     [material name pattern, surface, colour?] overrides, first match wins
 *   skip/liteSkip parts too small to see, by name (from close up / from afar)
 *   panel      for arrays modelled as loose cells: leave the `cells` out and give
 *              the sunny side of the `board` under them a `colour` instead
 *   onGlobe    always visible on the globe, so it needs a light version too
 *   keepTextures  use NASA's own textures instead of plain colours
 */

const REPO = 'https://raw.githubusercontent.com/nasa/NASA-3D-Resources/master/3D%20Models/';
const VTAD = 'https://assets.science.nasa.gov/content/dam/science/';
const CDS = `${VTAD}cds/3d/resources/model/`;
const inRepo = (folder, file = folder) => `${REPO}${encodeURIComponent(folder)}/${encodeURIComponent(file)}.glb`;

const SOLAR = /solar|cell/i;
const wing = (pick, extra = {}) => ({ axis: 'z', pick, ...extra });

/** One ISS wing: it turns about its mast, on the truss joint that turns them all. */
const issWing = name => ({
  id: name, axis: 'x', parent: 'alpha', pick: { part: new RegExp(name) },
  litNormal: [0, 0, name.startsWith('P') ? 1 : -1], // the side the roll-out arrays are on
});

export const NASA_MODELS = {
  iss: { onGlobe: true,
    source: inRepo('International Space Station (ISS) (D) (IGOAL)', 'International Space Station (ISS)'),
    metres: 109, forward: '-x', up: '+y', mirrored: true, keepTextures: true, textureSize: 512, detailTriangles: 260_000, liteTriangles: 18_000,
    skip: /Handrail|Handhold/i, liteSkip: /Details|Lettering|Logo|Payload|IPA_Mod/i,
    hinges: [
      { id: 'alpha', axis: 'z', pivot: [-0.38, 7.46, 0], pick: { part: /Truss_[PS][46]/ }, litNormal: null },
      ...['P4_Array_2A', 'P4_Array_4A', 'P6_2B_Array', 'P6_4B_Array', 'S4_Array_1A', 'S4_Array_3A', 'S6_1B_Array', 'S6_3B_Array'].map(issWing),
    ],
  },
  hubble: { onGlobe: true,
    source: `${VTAD}astro/exo-explore/2023/09/Hubble-1.glb`,
    metres: 16.7, forward: '+y', up: '-z', keepTextures: true, textureSize: 1024, detailTriangles: 60_000,
    hinges: [
      wing({ box: [[-9, -9, 2.6], [9, 9, 9]] }, { id: 'starboard' }),
      wing({ box: [[-9, -9, -9], [9, 9, -2.6]] }, { id: 'port' }),
    ],
    lit: /shiny_panel$/,
  },
  jwst: { onGlobe: true, source: inRepo('James Webb Space Telescope (B)'), metres: 21.2, forward: '+z', up: '+y',
    finish: [[/gold-(fl|nofoil)/, 'mirror', [1, 0.74, 0.3]], [/FoilLayer5|FoilBase|PURPLEY/, 'metal', [0.62, 0.46, 0.6]], [/FoilLayer/, 'metal', [0.8, 0.8, 0.84]]] },
  goes: { onGlobe: true, source: inRepo('Geostationary Operational Environmental Satellites'), metres: 15.7, forward: '-z', up: '-y',
    finish: [[/black-Foil/, 'foil', [0.045, 0.045, 0.05]], [/solar/i, 'cells', [0.05, 0.07, 0.2]], [/MagBoom/, 'paint', [0.16, 0.15, 0.13]]],
    hinges: [wing({ box: [[-9, -12, -0.5], [9, 12, 12]] })] },
  poes: { onGlobe: true, source: inRepo('Polar Operational Environmental Satellite (POES)'), metres: 7.4, forward: '+z', up: '+y',
    finish: [[/solarpanelFace/, 'cells', [0.03, 0.05, 0.16]], [/BlackFl/i, 'foil', [0.5, 0.5, 0.52]], [/BlackSM/, 'paint', [0.03, 0.03, 0.03]], [/RearCylStripes|HelicalAnt|WhiteBoxes/, 'paint']],
    hinges: [wing({ material: /solarpanel/i })], lit: /solarpanelFace/ },
  landsat: { onGlobe: true, source: inRepo('Landsat 8'), metres: 14.6, forward: '-x', up: '+z',
    finish: [[/solarpanel-(face|red)/, 'cells'], [/mainpanels|gold|bronze|mainsections/, 'foil']],
    hinges: [wing({ material: /solarpanel/ }, { isCanted: true })], lit: /solarpanel-face/ },
  cubesat: { onGlobe: true, source: inRepo('CubeSat - 1 RU Generic'), metres: 0.5, forward: '+x', up: '+y',
    finish: [[/solar\d/, 'cells', [0.03, 0.045, 0.14]], [/solaredges/, 'metal', [0.75, 0.5, 0.2]], [/silverfoil/, 'metal', [0.75, 0.76, 0.78]]] },
  cubesat3u: { source: inRepo('CubeSat - ICECube'), metres: 0.34, forward: '+y', up: '-z',
    finish: [[/solar\d/, 'cells', [0.03, 0.045, 0.14]], [/solaredges/, 'metal', [0.75, 0.5, 0.2]], [/silverfoil/, 'metal', [0.75, 0.76, 0.78]]] },
  tdrs: { source: inRepo('Tracking and Data Relay Satellites (TDRS) (D)'), metres: 21, forward: '+x', up: '-y',
    hinges: [wing({ box: [[-9, -9, 1.9], [9, 9, 12]] }, { id: 'starboard' }), wing({ box: [[-9, -9, -12], [9, 9, -1.9]] }, { id: 'port' })] },
  aqua: { source: inRepo('Aqua (C)'), metres: 16.7, forward: '+x', up: '-z', hinges: [wing({ material: SOLAR })] },
  aura: { source: inRepo('Aura (D)'), metres: 17.4, forward: '+x', up: '-z', hinges: [wing({ material: SOLAR })] },
  gpm: { source: inRepo('Global Precipitation Measurement'), metres: 13, forward: '+x', up: '+y',
    // The port array stands upright on a joint of its own
    hinges: [wing({ box: [[-20, -20, 0.3], [20, 20, 20]] }, { id: 'starboard', litNormal: [0, 1, 0] }), wing({ box: [[-20, -20, -20], [20, 20, -6]] }, { id: 'port', axis: 'x', litNormal: [0, 0, -1] })] },
  icesat2: { source: inRepo('Ice, Clouds, and Land Elevation Satellite-2 (ICESat-2) (A)'), metres: 9.2, forward: '+x', up: '-y', hinges: [wing({ material: SOLAR }, { litNormal: [0, -1, 0] })] },
  sentinel6: { source: inRepo('Jason Continuity of Service (Sentinel-6)'), metres: 5.1, forward: '+x', up: '+y', keepTextures: true, textureSize: 512 },
  jason: { source: inRepo('Ocean Surface Topography Mission (OSTM Jason-2)'), metres: 9.7, forward: '+x', up: '-y', keepTextures: true, textureSize: 512,
    hinges: [wing({ box: [[-9, -9, 1.0], [9, 9, 9]] }, { id: 'starboard', litNormal: [0, -1, 0] }), wing({ box: [[-9, -9, -9], [9, 9, -1.0]] }, { id: 'port', litNormal: [0, -1, 0] })] },
  sdo: { source: inRepo('Solar Dynamics Observatory'), metres: 6.2, forward: '+x', up: '+y',
    finish: [[/Calipso-solar/, 'cells', [0.03, 0.045, 0.14]]] },
  jpss: { source: inRepo('Suomi National Polar-orbiting Partnership (Suomi NPP)'), metres: 11, forward: '+y', up: '+x', keepTextures: true, textureSize: 1024,
    hinges: [wing({ box: [[-9, -9, -12], [9, 9, 3.7]] }, { litNormal: [-1, 0, 0] })] },
  chandra: { source: inRepo('Chandra X-ray Observatory'), metres: 19.5, forward: '-x', up: '-y', keepTextures: true, textureSize: 1024,
    hinges: [wing({ box: [[-9, -9, 3.2], [12, 9, 12]] }, { id: 'starboard' }), wing({ box: [[-9, -9, -12], [12, 9, -3.2]] }, { id: 'port' })], lit: /shiny_panel/ },
  fermi: { source: inRepo('Fermi Gamma-ray Large Area Space Telescope'), metres: 15, forward: '+x', up: '+y',
    hinges: [wing({ box: [[-9, -9, 1.3], [9, 9, 9]] }, { id: 'starboard' }), wing({ box: [[-9, -9, -9], [9, 9, -1.3]] }, { id: 'port' })] },
  hinode: { source: inRepo('Hinode (Solar-B)'), metres: 10, forward: '+x', up: '+y' },
  mms: { source: inRepo('Magnetospheric Multiscale (MMS) (B)'), metres: 14.5, forward: '+x', up: '+y' },
  themis: { source: inRepo('Time History of Events and Macroscale Interactions During Substorms (THEMIS)'), metres: 7.2, forward: '+x', up: '+y', keepTextures: true, textureSize: 512 },
  grace: { source: inRepo('Gravity Recovery and Climate Experiment (GRACE) (B)'), metres: 3.1, forward: '+z', up: '+y', keepTextures: true, textureSize: 1024,
    finish: [[/^under|^uder/, 'foil', [0.6, 0.42, 0.14]]] },
  cygnss: { source: inRepo('Cyclone Global Navigation Satellite System (CYGNSS)'), metres: 1.6, forward: '+y', up: '-z', keepTextures: true, textureSize: 512 },
  geocomms: { source: inRepo('Space Systems Loral (SSL-1300)'), metres: 31, forward: '+z', up: '-y',
    panel: { cells: /SolarPanel\d/, board: /SolarPanel-black/, colour: [0.035, 0.05, 0.16] },
    finish: [[/SolarPanel/, 'paint'], [/Black-foil/, 'foil', [0.3, 0.3, 0.31]], [/MainBody22/, 'foil', [0.75, 0.6, 0.3]]],
    hinges: [wing({ box: [[-9, -9, 2.6], [9, 9, 20]] }, { id: 'starboard', litNormal: [0, 1, 0] }), wing({ box: [[-9, -9, -20], [9, 9, -2.6]] }, { id: 'port', litNormal: [0, 1, 0] })] },

  // ── Deep space: +X is where the main dish points ──
  voyager: { source: inRepo('Voyager Probe (B)'), metres: 16.9, forward: '+y', up: '+z', keepTextures: true, textureSize: 1024, skip: /^_root/ },
  pioneer: { source: `${CDS}pioneer-10/Pioneer%2010.glb`, metres: 8.25, forward: '-z', up: '+y', keepTextures: true, textureSize: 1024, skip: /^_root/ },
  'new-horizons': { source: `${VTAD}psd/solar/2023/09/n/New_Horizons.glb`, metres: 2.98, forward: '+y', up: '+z', keepTextures: true, textureSize: 1024, skip: /^_root/ },
  juno: { source: `${VTAD}psd/solar/2023/09/j/Juno.glb`, metres: 18.5, forward: '+y', up: '+z', keepTextures: true, textureSize: 1024, skip: /^_root/ },
  parker: { source: `${VTAD}psd/solar/2023/09/p/s/PSP.glb`, metres: 6.61, forward: '-z', up: '+y', keepTextures: true, textureSize: 1024, skip: /^_root/ },
  'europa-clipper': { source: `${VTAD}psd/solar/2023/09/c/clipper_spacecraft.glb`, metres: 30.5, forward: '-y', up: '+z', keepTextures: true, textureSize: 1024, skip: /^_root/ },
  'osiris-rex': { source: `${VTAD}psd/solar/2023/09/o/Osiris_Rex.glb`, metres: 10.57, forward: '+x', up: '+y', keepTextures: true, textureSize: 1024, skip: /^_root/ },

  // ── On the launch pads ──
  'shuttle-orbiter': { source: inRepo('Space Shuttle (D)'), metres: 37.2, forward: '+x', up: '+z', keepTextures: true, textureSize: 2048, detailTriangles: 60_000,
    also: [inRepo('Space Shuttle (D)', 'Space Shuttle (D) door-prt'), inRepo('Space Shuttle (D)', 'Space Shuttle (D) door-stb')] }, // closed, as on the pad
};
