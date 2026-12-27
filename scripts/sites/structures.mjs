/**
 * What stands around each launch pad: [east, north] in metres from the pad's
 * published position, and the turn in degrees (counter-clockwise from east).
 *
 * Heights are the ones in facts/launch-pads.json unless `source` says otherwise.
 * Positions and footprints: OpenStreetMap and the FAA's obstacle file (US pads,
 * 23 December 2026). A structure whose height nobody publishes is left out here
 * and named in the site's text instead.
 *
 * Where the source is a USGS laser scan, the model has the sizes measured in it
 * (scripts/sites/closeups/README.md). `groundAt` tells where to read the height of
 * the ground for something that stands over a trench.
 */

const OSM = 'OpenStreetMap';
const SATELLITE = 'satellite photo';
const FAA = 'FAA Digital Obstacle File';
const scan = year => `USGS laser scan, ${year}`;

const lightning = (height, positions, { isRedWhite = false, base, mast, source = OSM } = {}) =>
  positions.map(at => ({ name: 'Lightning tower', at, source, spec: { kind: 'lightning-tower', height, ...(isRedWhite && { isRedWhite }), ...(base && { base }), ...(mast && { mast }) } }));
const tower = (name, height, at, side, { turn = 0, source = OSM, ...looks } = {}) =>
  ({ name, at, turn, source, spec: { kind: 'launch-tower', height, side, ...looks } });
const building = (name, height, at, width, depth, turn, { color, source = OSM } = {}) =>
  ({ name, at, turn, source, spec: { kind: 'building', height, width, depth, ...(color && { color }) } });
const waterTower = (height, at, source = OSM, { style, turn } = {}) => ({ name: 'Water tower', at, source, ...(turn && { turn }), spec: { kind: 'water-tower', height, ...(style && { style }) } });
const catchTower = (at, turn, source = OSM) => ({ name: 'Launch and catch tower', at, turn, source, spec: { kind: 'catch-tower', height: 146.3, side: 12.7 } });
const mount = (at, groundAt, deck, shape, source) => ({ name: 'Launch mount', at, groundAt, source, spec: { kind: 'launch-mount', deck, shape } });

/** Stands on the pad's own position, the rocket's axis; `rails` is the compass direction in which its rails lead away. */
const soyuzPad = (rails, deck, looks, source = OSM) => {
  const [east, north] = [Math.sin((rails * Math.PI) / 180), Math.cos((rails * Math.PI) / 180)];
  const beside = deck.back + 12; // the ground there is level with the deck, not part of the flame pit
  return {
    name: 'Soyuz launch system', at: [0, 0], groundAt: [east * beside, north * beside], turn: 180 - rails, source,
    spec: { kind: 'soyuz-pad', width: looks.hasGantry ? 88 : deck.side * 2, deck, ...looks },
  };
};

const faceTo = compass => 90 - compass;
const alongCompass = (compass, distance) => [Math.sin((compass * Math.PI) / 180) * distance, Math.cos((compass * Math.PI) / 180) * distance].map(Math.round);

/** A tower on rails, parked `distance` metres from the rocket in the compass direction `rails`, its open side to the rocket. */
const rollingTower = (name, rails, distance, looks, source = SATELLITE) =>
  ({ name, at: alongCompass(rails, distance), turn: faceTo(rails + 180), source, spec: { kind: 'rolling-tower', ...looks } });
/** A tower that stays, with folding floors; it stands in the compass direction `stands` from the rocket. */
const swingTower = (name, stands, distance, looks, source = SATELLITE) =>
  ({ name, at: alongCompass(stands, distance), turn: faceTo(stands + 180), source, spec: { kind: 'swing-tower', ...looks } });
const table = (looks, { name = 'Launch table', turn = 0, source = 'typical' } = {}) =>
  ({ name, at: [0, 0], turn, source, spec: { kind: 'launch-table', ...looks } });

