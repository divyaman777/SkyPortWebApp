/**
 * Spacecraft in orbit around the Moon and the planets, with their JPL Horizons
 * numbers. `to` is where JPL's prediction ends, if that is before 2028; `step`
 * is days between records, shorter for orbits that change quickly.
 */
export const ORBITERS = [
  { id: 'lro', horizons: '-85', host: 'moon', step: 0.5 },
  { id: 'chandrayaan-2', horizons: '-152', host: 'moon', step: 0.5, to: '2027-01-29' },
  { id: 'danuri', horizons: '-155', host: 'moon', step: 0.5, to: '2027-06-30' },
  { id: 'artemis-p1', horizons: '-192', host: 'moon', step: 0.5, to: '2027-01-20' },
  { id: 'artemis-p2', horizons: '-193', host: 'moon', step: 0.5, to: '2027-01-20' },
  { id: 'mars-reconnaissance-orbiter', horizons: '-74', host: 'mars', step: 1, to: '2027-05-06' },
  { id: 'mars-express', horizons: '-41', host: 'mars', step: 1 },
  { id: 'trace-gas-orbiter', horizons: '-143', host: 'mars', step: 1 },
  { id: 'hope', horizons: '-62', host: 'mars', step: 1, to: '2027-04-14' },
];
