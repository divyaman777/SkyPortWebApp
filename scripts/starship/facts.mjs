/**
 * What is known about Starship Flight 16, and what had to be assumed.
 *
 * SpaceX published when everything happens, but neither the path nor the masses.
 * ../build-starship-flight.mjs looks for the flight that obeys the laws of motion, has the published
 * engines and tanks, and meets every one of the published times.
 */

const TON_FORCE = 9806.65;
const at = (hours, minutes, seconds) => hours * 3600 + minutes * 60 + seconds;

/** Liftoff and catch as recorded: Launch Library 2, Next Spaceflight, Ars Technica. */
export const LIFTOFF = '2026-12-21T21:13:57Z';

/**
 * SpaceX's own timeline, https://www.spacex.com/launches/starship-flight-16,
 * "All Times Approximate". Seconds after liftoff.
 */
export const TIMES = {
  flightDirectorGo: -30, waterOn: -17, engineStart: -3, liftoff: 0,
  maxQ: 58, meco: at(0, 2, 18), hotStaging: at(0, 2, 20),
  boostbackStart: at(0, 2, 25), boostbackEnd: at(0, 3, 2),
  boosterLandingBurn: at(0, 6, 4), boosterCatch: at(0, 6, 29),
  seco: at(0, 8, 8), insertionStart: at(0, 25, 56), insertionEnd: at(0, 26, 16),
  deployStart: at(0, 34, 47), deployEnd: at(1, 15, 10),
  deorbitStart: at(21, 35, 27), deorbitEnd: at(21, 35, 37),
  entry: at(22, 10, 1), transonic: at(22, 29, 7), subsonic: at(22, 29, 47),
  shipLandingBurn: at(22, 31, 51), shipFlip: at(22, 31, 52), twoEngines: at(22, 32, 1), oneEngine: at(22, 32, 8), shipCatch: at(22, 32, 9),
};

/**
 * Middle of the launch mount. Measured in aerial photos by the project
 * starship-blender (MIT licence), 15 m from the position in Launch Library 2.
 */
export const PAD = { lat: 25.996868, lon: -97.158114 };

/** Perigee, apogee and inclination: Jonathan McDowell's list as quoted by Wikipedia; the 24 satellites are in the same orbit. */
export const ORBIT = { perigee: 264e3, apogee: 275e3, inclination: 30.5 };

/** Raptor 3 at sea level: 250 tf, 33 of them 80.8 MN; impulse 330 s at sea level and 350 s in vacuum (Wikipedia, after SpaceX's V3 page). */
const SEA_LEVEL_THRUST = 250 * TON_FORCE;
export const RAPTOR = { flow: SEA_LEVEL_THRUST / (330 * 9.80665), vacuumImpulse: 350, exitDiameter: 1.3 };
/** The kind with the large nozzle: 275 tf. Its impulse is SpaceX's aim, "380 s". */
export const RAPTOR_VACUUM = { flow: (275 * TON_FORCE) / (380 * 9.80665), vacuumImpulse: 380 };

/** Propellant: SpaceX's V3 page. The rest is assumed: nobody has published it. */
export const BOOSTER = {
  propellant: 3_650_000, engines: 33, length: 72.3, radius: 4.5,
  assumed: { dry: 285_000 },
};
export const SHIP = {
  propellant: 1_600_000, length: 52.1, radius: 4.5,
  // `forLanding` is what is left in the small tanks in the nose after a day in orbit; `side` is the area of hull and flaps across the wind
  assumed: { dry: 165_000, satellite: 2_000, forLanding: 40_000, side: 500 },
};
export const SATELLITES = 24;

/** Height of the vehicle's lowest point above the ground, metres: on the mount, and hanging in the arms (measured on starship-blender's arms). */
export const STANDS_AT = 11.6;
/** The side with the tiles faces away from the tower, on the mount and in the arms: compass direction, degrees. */
export const TILES_FACE = 161.4;