/** Nobody publishes a drawing of these: only the size is fitted to the rocket. */
const typicalTable = size => table({
  small: { deck: 1.6, width: 6, depth: 6, opening: 2.4 },
  medium: { deck: 3, width: 12, depth: 12, opening: 6 },
  large: { deck: 3.6, width: 18, depth: 18, opening: 9 },
}[size], { name: 'Launch table (typical)' });
const floodlights = (height, positions, { source = OSM, color } = {}) =>
  positions.map(at => ({ name: 'Floodlight tower', at, turn: Math.round((Math.atan2(-at[1], -at[0]) * 180) / Math.PI), source, spec: { kind: 'light-tower', height, ...(color && { color }) } }));
const lightningPoles = (height, positions, source) =>
  positions.map(at => ({ name: 'Lightning mast', at, source, spec: { kind: 'lightning-tower', height, style: 'pole', isRedWhite: true } }));

const PROTON_TOWER = {
  height: 60, width: 28, depth: 22, color: '#5f6d74', accent: '#39454c',
  bay: { width: 10, height: 52, depth: 13 }, rails: { length: 60, gauge: 20 },
};
/** The platform that carries Long March 5, 7 and 8 to their pads, with its own tower for cables. */
const WENCHANG_PLATFORM = { deck: 8, width: 24.5, depth: 24.5, opening: 11, body: 'platform', color: '#b5532e' };

const capeTowers = (height, places, source) => places.map(([at, turn]) => ({ name: 'Lightning tower', at, turn, source, spec: { kind: 'lightning-tower', height, style: 'cape' } }));

