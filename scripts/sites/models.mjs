/**
 * Which 3D model stands for which piece of hardware. Sizes are read from the
 * fact sheets, so a model exists only where a size is published; the rest of a
 * spec says what kind of thing it is and follows photographs.
 */

import { offsetFrom } from './places.mjs';
import { STRUCTURES } from './structures.mjs';

const round = values => values.map(x => Number(x.toFixed(1)));
const clean = spec => Object.fromEntries(Object.entries(spec).filter(([, value]) => value != null && value !== false));

// ─── Dishes ──────────────────────────────────────────────────

const BWG = { mount: 'alidade', legs: 4, axisHeight: 20, focalRatio: 0.35 }; // NASA's 34 m beam waveguide antennas
const HEF = { mount: 'alidade', legs: 4, feedCone: true, focalRatio: 0.347 };
const HEAD = { mount: 'head', legs: 4 };
const PEDESTAL = { mount: 'pedestal', legs: 4 };
const XY = { mount: 'xy', legs: 4 };

/** By site, then by the start of the hardware's name. '' matches the rest. */
const DISHES = {
  'dsn-goldstone': { 'DSS-14': { mount: 'dsn70', legs: 4, feedCone: true, focalRatio: 0.423 }, 'DSS-13': { ...BWG, legs: 3 }, 'DSS-15': HEF, '': BWG },
  'dsn-madrid': { 'DSS-63': { mount: 'dsn70', legs: 4, feedCone: true, focalRatio: 0.423 }, 'DSS-65': HEF, '': BWG },
  'dsn-canberra': { 'DSS-43': { mount: 'dsn70', legs: 4, feedCone: true, focalRatio: 0.423 }, 'DSS-45': HEF, '': BWG },
  'esa-new-norcia': { 'NNO-2': PEDESTAL, '': HEAD },
  'esa-cebreros': { '': HEAD },
  'esa-malargue': { '': HEAD },
  'isro-idsn-byalalu': { 'IDSN-32': { mount: 'alidade', legs: 4 }, '': PEDESTAL },
  'jaxa-usuda': { '': { mount: 'alidade', legs: 3 } },
  'jaxa-misasa': { '': { mount: 'alidade', legs: 3, closedBack: true } },
  'cn-jiamusi': { '': { mount: 'alidade', legs: 4 } },
  'cn-kashgar': { '': HEAD },
  'cn-neuquen': { '': HEAD },
  'esa-kiruna': { '': PEDESTAL },
  'nasa-white-sands-complex': { '': PEDESTAL },
  'noaa-fairbanks-gilmore-creek': { '26 m': XY, '': PEDESTAL },
  'nasa-wallops-ground-station': { '': PEDESTAL },
  'noaa-wallops-cdas': { '26 m': XY, '': PEDESTAL },
  effelsberg: { '': { mount: 'alidade', legs: 4, focalRatio: 0.3, axisHeight: 50 } },
  'parkes-murriyang': { '': { mount: 'tower', legs: 3, focalRatio: 0.41, axisHeight: 22 } },
  'sardinia-radio-telescope': { '': { mount: 'alidade', legs: 4, focalRatio: 0.33 } },
  'tianma-65m': { '': { mount: 'alidade', legs: 4, focalRatio: 0.32 } },
  'nobeyama-45m': { '': { mount: 'alidade', legs: 4, closedBack: true } },
  'iram-30m': { '': { mount: 'pedestal', legs: 4, closedBack: true } },
  vla: { 'VLA antenna': { mount: 'yoke', legs: 4, focalRatio: 0.36, isSimple: true } },
  alma: { '12 m antenna': { mount: 'yoke', legs: 4, isSimple: true }, '7 m antenna': { mount: 'yoke', legs: 4, isSimple: true } },
  gmrt: { '': { mount: 'pedestal', legs: 4, focalRatio: 0.412, isMesh: true, axisHeight: 19, isSimple: true } },
  'meerkat-ska-mid': { 'MeerKAT dish': { mount: 'offset' } },
  'allen-telescope-array': { '': { mount: 'offset' } },
};

function dishSpec(site, { name, dims }) {
  const kinds = DISHES[site.id];
  const kind = kinds && kinds[Object.keys(kinds).find(start => name.startsWith(start))];
  const diameter = dims.dishDiameterM ?? dims.reflectorDiameterM ?? dims.apertureDiameterM;
  if (!kind || !diameter) return null;
  return clean({
    type: 'dish', ...kind, diameter,
    overallHeight: dims.overallHeightM ?? dims.maxHeightM ?? dims.heightM,
    subreflector: dims.subreflectorDiameterM ?? dims.secondaryDiameterM,
    track: dims.azimuthTrackDiameterM ?? dims.trackDiameterM,
    gearRadius: dims.elevationGearRadiusM,
    towerHeight: dims.towerHeightM,
  });
}

