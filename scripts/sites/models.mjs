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

/** The antenna's design, by site, then by the start of the hardware's name. '' matches the rest. */
const DISHES = {
  'dsn-goldstone': { 'DSS-14': 'dsn-70m', 'DSS-13': 'beam-waveguide', 'DSS-15': 'dsn-hef', '': 'dsn-34m' },
  'dsn-madrid': { 'DSS-63': 'dsn-70m', 'DSS-65': 'dsn-hef', '': 'dsn-34m' },
  'dsn-canberra': { 'DSS-43': 'dsn-70m', 'DSS-45': 'dsn-hef', '': 'dsn-34m' },
  'esa-new-norcia': { 'NNO-2': 'stub-pedestal', '': 'esa-35m' },
  'esa-cebreros': { '': 'esa-35m' },
  'esa-malargue': { '': 'esa-35m' },
  'isro-idsn-byalalu': { 'IDSN-32': 'beam-waveguide', '': 'stout-pedestal' },
  'jaxa-usuda': { '': 'usuda' },
  'jaxa-misasa': { '': 'misasa' },
  'cn-jiamusi': { '': 'jiamusi' },
  'cn-kashgar': { '': 'turning-head-35m' },
  'cn-neuquen': { '': 'turning-head-35m' },
  'esa-kiruna': { '': 'tapered-tower' },
  'nasa-white-sands-complex': { 'End-to-end': 'stub-pedestal', '': 'flared-cylinder' },
  'noaa-fairbanks-gilmore-creek': { '26 m': 'crossed-axes', '21 m': 'round-tower', '13 m': 'slim-pedestal', '': 'stub-pedestal' },
  'nasa-wallops-ground-station': { '': 'tapered-tower' },
  'noaa-wallops-cdas': { '26 m': 'crossed-axes', '18 m': 'horn-fed', HR: 'stout-pedestal', '14.2 m': 'on-building', '13 m': 'slim-pedestal', '': 'stub-pedestal' },
  effelsberg: { '': 'effelsberg' },
  'parkes-murriyang': { '': 'parkes' },
  'sardinia-radio-telescope': { '': 'sardinia' },
  'tianma-65m': { '': 'tianma' },
  'nobeyama-45m': { '': 'nobeyama' },
  'iram-30m': { '': 'iram-30m' },
  vla: { 'VLA antenna': 'vla' },
  alma: { '12 m antenna': 'alma', '7 m antenna': 'alma' },
  gmrt: { '': 'gmrt' },
  'meerkat-ska-mid': { 'MeerKAT dish': 'meerkat' },
  'allen-telescope-array': { '': 'ata' },
};

function dishSpec(site, { name, dims }) {
  const designs = DISHES[site.id];
  const design = designs?.[Object.keys(designs).find(start => name.startsWith(start))];
  const diameter = dims.dishDiameterM ?? dims.reflectorDiameterM ?? dims.apertureDiameterM;
  if (!design || !diameter) return null;
  return clean({
    type: 'dish', design, diameter,
    focal: dims.focalLengthM ?? dims.focusHeightAboveDishCentreM,
    subreflector: dims.subreflectorDiameterM ?? dims.secondaryDiameterM,
    axle: dims.elevationAxisHeightM ?? dims.elevationAxisAboveWeatherStationM ?? dims.pedestalAndYokeHeightM,
    overallHeight: dims.overallHeightM ?? dims.maxHeightM,
    track: dims.azimuthTrackDiameterM ?? dims.trackDiameterM,
    gearRadius: dims.elevationGearRadiusM,
    towerHeight: dims.towerHeightM,
    dishHeight: dims.dishCentreHeightM,
    slewRing: dims.slewRingDiameterM,
    // The one BWG antenna on three legs
    legs: name === 'DSS-13' ? 3 : null,
  });
}

// ─── Telescope buildings ─────────────────────────────────────

