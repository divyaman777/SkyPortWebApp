/**
 * When each craft reached the world it orbits: the first day from which it
 * stays bound to that world in JPL Horizons. For craft that are not listed here,
 * scripts/build-spacecraft.mjs uses the first orbit in GCAT (craft-facts.json).
 * `until`: the day it burned up or crashed.
 */
export const ARRIVALS = {
  lro: { since: '2009-06-23' },
  'chandrayaan-2': { since: '2019-08-20' },
  danuri: { since: '2022-12-13' },
  'artemis-p1': { since: '2011-06-24' },
  'artemis-p2': { since: '2011-07-15' },
  'mars-reconnaissance-orbiter': { since: '2006-03-11' },
  'mars-odyssey': { since: '2001-10-24' },
  maven: { since: '2014-09-22' },
  'mars-express': { since: '2003-12-25' },
  'trace-gas-orbiter': { since: '2016-10-19' },
  hope: { since: '2021-02-09' },
  mangalyaan: { since: '2014-09-24' },
  'venus-express': { since: '2006-04-11', until: '2015-01-31' },
  akatsuki: { since: '2015-12-07' },
  messenger: { since: '2011-03-18', until: '2015-04-30' },
  cassini: { since: '2004-07-01', until: '2017-09-15' },
  galileo: { since: '1995-12-08', until: '2003-09-21' },
  dawn: { since: '2015-03-06' },
};

/** Where to look at missions that are over: a day on which their path is recorded, close to where they were going. */
export const SEEN_ON = {
  cassini: '2004-06-29', galileo: '1995-12-06', messenger: '2011-03-16', rosetta: '2014-11-12', 'venus-express': '2006-04-09',
  akatsuki: '2015-12-05', maven: '2014-09-20', mangalyaan: '2014-09-22', 'mars-odyssey': '2001-10-22', dart: '2022-09-25',
  hayabusa: '2010-06-12', 'deep-impact': '2005-07-04', stardust: '2004-01-02', 'mariner-2': '1962-12-14', 'deep-space-1': '2001-09-22',
  genesis: '2004-09-07', 'stereo-b': '2014-10-01', 'marco-a': '2018-11-26', 'marco-b': '2018-11-26', wmap: '2003-02-11',
  'lisa-pathfinder': '2016-06-07', 'artemis-i': '2022-11-21', 'artemis-ii': '2026-04-06',
};

/** Contact was lost where several ways were open to them. */
export const LOST_ANYWHERE = ['mars-observer', 'equuleus'];

/** Not shown: rocket stages, copies of something shown on the ground, and craft of which too little is known. */
export const LEFT_OUT = [
  'apollo-10-snoopy', 'apollo-8-s-ivb', 'apollo-10-s-ivb', 'apollo-11-s-ivb', 'apollo-12-s-ivb', 'apollo-11-eagle',
  'tiandu-1', 'change-6-orbiter', 'change-5-orbiter', 'chandrayaan-3-propulsion-module', 'queqiao', 'dro-b', 'change-5-t1',
];
