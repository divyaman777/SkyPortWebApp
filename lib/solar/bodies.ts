/**
 * bodies.ts
 *
 * The solar system's worlds, comets and spacecraft: what they are and where
 * their picture comes from. Every measured number comes from facts.json
 * (scripts/build-body-facts.mjs), never from here.
 */

import craftJson from './craft.json';
import factsJson from './facts.json';
import landedJson from './landed.json';
import unplacedJson from './unplaced.json';

export type BodyKind = 'star' | 'planet' | 'dwarf' | 'moon' | 'asteroid' | 'comet' | 'interstellar' | 'craft' | 'landed';

export interface BodyFacts {
  radiusKm?: number;
  /** Half-axes: towards longitude 0, towards 90° E, towards the pole. */
  radiiKm?: number[];
  massKg?: number;
  density?: number;
  gravity?: number;
  escapeKmS?: number;
  /** Turns once in this many days; negative = backwards. */
  spinDays?: number;
  yearDays?: number;
  distanceKm?: number;
  eccentricity?: number;
  perihelionAu?: number;
  aphelionAu?: number;
  extentKm?: string;
  poleRaDec?: number[];
  spinDeg?: number[];
  discovered?: string;
  discoverer?: string;
  source?: string;
}

export interface SolarBody {
  id: string;
  name: string;
  kind: BodyKind;
  /** The world it orbits; none = the Sun. */
  parent?: string;
  /** Colour of its dot, label and orbit. */
  color: string;
  /** File in public/textures/solar/ */
  map?: string;
  /** A second map of what lies under its clouds. */
  hiddenMap?: { map: string; label: string };
  about: string;
  /** Who took the pictures on it, and what to know about them. */
  picture?: string;
  /**
   * Spacecraft: the 3D model in public/models/, how many metres of it to fit into the view, and what its front
   * looks at. A telescope that must stay in its own shade turns its underside to the Sun ('away-from-sun-line').
   * `by` is the author of a simplified model; without it, it is NASA's own.
   */
  model?: { file: string; metres: number; faces: 'earth' | 'sun' | 'down' | 'away-from-sun-line'; by?: string };
  launched?: string;
  /** Spacecraft that went into orbit around another world: from when, and until it burned up or crashed. */
  inOrbit?: { world: string; since: string; until?: string };
  /**
   * Spacecraft without a known place, and why: silent on its way around the Sun, lost nobody
   * knows where, followed by a team that does not publish its path, or burned up.
   */
  untracked?: 'silent' | 'lost' | 'unpublished' | 'gone';
  /** For missions that are over: a day on which they can be seen near their goal. */
  seenOn?: string;
  /** Things people have left on another world (`parent`): where they are, in degrees. */
  place?: { lat: number; lon: number };
  source?: string;
  facts: BodyFacts;
}

const FACTS = factsJson as Record<string, BodyFacts>;
type Entry = Omit<SolarBody, 'facts'>;

const USGS = 'USGS Astrogeology';
const NEVER_SEEN = 'No spacecraft has been there. Its size is measured, its surface is unknown, so it is drawn plain.';

const STAR: Entry[] = [
  { id: 'sun', name: 'Sun', kind: 'star', color: '#fff3d6', about: 'The star that holds everything here together. Light takes about 8 minutes and 20 seconds from here to Earth.' },
];

