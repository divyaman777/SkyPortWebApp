/**
 * starlink-data.ts
 *
 * Published facts about the Starlink constellation. The satellites themselves
 * are real: they come from the catalogue (lib/catalog.ts).
 * Sources: FCC filings, SpaceX public data, ITU filings.
 */

export const STARLINK_SPECS = {
  operator: 'SpaceX',
  constellation: 'Starlink',
  coverage: '150+ countries',
  subscribers: '10M+',

  // v2 Mini, the most common version in orbit
  launchMassKg: '~800',
  bodyDimensions: '4.1m × 2.7m',
  solarArraySpan: '~30m',
  powerKw: '12–14',
  propulsion: 'Hall-effect (Argon)',
  designLifeYears: '~5',
  perSatThroughputGbps: '60–80',

  laserTerminals: 4,
  intraPlaneLinks: 2,
  crossPlaneLinks: 2,
  userBand: 'Ku-band (10.7–12.7 / 14.0–14.5 GHz)',
  gatewayBand: 'Ka-band (17.8–19.3 / 27.5–30.0 GHz)',
  eBand: 'E-band (71–76 / 81–86 GHz)',

  launchVehicle: 'Falcon 9',
  satsPerLaunch: '23–29',
};