export const STRUCTURES = {
  'ksc-lc-39a': [
    { name: 'Fixed Service Structure', at: [-29.3, -3.1], source: `NASA and ${scan(2018)}`, spec: { kind: 'launch-tower', height: 106.7, side: 12.6, style: 'fss-39a' } },
    mount([0.2, -3], [-20, -30], 3.6, { width: 29.5, depth: 18.5, hole: [13, 4.9] }, scan(2018)),
    waterTower(83.3, [101.3, 114.6], scan(2018), { style: 'lc-39' }),
    { ...catchTower([292, -9], 180), name: 'Starship tower', source: FAA, spec: { kind: 'catch-tower', height: 147.8, side: 12.7 } },
  ],
  'ksc-lc-39b': [
    { name: 'Mobile Launcher 1', at: [-0.4, 7], groundAt: [30, -20], source: `NASA; pedestals: ${scan(2018)}`, spec: { kind: 'mobile-launcher' } },
    ...[[[124.2, 56.2], -8], [[-103.3, -99.8], 8.5], [[-144.6, 85.3], 11]].map(([at, turn]) =>
      ({ name: 'Lightning tower', at, turn, source: `NASA and ${scan(2018)}`, spec: { kind: 'lightning-tower', height: 182.9, style: 'lc-39b' } })),
    waterTower(83.3, [101, 134], scan(2018), { style: 'lc-39' }),
  ],
  'ccsfs-slc-40': [
    tower('Crew tower', 91.4, [-30, 14], 8, { color: '#3a3f43', source: FAA }),
    ...capeTowers(106.5, [[[-50.4, -49], 80], [[50.3, 59.9], 76], [[28.2, -63.2], 110], [[-28.2, 74], 50]], scan(2018)),
  ],
  'ccsfs-slc-41': [
    tower('Crew access tower', 66.5, [-18.1, 14.9], 8.2, { arms: false, source: scan(2018), head: { from: 50.5, outline: [[-3.9, 2], [12.2, 5.3], [14.4, -13.2], [9, -13.6], [5.5, -8.6], [-3, -9]] } }),
    ...capeTowers(105.3, [[[29.2, -69.4], 110], [[50.4, 48.5], 80], [[-49.5, -55.3], 80], [[-28.2, 62.6], 50]], scan(2018)),
  ],
  'ccsfs-lc-36': [
    tower('Vehicle Access Tower', 175, [-42, 15], 17, { turn: 32, color: '#33383c', source: `${FAA} and ${OSM}` }),
    ...lightning(175, [[21, -33]], { source: FAA }),
    waterTower(105.2, [112, -90], `${FAA} and ${OSM}`),
  ],
  'starbase-pad-1': [
    catchTower([-29.9, -8.6], 3.8, scan(2022)),
    mount([1.5, -6.5], [30, 10], 21.2, { radius: 9.4, opening: 4.9, legs: 6 }, scan(2022)),
  ],
  'starbase-pad-2': [catchTower([2, 35], -90)],
  'mars-lp-0a': [
    waterTower(93.6, [-50.7, -5.6], scan(2015), { style: 'wallops', turn: -25.7 }),
    ...[[18.5, -3.3], [-4.5, -17], [5.9, 21.4], [-22.7, 3.6]].map(at => ({ name: 'Lightning mast', at, source: scan(2015), spec: { kind: 'lightning-tower', height: 63.6, style: 'pole' } })),
  ],
  'baikonur-31-6': [soyuzPad(130, { front: 17, back: 36, side: 22 }, { paint: 'green', hasGantry: true })],
  'baikonur-1-5': [soyuzPad(270, { front: 20, back: 30, side: 23 }, { paint: 'green', hasGantry: true }, SATELLITE)],
  'plesetsk-43-3': [soyuzPad(120.6, { front: 21, back: 30, side: 21 }, { paint: 'blue', hasGantry: true }, SATELLITE)],
  'plesetsk-43-4': [soyuzPad(180, { front: 20, back: 32, side: 22 }, { paint: 'blue', hasGantry: true }, SATELLITE)],
  'vostochny-1s': [
    soyuzPad(213.7, { front: 17, back: 36, side: 31 }, { paint: 'azure' }, SATELLITE),
    rollingTower('Movable service tower', 213.7, 90, {
      height: 52, width: 24.1, depth: 24.8, color: '#e3e7e8', accent: '#2f6fae', hasArchedRoof: true, hasMosaic: true,
      bay: { width: 10, height: 43, depth: 13 }, rails: { length: 140, gauge: 23.3 },
    }),
    ...lightning(150, [[-109, 65], [96, -72]], { isRedWhite: true, base: 20 }),
    ...lightning(50, [[42, -173], [-24, -139], [-80, -176], [-175, -28], [-204, -72]], { isRedWhite: true }),
    ...floodlights(45, [[-1, 115], [111, 45], [12, -94], [-99, -23]], { color: '#8ba3b8' }),
  ],
  'baikonur-81-24': [typicalTable('large'), rollingTower('Service tower', 217, 281, PROTON_TOWER)],
  'baikonur-200-39': [typicalTable('large'), rollingTower('Service tower', 218, 275, PROTON_TOWER)],
  'baikonur-45-1': [typicalTable('medium')],
  'plesetsk-35-1': [typicalTable('large')],
  'vostochny-1a': [typicalTable('large')],
  'kourou-ela-4': [
    table({ deck: 4, width: 20, depth: 18, opening: 10, body: 'platform', color: '#8c8f90', masts: [{ at: [-13, 0], height: 66, side: 5, color: '#c9b893' }] }, { turn: faceTo(159.5), source: 'ESA and CNES' }),
    rollingTower('Mobile gantry', 339.5, 169, {
      height: 90, width: 44, depth: 46, color: '#c9ced0', accent: '#8e979b', bay: { width: 17, height: 74, depth: 26 }, rails: { length: 90, gauge: 36 },
    }, OSM),
    ...lightning(91, [[57, -24], [28, 54], [-61, 21], [-32, -57]]),
  ],
  'kourou-elv': [
    table({ deck: 3, width: 12, depth: 12, opening: 5, body: 'pedestal' }, { name: 'Launch table (typical)' }),
    rollingTower('Mobile gantry', 180, 21.5, { height: 50, width: 15, depth: 23, color: '#d5d8d6', accent: '#a9afae', overhang: 6, bay: { width: 7, height: 40, depth: 10 } }, OSM),
    ...lightning(60, [[-18, 15], [16, 15], [16, -21], [-18, -21]]),
  ],
  'sriharikota-flp': [
    table({ deck: 3, width: 11, depth: 11, opening: 5, body: 'pedestal' }, { name: 'Launch table (typical)', turn: faceTo(135) }),
    rollingTower('Mobile Service Tower', 315, 170, {
      height: 76.5, width: 32, depth: 33, color: '#4f83ad', accent: '#2c5f55', overhang: 7, bay: { width: 11, height: 62, depth: 14 }, rails: { length: 80, gauge: 24 },
    }),
    tower('Umbilical tower', 46, alongCompass(225, 10), 5, { turn: faceTo(45), color: '#3f7a5c', source: SATELLITE }),
    ...lightning(120, [[42, 92], [47, -94], [-108, 4]]),
  ],
  'sriharikota-slp': [
    table({ deck: 8.6, width: 19.5, depth: 19.5, opening: 10, body: 'platform', color: '#d9d9d4' }, { name: 'Mobile launch pedestal', turn: faceTo(129), source: OSM }),
    swingTower('Umbilical tower', 309, 14.2, { height: 70, width: 10, depth: 10, color: '#4d5a60', platformColor: '#2f7a72', platforms: { from: 23, to: 46, count: 4, reach: 9.2 }, crane: '#c98a2b' }, OSM),
    ...lightning(120, [[1, -63], [65, 0], [-76, 13], [-12, 77]]),
    waterTower(91, [122, 103]),
  ],
  'jiuquan-91': [
    table({ deck: 5, width: 18, depth: 18, opening: 8, body: 'platform', color: '#4f7f9c' }, { name: 'Mobile launch platform (typical)', turn: faceTo(225) }),
    swingTower('Umbilical tower', 45, 23, { height: 100, width: 22, depth: 15, color: '#3a76a8', platformColor: '#3f8fc0', platforms: { from: 14, to: 66, count: 10, reach: 11 }, mast: 20 }, OSM),
  ],
  'jiuquan-94': [
    typicalTable('medium'),
    swingTower('Umbilical tower', 162, 27, {
      height: 70, width: 18, depth: 14, color: '#2f5f93', platformColor: '#2c6f9d', platforms: { from: 8, to: 50, count: 9, reach: 12 }, wall: { color: '#d9d3c4', depth: 9 }, crane: '#4d97b8',
    }, OSM),
  ],
  'xichang-lc-2': [
    typicalTable('medium'),
    rollingTower('Service tower', 315, 120, { height: 90.6, width: 26, depth: 21, color: '#dfe4e6', accent: '#b8432f', overhang: 8, bay: { width: 11, height: 74, depth: 11 }, rails: { length: 65, gauge: 20 } }),
    swingTower('Umbilical tower', 135, 25, { height: 76.8, width: 16, depth: 12, color: '#3f6cb0', platformColor: '#4677c4', platforms: { from: 14, to: 58, count: 7, reach: 12 }, crane: '#b8432f' }),
  ],
  'xichang-lc-3': [
    typicalTable('medium'),
    swingTower('Umbilical tower', 10.6, 21, {
      height: 89.3, width: 20, depth: 16, color: '#36578f', platformColor: '#3d69a8', platforms: { from: 10, to: 67, count: 11, reach: 11 }, wall: { color: '#dad9d2', depth: 4 }, crane: '#b8432f',
    }),
  ],
  'taiyuan-lc-9': [
    typicalTable('medium'),
    swingTower('Umbilical tower', 305, 23, {
      height: 78, width: 18, depth: 14, color: '#33527e', platformColor: '#3d5f8c', platforms: { from: 8, to: 54, count: 10, reach: 12 }, wall: { color: '#e4e2da', depth: 6 }, crane: '#b8432f',
    }),
  ],
  'taiyuan-lc-9a': [
    typicalTable('medium'),
    swingTower('Umbilical tower', 135, 23, {
      height: 82, width: 19, depth: 15, color: '#b9583f', platformColor: '#35527c', platforms: { from: 8, to: 60, count: 11, reach: 11 }, wall: { color: '#e4e2da', depth: 6 }, crane: '#b8432f',
    }),
  ],
  'taiyuan-lc-16': [typicalTable('medium')],
  'wenchang-101': [
    table({ ...WENCHANG_PLATFORM, opening: 13, masts: [{ at: [-9.4, 0], height: 66, side: 4, color: '#e6e6e2' }] }, { name: 'Mobile launch platform', turn: faceTo(0), source: SATELLITE }),
    swingTower('Umbilical tower', 180, 25.5, { height: 91.7, width: 19, depth: 26, color: '#33599a', platformColor: '#2f57a5', platforms: { from: 16, to: 70, count: 11, reach: 13, opened: 172 }, wall: { color: '#dad7cd', depth: 5 } }, `${OSM} and ${SATELLITE}`),
    ...lightning(120, [[51, 38], [51, -67], [-61, 38], [-61, -67]]),
  ],
  'wenchang-201': [
    table({ ...WENCHANG_PLATFORM, masts: [{ at: [-9.4, 0], height: 68, side: 4, color: '#e6e6e2' }] }, { name: 'Mobile launch platform', turn: faceTo(0), source: SATELLITE }),
    swingTower('Umbilical tower', 180, 25, { height: 85.8, width: 17, depth: 27, color: '#3c74a6', platformColor: '#5b9cc9', platforms: { from: 16, to: 66, count: 10, reach: 12, opened: 172 }, wall: { color: '#dad7cd', depth: 5 } }, SATELLITE),
    ...lightning(120, [[50, 29], [-48, 29], [49, -73], [-49, -73]]),
  ],
  'wenchang-commercial-1': [
    table({ deck: 5.5, width: 16, depth: 16, opening: 9 }, { name: 'Launch table (typical)' }),
    swingTower('Umbilical tower', 180, 24, { height: 83, width: 20, depth: 23, color: '#2f4f86', platformColor: '#35569a', platforms: { from: 12, to: 58, count: 9, reach: 12, opened: 172 }, crane: '#d2552f' }, OSM),
  ],
  'wenchang-commercial-2': [typicalTable('medium')],
  'wenchang-301': [
    swingTower('Umbilical tower', 183, 40, { height: 120, width: 20, depth: 26, color: '#e4e6e4', platformColor: '#dfe2e1', core: 8, arms: { heights: [34, 52, 70, 86, 98], reach: 18 } }),
  ],
  'tanegashima-lp-1': lightning(75, [[-8, 27], [-22, -7]], { isRedWhite: true, base: 16, mast: 5 }),
  'uchinoura-mu': [
    { name: 'Assembly tower', at: [-15, 3], turn: -4, source: OSM, spec: { kind: 'mu-tower', height: 46, width: 13, depth: 14 } },
    { name: 'Launcher', at: [5, 0], turn: -4, source: SATELLITE, spec: { kind: 'mu-launcher', height: 34, width: 14 } },
  ],
  'tanegashima-lp-2': [
    table({ deck: 7, width: 24, depth: 24, opening: 10, body: 'platform', color: '#b9bdbd', masts: [{ at: [-8.5, -6.5], height: 66.5, side: 3.6, color: '#dfe6ea' }, { at: [-8.5, 6.5], height: 66.5, side: 3.6, color: '#a9c9dd' }] }, { name: 'Movable launcher ML5', turn: -35, source: `JAXA and ${OSM}` }),
    building('Vehicle Assembly Building', 81, [-209, 291], 64, 34.5, 55, { color: '#e4e6e5' }),
    ...lightning(70, [[-3, 25], [-27, -13]], { isRedWhite: true, base: 15, mast: 5 }),
  ],
  'naro-lc-2': [
    table({ deck: 3, width: 10, depth: 10, opening: 5, body: 'pedestal' }, { name: 'Launch table (typical)', turn: 10, source: OSM }),
    tower('Umbilical tower', 48, [16, -9], 9, { turn: 151, color: '#2f9a6c' }),
    ...lightningPoles(70, [[-32, 42], [-47, 1], [34, 3]], OSM),
  ],
  'bowen': [typicalTable('small'), tower('Umbilical tower', 26, [-2, 13], 3.4, { turn: faceTo(171) })],
  ...Object.fromEntries(['jiuquan-96a', 'jiuquan-96b', 'jiuquan-140', 'jiuquan-tianlong-3', 'jiuquan-pallas-1', 'jiuquan-lm-12', 'semnan-ikslc', 'sohae-lp-2']
    .map(id => [id, [typicalTable('medium')]])),
  ...Object.fromEntries(['jiuquan-95a', 'jiuquan-130', 'spaceport-kii', 'mahia-lc-1a', 'mahia-lc-1b', 'palmachim', 'shahrud', 'andoya-pad-a', 'alcantara-innospace']
    .map(id => [id, [typicalTable('small')]])),
};
