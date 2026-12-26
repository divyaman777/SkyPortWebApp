/**
 * What scripts/build-tracks.mjs records, and for which years. `passes` lists
 * the planets an object comes so close to that its path is stored relative to
 * them. A spacecraft's path ends where it went into orbit around its target:
 * from there on the app shows it at that world, or on its `orbit` for the time
 * that is recorded.
 *
 * scripts/refresh-paths.mjs carries the paths of spacecraft on, past `to`. For
 * those on their way into orbit, `arrivesAt` names the planet where that has to
 * stop; `hasArrived` marks those that are there.
 */

const spacecraft = (id, horizons, from, to, passes = []) => ({ id, horizons: String(horizons), from, to, passes, toleranceKm: 30000, isSpacecraft: true });
const arriving = (planet, craft) => ({ ...craft, arrivesAt: planet });
const comet = (id, designation, from, to) => ({ id, horizons: `DES=${designation};CAP;NOFRAG;`, from, to, toleranceKm: 100000 });
const asteroid = (id, number, from = '1990-01-01', to = '2060-01-01', passes = []) => ({ id, horizons: String(number).endsWith('I') ? `DES=${number};` : `${number};`, from, to, passes, toleranceKm: 100000 });
const dwarfPlanet = (id, number) => asteroid(id, number, '1950-01-01', '2080-01-01');

/** Craft that stay within a few million kilometres of Earth, where they turn slowly. */
const nearEarth = (id, horizons, from, to) => ({ ...spacecraft(id, horizons, from, to, ['earth']), stepsPerDay: 8 });

/** Craft whose mission is over. Their paths are only loaded when somebody asks for one. */
export const TRACKED_PAST = [
  spacecraft('cassini', -82, '1997-10-16', '2004-06-30', ['venus', 'earth', 'jupiter']),
  spacecraft('galileo', -77, '1989-10-20', '1995-12-07', ['venus', 'earth']),
  spacecraft('messenger', -236, '2004-08-04', '2011-03-17', ['earth', 'venus']),
  spacecraft('rosetta', -226, '2004-03-03', '2016-09-29', ['earth', 'mars']),
  spacecraft('dawn', -203, '2007-09-28', '2015-03-05', ['mars']),
  spacecraft('venus-express', -248, '2005-11-10', '2006-04-10', ['earth']),
  spacecraft('akatsuki', -5, '2010-05-22', '2015-12-06', ['venus']),
  spacecraft('maven', -202, '2013-11-20', '2014-09-21', ['earth']),
  spacecraft('mangalyaan', -3, '2013-12-02', '2014-09-23', ['earth']),
  spacecraft('mars-odyssey', -53, '2001-04-08', '2001-10-23', ['earth']),
  spacecraft('dart', -135, '2021-11-25', '2022-09-26', ['earth']),
  spacecraft('hayabusa', -130, '2009-01-27', '2010-06-13', ['earth']),
  spacecraft('deep-impact', -140, '2005-01-13', '2013-08-08', ['earth']),
  spacecraft('stardust', -29, '1999-02-08', '2011-03-12', ['earth']),
  spacecraft('mariner-2', -2, '1962-08-28', '1962-12-31', ['venus']),
  spacecraft('deep-space-1', -30, '1998-10-25', '2001-12-18', ['earth']),
  spacecraft('genesis', -47, '2001-08-12', '2004-09-08', ['earth']),
  spacecraft('stereo-b', -235, '2006-12-20', '2018-10-17', ['earth']),
  spacecraft('marco-a', -65, '2018-05-06', '2019-01-04', ['mars']),
  spacecraft('marco-b', -66, '2018-05-06', '2018-12-29', ['mars']),
  nearEarth('wmap', -165, '2001-07-01', '2009-04-07'),
  nearEarth('lisa-pathfinder', -141043, '2015-12-04', '2017-06-30'),
  { ...nearEarth('artemis-i', -1023, '2022-11-17', '2022-12-11'), stepsPerDay: 96 },
  { ...nearEarth('artemis-ii', -1024, '2026-04-02T02:00:00Z', '2026-04-10T23:00:00Z'), stepsPerDay: 96 },
];