const PLANETS: Entry[] = [
  { id: 'mercury', name: 'Mercury', kind: 'planet', color: '#b9a893', map: 'mercury', about: 'The smallest planet and the closest to the Sun. It has almost no air, so its cratered ground is seen exactly as it is.', picture: `NASA MESSENGER, mapped by ${USGS}.` },
  { id: 'venus', name: 'Venus', kind: 'planet', color: '#f3e7c4', about: 'Covered from pole to pole by bright clouds of sulphuric acid. To the eye it is nearly blank. Radar can see the ground below.', hiddenMap: { map: 'venus-radar', label: 'Radar view under the clouds' }, picture: 'Colour from its measured reflectivity. Under the clouds: Magellan radar, in false colour.' },
  { id: 'earth', name: 'Earth', kind: 'planet', color: '#7fb4ff', about: 'Home. The only world where we know of life.', picture: 'NASA Blue Marble, city lights and clouds.' },
  { id: 'mars', name: 'Mars', kind: 'planet', color: '#e08a55', map: 'mars', about: 'A cold desert with polar ice caps, the tallest volcano known and a canyon as long as a continent.', picture: `NASA Viking orbiters, mapped by ${USGS}. Hues adjusted to its measured colour.` },
  { id: 'jupiter', name: 'Jupiter', kind: 'planet', color: '#e6cfae', map: 'jupiter', about: 'The largest planet, more massive than all the others together. The Great Red Spot is a storm wider than Earth.', picture: 'Hubble (OPAL), 11 and 12 December 2025. The clouds have moved since.' },
  { id: 'saturn', name: 'Saturn', kind: 'planet', color: '#ead9a4', map: 'saturn', about: 'Its main rings are countless pieces of water ice. They span 273,000 km, about 70% of the way from Earth to the Moon, yet are mostly only about 10 metres thick.', picture: 'Hubble (OPAL), September 2026. Rings: brightness and thickness measured by Cassini.' },
  { id: 'uranus', name: 'Uranus', kind: 'planet', color: '#a9d8de', map: 'uranus', about: 'It lies on its side, so each pole has about 42 years of day and then 42 years of night.', picture: 'Hubble (OPAL), November 2024. The southern half was in the dark and is drawn plain.' },
  { id: 'neptune', name: 'Neptune', kind: 'planet', color: '#86b4e6', map: 'neptune', about: 'The farthest planet. It was found in 1846 where calculations said it had to be.', picture: 'Hubble (OPAL), August and September 2026. The far north was out of view and is drawn plain.' },
];

const DWARFS: Entry[] = [
  { id: 'ceres', name: 'Ceres', kind: 'dwarf', color: '#a8a39c', map: 'ceres', about: 'The largest object in the asteroid belt and the first to be found, in 1801.', picture: `NASA Dawn, mapped by DLR and ${USGS}. In black and white.` },
  { id: 'pluto', name: 'Pluto', kind: 'dwarf', color: '#d9b48f', map: 'pluto', about: 'A world of nitrogen ice glaciers and mountains of water ice. Only one spacecraft has ever visited, New Horizons in 2015.', picture: 'NASA New Horizons. About a fifth, in the south, was in the dark and is drawn plain.' },
  { id: 'eris', name: 'Eris', kind: 'dwarf', color: '#d5d5d5', about: 'Nearly as large as Pluto and heavier. Its discovery is the reason Pluto is now called a dwarf planet.', picture: NEVER_SEEN },
  { id: 'haumea', name: 'Haumea', kind: 'dwarf', color: '#d8d8d8', about: 'It turns once in about four hours, so fast that it is stretched into an egg shape. Drawn here as a ball of the same volume.', picture: NEVER_SEEN },
  { id: 'makemake', name: 'Makemake', kind: 'dwarf', color: '#d8bfa4', about: 'One of the brightest objects beyond Neptune.', picture: NEVER_SEEN },
  { id: 'sedna', name: 'Sedna', kind: 'dwarf', color: '#c98a6a', about: 'It follows one of the longest orbits known and never comes close to the planets. A likely dwarf planet.', picture: NEVER_SEEN },
  { id: 'quaoar', name: 'Quaoar', kind: 'dwarf', color: '#c9a58a', about: 'A likely dwarf planet beyond Neptune with thin rings of its own.', picture: NEVER_SEEN },
  { id: 'gonggong', name: 'Gonggong', kind: 'dwarf', color: '#c78672', about: 'A likely dwarf planet, one of the reddest large objects known.', picture: NEVER_SEEN },
];

