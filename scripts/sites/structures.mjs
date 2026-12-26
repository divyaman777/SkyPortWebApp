/**
 * What stands around each launch pad: [east, north] in metres from the pad's
 * published position, and the turn in degrees (counter-clockwise from east).
 *
 * Heights are the ones in facts/launch-pads.json unless `source` says otherwise.
 * Positions and footprints: OpenStreetMap and the FAA's obstacle file (US pads,
 * 23 December 2026). A structure whose height nobody publishes is left out here
 * and named in the site's text instead.
 */

const OSM = 'OpenStreetMap';
const FAA = 'FAA Digital Obstacle File';

const lightning = (height, positions, { isRedWhite = false, source = OSM } = {}) =>
  positions.map(at => ({ name: 'Lightning tower', at, source, spec: { kind: 'lightning-tower', height, ...(isRedWhite && { isRedWhite }) } }));
const tower = (name, height, at, side, { turn = 0, color, isClad, source = OSM } = {}) =>
  ({ name, at, turn, source, spec: { kind: 'launch-tower', height, side, ...(color && { color }), ...(isClad && { isClad }) } });
const building = (name, height, at, width, depth, turn, { color, source = OSM } = {}) =>
  ({ name, at, turn, source, spec: { kind: 'building', height, width, depth, ...(color && { color }) } });
const waterTower = (height, at, source = OSM) => ({ name: 'Water tower', at, source, spec: { kind: 'water-tower', height } });
const catchTower = (at, turn) => ({ name: 'Launch and catch tower', at, turn, source: OSM, spec: { kind: 'catch-tower', height: 146.3, side: 12 } });

export const STRUCTURES = {
  'ksc-lc-39a': [
    tower('Fixed Service Structure', 106.7, [-30, -6], 13, { color: '#3a3f43', isClad: true }),
    { ...catchTower([292, -9], 180), name: 'Starship tower', source: FAA, spec: { kind: 'catch-tower', height: 147.8, side: 12 } },
  ],
  'ksc-lc-39b': [
    { name: 'Mobile Launcher 1', at: [0, 0], source: OSM, spec: { kind: 'mobile-launcher' } },
    ...lightning(182.9, [[124, 58], [-104, -99], [-123, 69]], { source: `${FAA} and ${OSM}` }),
  ],
  'ccsfs-slc-40': [tower('Crew tower', 91.4, [-30, 14], 8, { color: '#3a3f43', source: FAA })],
  'ccsfs-lc-36': [
    tower('Vehicle Access Tower', 175, [-42, 15], 17, { turn: 32, color: '#33383c', source: `${FAA} and ${OSM}` }),
    ...lightning(175, [[21, -33]], { source: FAA }),
    waterTower(105.2, [112, -90], `${FAA} and ${OSM}`),
  ],
  'starbase-pad-1': [catchTower([-31, -8], -35)],
  'starbase-pad-2': [catchTower([2, 35], -90)],
  'mars-lp-0a': [waterTower(93.6, [-56, -9])],
  'kourou-ela-4': [building('Mobile gantry', 90, [-59, 158], 45, 68, 20, { color: '#c9ced0' })],
  'kourou-elv': [building('Mobile gantry', 50, [0, -21], 15, 24, 0, { color: '#c9ced0' })],
  'sriharikota-flp': [
    building('Mobile Service Tower', 76.5, [-11, 13], 32, 33, 46, { color: '#b9c2c6' }),
    ...lightning(120, [[42, 92], [47, -94], [-108, 4]]),
  ],
  'sriharikota-slp': [
    tower('Umbilical tower', 70, [-11, 9], 14, { turn: 33 }),
    ...lightning(120, [[1, -63], [65, 0], [-76, 13], [-12, 77]]),
    waterTower(91, [122, 103]),
  ],
  'wenchang-101': [
    tower('Umbilical tower', 91.7, [-18, 0], 13, { color: '#3f6f9f' }),
    ...lightning(120, [[52, -41], [-61, -41], [52, 64], [-61, 64]]),
  ],
  'wenchang-201': [
    tower('Umbilical tower', 85.8, [-16, 0], 13, { color: '#3f6f9f' }),
    ...lightning(120, [[43, 45], [-55, 45], [42, -57], [-56, -57]]),
  ],
  'wenchang-commercial-1': [tower('Umbilical tower', 83, [-3, 11], 11, { color: '#3f6f9f' })],
  'tanegashima-lp-2': [building('Vehicle Assembly Building', 81, [-209, 291], 64, 34.5, 55, { color: '#e4e6e5' })],
  'naro-lc-2': [tower('Umbilical tower', 48, [16, -9], 8, { turn: 10, color: '#5d7fa8' })],
};