export const TRACKED = [
  spacecraft('voyager-1', -31, '1977-09-07', '2080-01-01', ['jupiter', 'saturn']),
  spacecraft('voyager-2', -32, '1977-08-22', '2080-01-01', ['jupiter', 'saturn', 'uranus', 'neptune']),
  spacecraft('pioneer-10', -23, '1972-03-05', '2049-12-01', ['jupiter']),
  spacecraft('pioneer-11', -24, '1973-04-08', '2049-12-01', ['jupiter', 'saturn']),
  spacecraft('new-horizons', -98, '2006-01-21', '2049-12-01', ['jupiter', 'pluto']),
  spacecraft('parker', -96, '2018-08-14', '2032-12-01', ['venus']),
  spacecraft('solar-orbiter', -144, '2020-02-12', '2030-11-01', ['venus', 'earth']),
  // JPL's plan for its orbits ends in September 2028; the years before 2026 would take too many points
  { ...spacecraft('juno', -61, '2011-08-07', '2016-07-04', ['earth', 'jupiter']), orbit: { planet: 'jupiter', from: '2026-10-01', to: '2028-09-01' } },
  arriving('jupiter', spacecraft('europa-clipper', -159, '2024-10-16', '2030-04-01', ['mars', 'earth', 'jupiter'])),
  arriving('jupiter', spacecraft('juice', -28, '2023-04-16', '2031-07-15', ['earth', 'venus', 'jupiter'])),
  { ...spacecraft('bepicolombo', -121, '2018-10-22', '2026-11-15', ['earth', 'venus']), hasArrived: true },
  spacecraft('lucy', -49, '2021-10-18', '2033-03-01', ['earth']),
  spacecraft('psyche', -255, '2023-10-15', '2029-02-01', ['mars']),
  spacecraft('hera', -91, '2024-10-09', '2027-01-10', ['mars']),
  spacecraft('hayabusa2', -37, '2014-12-05', '2027-03-01', ['earth']),
  spacecraft('osiris-apex', -64, '2016-09-10', '2030-03-01', ['earth']),

  nearEarth('james-webb', -170, '2021-12-26', '2031-12-01'),
  nearEarth('euclid', -680, '2023-07-02', '2031-10-01'),
  nearEarth('roman', -211, '2026-08-31', '2028-12-19'),
  nearEarth('soho', -21, '2016-01-01', '2027-01-31'),
  nearEarth('wind', -8, '2016-01-01', '2027-02-27'),
  nearEarth('ace', -92, '2016-01-01', '2027-03-01'),
  nearEarth('dscovr', -78, '2016-01-01', '2027-01-10'),
  nearEarth('aditya-l1', -156, '2023-09-20', '2027-03-22'),
  nearEarth('imap', -43, '2025-09-25', '2027-01-24'),
  nearEarth('solar-1', -231, '2025-09-25', '2028-05-18'),
  nearEarth('carruthers', -171, '2025-09-25', '2028-03-18'),
  spacecraft('stereo-a', -234, '2006-12-20', '2027-04-01', ['earth']),
  spacecraft('gaia', -139479, '2013-12-20', '2050-01-01', ['earth']),
  spacecraft('kepler', -227, '2009-03-08', '2060-01-01', ['earth']),
  spacecraft('spitzer', -79, '2003-08-26', '2060-01-01', ['earth']),
  spacecraft('ulysses', -55, '1990-10-08', '2049-12-01', ['jupiter']),
  spacecraft('herschel', -486, '2009-05-15', '2049-12-01', ['earth']),
  spacecraft('planck', -489, '2009-05-15', '2049-12-01', ['earth']),
  spacecraft('tesla-roadster', -143205, '2018-02-08', '2060-01-01', ['earth']),
  arriving('mars', spacecraft('escapade-blue', -9, '2025-11-14', '2027-09-05', ['earth'])),
  arriving('mars', spacecraft('escapade-gold', -10, '2025-11-14', '2027-09-05', ['earth'])),
  arriving('mars', spacecraft('mmx', -239, '2026-10-21', '2027-01-15', ['earth'])),
  spacecraft('biosentinel', -70007, '2022-11-17', '2028-01-01', ['earth']),
  spacecraft('lunar-trailblazer', -242, '2025-03-01', '2050-01-01', ['earth']),
  spacecraft('lunar-flashlight', -164, '2022-12-12', '2037-12-01', ['earth']),
  spacecraft('clementine', -40000, '1995-05-16', '2060-01-01'),

  comet('halley', '1P', '1950-01-01', '2080-01-01'),
  comet('encke', '2P', '2000-01-01', '2060-01-01'),
  comet('churyumov-gerasimenko', '67P', '2000-01-01', '2060-01-01'),
  comet('pons-brooks', '12P', '1950-01-01', '2080-01-01'),
  comet('swift-tuttle', '109P', '1970-01-01', '2080-01-01'),
  comet('tempel-tuttle', '55P', '1960-01-01', '2080-01-01'),
  comet('hale-bopp', 'C/1995 O1', '1985-01-01', '2060-01-01'),
  comet('neowise', 'C/2020 F3', '2010-01-01', '2050-01-01'),
  comet('tsuchinshan-atlas', 'C/2023 A3', '2015-01-01', '2050-01-01'),
  comet('borisov', 'C/2019 Q4', '2010-01-01', '2050-01-01'),
  comet('atlas-interstellar', 'C/2025 N1', '2015-01-01', '2050-01-01'),
  // The brightest ones expected before mid-2028, by JPL's magnitudes
  comet('c2026-o1', 'C/2026 O1', '2022-01-01', '2032-01-01'),
  comet('c2026-c1', 'C/2026 C1', '2022-01-01', '2033-01-01'),
  comet('c2025-y1', 'C/2025 Y1', '2022-01-01', '2032-01-01'),

  dwarfPlanet('ceres', 1), dwarfPlanet('eris', 136199), dwarfPlanet('haumea', 136108), dwarfPlanet('makemake', 136472),
  dwarfPlanet('sedna', 90377), dwarfPlanet('quaoar', 50000), dwarfPlanet('gonggong', 225088),
  asteroid('vesta', 4), asteroid('pallas', 2), asteroid('hygiea', 10), asteroid('psyche-asteroid', 16),
  asteroid('eros', 433), asteroid('bennu', 101955), asteroid('ryugu', 162173), asteroid('itokawa', 25143),
  asteroid('didymos', 65803), asteroid('apophis', 99942, '2000-01-01', '2060-01-01', ['earth']),
  asteroid('arrokoth', 486958), asteroid('oumuamua', '1I', '2010-01-01', '2050-01-01'),
];