const moon = (id: string, parent: string, about: string, picture: string, color = '#b8b8b8'): Entry =>
  ({ id, name: id[0].toUpperCase() + id.slice(1), kind: 'moon', parent, color, map: id, about, picture });
const CASSINI = `NASA Cassini, mapped by ${USGS}. In black and white.`;
const VOYAGER_URANUS = 'NASA Voyager 2, 1986. The north was in the dark and is drawn plain. In black and white.';

const MOONS: Entry[] = [
  moon('moon', 'earth', 'The only other world people have walked on. It always shows us the same side.', 'NASA Lunar Reconnaissance Orbiter.', '#cfcac2'),
  moon('phobos', 'mars', 'It circles Mars three times a day and is slowly falling towards it.', `NASA Viking, mapped by ${USGS}. In black and white.`),
  moon('deimos', 'mars', 'A small moon with an unusually smooth surface.', `NASA Viking, mapped by ${USGS}. In black and white.`),
  moon('io', 'jupiter', 'The most volcanic world known. Its colours are sulphur.', `NASA Galileo and Voyager, mapped by ${USGS}.`, '#e6d27a'),
  moon('europa', 'jupiter', 'Under its ice there is very likely an ocean. NASA’s Europa Clipper is on its way to find out more.', `NASA Galileo and Voyager, mapped by ${USGS}. Hues from a natural-colour picture.`, '#d8c7a6'),
  moon('ganymede', 'jupiter', 'The largest moon of all, larger than Mercury.', `NASA Galileo and Voyager, mapped by ${USGS}. Hues from a natural-colour picture.`, '#b8a58f'),
  moon('callisto', 'jupiter', 'One of the most heavily cratered surfaces in the solar system.', `NASA Galileo and Voyager, mapped by ${USGS}. In black and white.`, '#9a8f82'),
  moon('mimas', 'saturn', 'Its giant crater Herschel makes it look like the Death Star.', CASSINI),
  moon('enceladus', 'saturn', 'It sprays water from an ocean under its ice into space, near its south pole.', CASSINI, '#e8eef2'),
  moon('tethys', 'saturn', 'An icy moon with a canyon that runs most of the way around it.', CASSINI),
  moon('dione', 'saturn', 'Bright ice cliffs cross the side that faces backwards.', CASSINI),
  moon('rhea', 'saturn', 'Saturn’s second-largest moon, made mostly of water ice.', CASSINI),
  { id: 'titan', name: 'Titan', kind: 'moon', parent: 'saturn', color: '#e0ad4b', hiddenMap: { map: 'titan-surface', label: 'Infrared view through the haze' }, about: 'The only moon with thick air, and the only other world with rivers and seas, of liquid methane. The Huygens probe landed here in 2005.', picture: `Colour from a NASA Cassini natural-colour picture. Through the haze: Cassini infrared, mapped by ${USGS}.` },
  moon('iapetus', 'saturn', 'One side is as dark as coal, the other as bright as snow.', CASSINI),
  moon('miranda', 'uranus', 'A patchwork of ridges and cliffs unlike any other moon.', VOYAGER_URANUS),
  moon('ariel', 'uranus', 'The brightest of Uranus’s large moons.', VOYAGER_URANUS),
  moon('umbriel', 'uranus', 'The darkest of Uranus’s large moons.', VOYAGER_URANUS),
  moon('titania', 'uranus', 'The largest moon of Uranus.', VOYAGER_URANUS),
  moon('oberon', 'uranus', 'The outermost of Uranus’s large moons.', VOYAGER_URANUS),
  moon('triton', 'neptune', 'It orbits backwards, so it was probably captured. Voyager 2 saw geysers here in 1989.', `NASA Voyager 2, mapped by ${USGS}. The far north was in the dark and is drawn plain.`, '#d9c8c0'),
  moon('charon', 'pluto', 'Half as wide as Pluto. The two always show each other the same face.', `NASA New Horizons, mapped by ${USGS}. The south was in the dark and is drawn plain. In black and white.`),
];