/** The building's design. Sizes come from the fact sheets, except where a laser scan shows another height. */
const ENCLOSURES = {
  'Keck I': { design: 'keck' },
  'Keck II': { design: 'keck' },
  'Subaru Telescope': { design: 'subaru' },
  // 46 m is published; the USGS laser scan of 2017 shows its top 39.5 m above the ground beside it
  'Gemini North': { design: 'gemini-north', height: 39.5 },
  'Gemini South': { design: 'gemini', height: 39.5 },
  'Canada-France-Hawaii Telescope (CFHT)': { design: 'cfht' },
  'NASA Infrared Telescope Facility (IRTF)': { design: 'irtf' },
  'United Kingdom Infrared Telescope (UKIRT)': { design: 'ukirt' },
  'University of Hawaii 2.2-metre telescope (UH88)': { design: 'uh88' },
  'James Clerk Maxwell Telescope (JCMT)': { design: 'jcmt' },
  'VLT UT1 Antu': { design: 'vlt' },
  'VLT UT2 Kueyen': { design: 'vlt' },
  'VLT UT3 Melipal': { design: 'vlt' },
  'VLT UT4 Yepun': { design: 'vlt' },
  'ELT dome and telescope': { design: 'elt' },
  'ESO 3.6-metre telescope': { design: 'eso36' },
  'New Technology Telescope (NTT)': { design: 'ntt' },
  'Gran Telescopio Canarias (GTC)': { design: 'gtc' },
  'Hale Telescope (200-inch)': { design: 'hale' },
  'Nicholas U. Mayall 4-metre Telescope': { design: 'mayall' },
  'Anglo-Australian Telescope (AAT)': { design: 'aat' },
  'Hobby-Eberly Telescope (HET)': { design: 'het' },
  // 40 m is published for the turning part alone; the scan of 2016 shows its top 51.4 m above the ground
  'Large Binocular Telescope': { design: 'lbt', height: 51.4 },
  '3.6-metre Devasthal Optical Telescope (DOT)': { design: 'devasthal' },
  // Its height is not published: measured in a photo against the published width of the dome
  'SALT telescope and dome': { design: 'salt', height: 28.3 },
  // 45.2 m by 53 m is published; the outline on the map is 49.6 m wide, and photos show 45.7 m above the ground
  'BTA-6': { design: 'bta', diameter: 49.6, height: 45.7 },
  // Nothing is published about these two buildings: measured on the map, in a satellite view and in photos
  'Himalayan Chandra Telescope (HCT)': { design: 'hct', diameter: 11.2, height: 16.7 },
  'GROWTH-India Telescope': { design: 'growth-india', diameter: 4.8, height: 8.6 },
  // Nothing but its optics is published: the frame that its dome rolls on, and the top of the tall tower
  LAMOST: { design: 'lamost', diameter: 41.6, height: 46, mirror: 5.72 },
  // Measured in photos and a satellite view against the published 60 m between the two
  'Walter Baade Telescope (Magellan I)': { design: 'baade', diameter: 22, height: 20.8 },
  'Landon T. Clay Telescope (Magellan II)': { design: 'clay', diameter: 22, height: 20.8 },
};

function enclosureSpec({ name, dims }) {
  return clean({
    type: 'enclosure',
    diameter: dims.enclosureDiameterM ?? dims.domeDiameterM ?? dims.enclosureBaseDiameterM ?? dims.carouselDiameterM ?? dims.enclosureDepthM,
    height: dims.domeTopHeightM ?? dims.totalBuildingHeightM ?? dims.buildingHeightM ?? dims.enclosureHeightM ?? dims.domeHeightM ?? dims.carouselHeightM,
    mirror: dims.primaryMirrorM ?? dims.dishDiameterM,
    slit: dims.slitWidthM ?? dims.slitApertureM ?? dims.shutterWidthM,
    ...ENCLOSURES[name],
  });
}

const LANDMARKS = {
  'FAST main reflector': 'fast', 'Lovell Telescope (Mark IA)': 'lovell', 'Green Bank Telescope': 'green-bank',
  'CHIME cylinders': 'chime', 'Main ring reflector': 'ratan-600',
};

function specOf(site, hardware) {
  if (LANDMARKS[hardware.name]) return { type: 'landmark', name: LANDMARKS[hardware.name] };
  if (ENCLOSURES[hardware.name]) return enclosureSpec(hardware);
  return dishSpec(site, hardware);
}

// ─── Fields of antennas without a dish ───────────────────────

const FIXED_ANTENNAS = {
  'High-band antenna tiles (110 to 250 MHz)': { kind: 'lofar-tile', label: 'High-band tiles' },
  'Low-band antennas (10 to 90 MHz)': { kind: 'lofar-dipole', label: 'Low-band antennas' },
  'SKA-Low antenna (SKALA4 type)': { kind: 'skala', label: 'Station' },
};

/** One model for each field, since the fields are turned differently. */
function fieldsOf({ name, antennaFields, antennaOffsetsM, fieldTileRotationDeg }, index, [east, north]) {
  const { kind, label } = FIXED_ANTENNAS[name];
  const perField = antennaOffsetsM.length / antennaFields.length;
  return antennaFields.map((field, k) => ({
    name: `${label} ${field}`, hardware: index,
    spec: clean({ type: 'fixed-antenna', kind, heading: fieldTileRotationDeg?.[field] }),
    positions: antennaOffsetsM.slice(k * perField, (k + 1) * perField).map(([e, n]) => [east + e, north + n].map(x => Number(x.toFixed(2)))),
  }));
}

// ─── Everything at one site ──────────────────────────────────

/** Positions are metres [east, north] from the place's origin. */
export function modelsOf(site, place) {
  const inPlace = position => round(offsetFrom(place, position));
  const hardware = site.hardware.flatMap((item, index) => {
    if (FIXED_ANTENNAS[item.name]) return fieldsOf(item, index, inPlace(item));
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
  const structures = (STRUCTURES[site.id] ?? []).map(({ name, at, groundAt, turn = 0, source, spec }) => ({
    name, source, turn, spec: { type: 'structure', ...spec }, positions: [round([padEast + at[0], padNorth + at[1]])],
    ...(groundAt && { groundAt: round([padEast + groundAt[0], padNorth + groundAt[1]]) }),
  }));
  return [...hardware, ...structures];
}