// ─── Telescope buildings ─────────────────────────────────────

/** Where the fixed building ends and the turning part begins follows photographs; so does the skin. */
const ENCLOSURES = {
  'Keck I': { shape: 'dome', diameter: 37, height: 33.9, base: 9 },
  'Keck II': { shape: 'dome', diameter: 37, height: 33.9, base: 9 },
  'Subaru Telescope': { shape: 'cylinder', diameter: 40, height: 43, base: 13, skin: 'silver' },
  'Gemini North': { shape: 'dome', diameter: 36, height: 46, base: 15, slit: 10, skin: 'silver' },
  'Gemini South': { shape: 'dome', diameter: 36, height: 46, base: 15, slit: 10, skin: 'silver' },
  'VLT UT1 Antu': { shape: 'cylinder', diameter: 29, height: 28.5, base: 9, slit: 9.5, skin: 'silver' },
  'VLT UT2 Kueyen': { shape: 'cylinder', diameter: 29, height: 28.5, base: 9, slit: 9.5, skin: 'silver' },
  'VLT UT3 Melipal': { shape: 'cylinder', diameter: 29, height: 28.5, base: 9, slit: 9.5, skin: 'silver' },
  'VLT UT4 Yepun': { shape: 'cylinder', diameter: 29, height: 28.5, base: 9, slit: 9.5, skin: 'silver' },
  'ELT dome and telescope': { shape: 'dome', diameter: 93, height: 80, base: 11, slit: 41, skin: 'silver', ribs: 36 },
  'ESO 3.6-metre telescope': { shape: 'dome', diameter: 31.1, height: 41.2, base: 26 },
  'New Technology Telescope (NTT)': { shape: 'octagon', diameter: 17, height: 18, base: 4.5 },
  'Gran Telescopio Canarias (GTC)': { shape: 'dome', diameter: 35, height: 41, base: 17, slit: 13, skin: 'silver', ribs: 24 },
  'Hale Telescope (200-inch)': { shape: 'dome', diameter: 42, height: 41, base: 15 },
  'Nicholas U. Mayall 4-metre Telescope': { shape: 'dome', diameter: 33, height: 56.2, base: 37, skin: 'silver', baseDiameter: 28 },
  'Anglo-Australian Telescope (AAT)': { shape: 'dome', diameter: 36, height: 50, base: 30, slit: 6, ribs: 40, baseDiameter: 36.5 },
  '3.6-metre Devasthal Optical Telescope (DOT)': { shape: 'cylinder', diameter: 16.5, height: 32, base: 19, slit: 4.2, skin: 'silver' },
};

const LANDMARKS = {
  'FAST main reflector': 'fast', 'Lovell Telescope (Mark IA)': 'lovell', 'Green Bank Telescope': 'green-bank',
  'CHIME cylinders': 'chime', 'Main ring reflector': 'ratan-600',
};

function specOf(site, hardware) {
  if (LANDMARKS[hardware.name]) return { type: 'landmark', name: LANDMARKS[hardware.name] };
  if (ENCLOSURES[hardware.name]) return { type: 'enclosure', ...ENCLOSURES[hardware.name] };
  return dishSpec(site, hardware);
}

// ─── Everything at one site ──────────────────────────────────

/** Positions are metres [east, north] from the place's origin. */
export function modelsOf(site, place) {
  const inPlace = position => round(offsetFrom(place, position));
  const hardware = site.hardware.flatMap((item, index) => {
    const spec = specOf(site, item);
    if (!spec) return [];
    const { antennaPositions, antennaOffsetsM, lat, lon } = item;
    if (!antennaPositions && !antennaOffsetsM && lat == null) return [];
    const own = lat == null ? null : inPlace({ lat, lon });
    const positions = antennaPositions?.map(([la, lo]) => inPlace({ lat: la, lon: lo }))
      ?? antennaOffsetsM?.map(([east, north]) => round([own[0] + east, own[1] + north]))
      ?? [own];
    return [{ name: item.name, hardware: index, spec, positions }];
  });
  const [padEast, padNorth] = inPlace(site);
  const structures = (STRUCTURES[site.id] ?? []).map(({ name, at, turn = 0, source, spec }) => ({
    name, source, turn, spec: { type: 'structure', ...spec }, positions: [round([padEast + at[0], padNorth + at[1]])],
  }));
  return [...hardware, ...structures];
}