const asteroid = (id: string, name: string, about: string, extra: Partial<Entry> = {}): Entry =>
  ({ id, name, kind: 'asteroid', color: '#b7a88f', about, picture: NEVER_SEEN, ...extra });

const ASTEROIDS: Entry[] = [
  asteroid('vesta', 'Vesta', 'The brightest asteroid seen from Earth. NASA’s Dawn orbited it in 2011 and 2012.', { map: 'vesta', picture: `NASA Dawn, mapped by DLR and ${USGS}. In black and white.` }),
  asteroid('pallas', 'Pallas', 'The second asteroid to be found, in 1802, on a steeply tilted orbit.'),
  asteroid('hygiea', 'Hygiea', 'The fourth-largest object in the asteroid belt.'),
  asteroid('psyche-asteroid', '16 Psyche', 'Rich in metal. NASA’s Psyche spacecraft is due to arrive in 2029.'),
  asteroid('eros', 'Eros', 'The first asteroid a spacecraft orbited and landed on: NASA’s NEAR Shoemaker, in 2000 and 2001. Drawn here as a smooth body of the measured size.', { picture: 'Shape simplified to its measured length, width and height.' }),
  asteroid('bennu', 'Bennu', 'OSIRIS-REx brought pieces of it back to Earth in 2023.', { picture: 'Drawn as a ball of the measured size.' }),
  asteroid('ryugu', 'Ryugu', 'Japan’s Hayabusa2 brought pieces of it back to Earth in 2020.', { picture: 'Drawn as a ball of the measured size.' }),
  asteroid('itokawa', 'Itokawa', 'The first asteroid from which samples were returned, by Japan’s Hayabusa in 2010.', { picture: 'Shape simplified to its measured length, width and height.' }),
  asteroid('didymos', 'Didymos', 'Its moonlet Dimorphos was hit by NASA’s DART in 2022, the first time people changed the path of a natural object in space. ESA’s Hera has come to look at the result.', { picture: 'Drawn as a ball of the measured size.' }),
  asteroid('apophis', 'Apophis', 'On 13 April 2029 it will pass closer to Earth than our TV satellites. It will miss us. Set the time to that day and watch.', { picture: 'Drawn as a ball of the measured size.' }),
  asteroid('arrokoth', 'Arrokoth', 'The most distant object ever visited: New Horizons flew past on 1 January 2019.', { picture: 'Shown as a dot: its real shape, two joined lobes, is not modelled here.' }),
];

const comet = (id: string, name: string, about: string): Entry =>
  ({
    id, name, kind: 'comet', color: '#9fe0d6', about,
    picture: 'The path is exact. The tail is an illustration: it points the right way, but its size and glow are estimated.'
      + (FACTS[id]?.radiusKm ? ' Close up, the nucleus is a plain shape of the measured size.' : ''),
  });

const COMETS: Entry[] = [
  comet('halley', 'Halley', 'The most famous comet. It returns about every 76 years, next in 2061.'),
  comet('encke', 'Encke', 'It comes back every 3.3 years, one of the shortest periods of any bright comet. Dust it left behind gives us the Taurid meteors.'),
  comet('churyumov-gerasimenko', '67P/Churyumov–Gerasimenko', 'ESA’s Rosetta orbited it from 2014 to 2016 and set the Philae lander down on it.'),
  comet('pons-brooks', '12P/Pons–Brooks', 'A bright visitor of spring 2024. It returns about every 71 years.'),
  comet('swift-tuttle', 'Swift–Tuttle', 'Dust from this comet gives us the Perseid meteors each August.'),
  comet('tempel-tuttle', 'Tempel–Tuttle', 'Dust from this comet gives us the Leonid meteors each November.'),
  comet('hale-bopp', 'Hale–Bopp', 'The Great Comet of 1997, visible to the naked eye for about 18 months.'),
  comet('neowise', 'NEOWISE', 'The bright comet of July 2020.'),
  comet('tsuchinshan-atlas', 'Tsuchinshan–ATLAS', 'The bright comet of October 2024.'),
  comet('c2026-o1', 'C/2026 O1 (PANSTARRS)', 'From JPL’s figures, the brightest known comet still to come before mid-2028: a target for binoculars around June 2027. Comets often surprise.'),
  comet('c2026-c1', 'C/2026 C1 (Tsuchinshan)', 'A comet to come. It passes closest to the Sun in 2028.'),
  comet('c2025-y1', 'C/2025 Y1 (ATLAS)', 'A faint comet for telescopes, on its way in.'),
];

