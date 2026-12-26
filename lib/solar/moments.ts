/**
 * Events worth travelling in time for. The moment is when the two bodies were
 * or will be closest, from the recorded JPL paths (tests/solar.test.ts checks
 * each); eclipses are at the greatest eclipse given by NASA.
 */

export interface Moment {
  id: string;
  title: string;
  /** UTC */
  time: string;
  /** What to fly to. */
  bodyId: string;
  /** What it comes closest to; none for eclipses. */
  closestTo?: string;
  /** Opens this much earlier: probes met most planets from the sunny side and were closest over the night. */
  minutesBefore?: number;
}

export const MOMENTS: Moment[] = [
  { id: 'halley-2061', title: 'Halley returns', time: '2061-07-28T17:00:00Z', bodyId: 'halley', closestTo: 'sun' },
  { id: 'apophis', title: 'Asteroid Apophis skims past Earth', time: '2029-04-13T21:45:00Z', bodyId: 'apophis', closestTo: 'earth' },
  { id: 'eclipse-2027', title: 'Total solar eclipse over Egypt', time: '2027-08-02T10:06:00Z', bodyId: 'earth' },
  { id: 'juno-2027', title: 'Juno dives past Jupiter', time: '2027-01-17T23:16:00Z', bodyId: 'juno', closestTo: 'jupiter', minutesBefore: 60 },
  { id: 'eclipse-2026', title: 'Total solar eclipse over Iceland and Spain', time: '2026-08-12T17:46:00Z', bodyId: 'earth' },
  { id: 'atlas', title: '3I/ATLAS, from another star, rounds the Sun', time: '2025-10-29T12:20:00Z', bodyId: 'atlas-interstellar', closestTo: 'sun' },
  { id: 'parker', title: 'Parker’s record dive to the Sun', time: '2024-12-24T11:45:00Z', bodyId: 'parker', closestTo: 'sun' },
  { id: 'neowise', title: 'Comet NEOWISE rounds the Sun', time: '2020-07-03T16:00:00Z', bodyId: 'neowise', closestTo: 'sun' },
  { id: 'pluto', title: 'New Horizons at Pluto', time: '2015-07-14T11:50:00Z', bodyId: 'new-horizons', closestTo: 'pluto', minutesBefore: 15 },
  { id: 'hale-bopp', title: 'Comet Hale–Bopp at its best', time: '1997-04-01T05:00:00Z', bodyId: 'hale-bopp', closestTo: 'sun' },
  { id: 'neptune', title: 'Voyager 2 at Neptune', time: '1989-08-25T03:55:00Z', bodyId: 'voyager-2', closestTo: 'neptune', minutesBefore: 40 },
  { id: 'halley-1986', title: 'Halley’s last visit', time: '1986-02-09T11:30:00Z', bodyId: 'halley', closestTo: 'sun' },
  { id: 'uranus', title: 'Voyager 2 at Uranus', time: '1986-01-24T17:58:00Z', bodyId: 'voyager-2', closestTo: 'uranus', minutesBefore: 90 },
  { id: 'saturn', title: 'Voyager 1 at Saturn', time: '1980-11-12T23:46:00Z', bodyId: 'voyager-1', closestTo: 'saturn', minutesBefore: 180 },
  { id: 'jupiter', title: 'Voyager 1 at Jupiter', time: '1979-03-05T12:02:00Z', bodyId: 'voyager-1', closestTo: 'jupiter', minutesBefore: 180 },
];