const interstellar = (id: string, name: string, about: string): Entry =>
  ({ id, name, kind: 'interstellar', color: '#d39bff', about, picture: 'The path is exact.' });

const INTERSTELLAR: Entry[] = [
  interstellar('oumuamua', '1I/ʻOumuamua', 'The first object from another star ever seen passing through, in 2017.'),
  interstellar('borisov', '2I/Borisov', 'The first comet known to come from another star, seen in 2019.'),
  interstellar('atlas-interstellar', '3I/ATLAS', 'The third visitor from another star, found in July 2025. It is leaving and will never return.'),
];

const HORIZONS_CREDIT = 'https://ssd.jpl.nasa.gov/horizons/';
const simplified = (file: string, metres: number): SolarBody['model'] => ({ file, metres, faces: 'earth', by: 'Space Curiosity' });
const craft = (id: string, name: string, launched: string, about: string, model?: SolarBody['model'], inOrbit?: SolarBody['inOrbit']): Entry =>
  ({ id, name, kind: 'craft', color: '#5fe0ff', launched, about, model, inOrbit, source: HORIZONS_CREDIT });

const SPACECRAFT: Entry[] = [
  craft('voyager-1', 'Voyager 1', '1977-09-05', 'The most distant thing people have ever made. It left the Sun’s bubble in August 2012 and is in interstellar space.', { file: 'voyager', metres: 16.9, faces: 'earth' }),
  craft('voyager-2', 'Voyager 2', '1977-08-20', 'The only spacecraft to have visited Uranus and Neptune.', { file: 'voyager', metres: 16.9, faces: 'earth' }),
  craft('pioneer-10', 'Pioneer 10', '1972-03-03', 'The first spacecraft to reach Jupiter, in 1973. Silent since 2003.', { file: 'pioneer', metres: 8.3, faces: 'earth' }),
  craft('pioneer-11', 'Pioneer 11', '1973-04-06', 'The first spacecraft to reach Saturn, in 1979. Silent since 1995.', { file: 'pioneer', metres: 8.3, faces: 'earth' }),
  craft('new-horizons', 'New Horizons', '2006-01-19', 'It flew past Pluto in 2015 and Arrokoth in 2019.', { file: 'new-horizons', metres: 3, faces: 'earth' }),
  craft('parker', 'Parker Solar Probe', '2018-08-12', 'It flies closer to the Sun than anything else has and is the fastest object people have made.', { file: 'parker', metres: 6.6, faces: 'sun' }),
  craft('solar-orbiter', 'Solar Orbiter', '2020-02-10', 'ESA and NASA’s observatory for the Sun and its poles.'),
  craft('juno', 'Juno', '2011-08-05', 'In orbit around Jupiter since July 2016.', { file: 'juno', metres: 18.5, faces: 'earth' }, { world: 'jupiter', since: '2016-07-04' }),
  craft('europa-clipper', 'Europa Clipper', '2024-10-14', 'Due at Jupiter in April 2030, to find out whether Europa could support life.', { file: 'europa-clipper', metres: 30.5, faces: 'earth' }),
  craft('juice', 'JUICE', '2023-04-14', 'ESA’s explorer of Jupiter’s icy moons, due there in July 2031.'),
  craft('bepicolombo', 'BepiColombo', '2018-10-20', 'Europe and Japan’s mission to Mercury, which it reached in November 2026.', undefined, { world: 'mercury', since: '2026-11-15' }),
  craft('lucy', 'Lucy', '2021-10-16', 'On its way to the Trojan asteroids that share Jupiter’s orbit.', simplified('lucy', 15.8)),
  craft('psyche', 'Psyche', '2023-10-13', 'On its way to the metal-rich asteroid 16 Psyche.', simplified('psyche', 24.8)),
  craft('hera', 'Hera', '2024-10-07', 'ESA’s mission to Didymos and Dimorphos, the asteroid moon that NASA’s DART hit.'),
  craft('hayabusa2', 'Hayabusa2', '2014-12-03', 'It brought samples of Ryugu home in 2020 and is travelling on to another asteroid.', simplified('hayabusa2', 6)),
  craft('osiris-apex', 'OSIRIS-APEX', '2016-09-08', 'It brought samples of Bennu home in 2023 and will meet Apophis in 2029.', { file: 'osiris-rex', metres: 10.6, faces: 'earth' }),
  // The rest are written by scripts/build-spacecraft.mjs; what is known about each loads with the solar system
  ...(craftJson as Pick<SolarBody, 'id' | 'name' | 'launched' | 'inOrbit' | 'untracked' | 'seenOn' | 'model'>[])
    .map(entry => ({ kind: 'craft' as const, color: '#5fe0ff', about: '', source: HORIZONS_CREDIT, ...entry })),
];

export const BODIES: readonly SolarBody[] = [
  ...STAR, ...PLANETS, ...DWARFS, ...MOONS, ...ASTEROIDS, ...COMETS, ...INTERSTELLAR, ...SPACECRAFT,
].map(entry => ({ ...entry, facts: FACTS[entry.id] ?? {} }));

type LandedEntry = [id: string, name: string, world: string, lat: number, lon: number, arrived: string];

/** Landers, rovers and wrecks. What is known about each is in public/data/solar/landed.json. */
export const LANDED: readonly SolarBody[] = (landedJson as unknown as LandedEntry[]).map(([id, name, parent, lat, lon, arrived]) => ({
  id, name, kind: 'landed', parent, color: '#7dffb0', about: '', place: { lat, lon }, launched: arrived, facts: {},
}));

/** Names of what came down on a world, nobody knows where. */
export const unplacedOn = (id: string): string[] => (unplacedJson as [string, string][]).filter(([, world]) => world === id).map(([name]) => name);

const BY_ID = new Map([...BODIES, ...LANDED].map(body => [body.id, body]));
export const getBody = (id: string): SolarBody | undefined => BY_ID.get(id);
export const moonsOf = (id: string): SolarBody[] => BODIES.filter(body => body.kind === 'moon' && body.parent === id);
export const orbitersOf = (id: string): SolarBody[] => BODIES.filter(body => body.inOrbit?.world === id);
export const landedOn = (id: string): SolarBody[] => LANDED.filter(body => body.parent === id);

/** Mean radius; null where it was never measured. */
export const radiusKm = (body: SolarBody): number | null => body.facts.radiusKm ?? body.facts.radiiKm?.[0] ?? null;

const CRAFT_SIZE_KM = 0.02;
/** A little under half their longest side: booms may reach out of the frame. */
const CRAFT_FRAMING_KM_PER_M = 0.36 / 1000;
const UNMEASURED_KM = 1;
/** A size to frame the camera by, for every body. */
export const framingRadiusKm = (body: SolarBody): number =>
  (body.kind === 'craft' ? (body.model ? body.model.metres * CRAFT_FRAMING_KM_PER_M : CRAFT_SIZE_KM) : radiusKm(body) ?? UNMEASURED_KM);
