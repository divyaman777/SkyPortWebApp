/** The light at a site: what the Sun and the sky send, as an eye that has got used to it sees it. */

import { mapSky, sunIrradiance, type Rgb, type SkyMap } from './atmosphere';

export interface Light {
  sky: SkyMap;
  /** Sunlight on a surface that faces the Sun. */
  sun: Rgb;
  /** What sunlit ground of average colour sends back up. */
  fromGround: Rgb;
  /** 0 = day, 1 = full night, when the stars are out. */
  darkness: number;
}

const DEGREE = Math.PI / 180;
/** The light an eye outdoors in the daytime is used to: a white sheet that lies in it sends back 1. */
const USUAL_LIGHT = Math.PI;
/** Eyes and cameras open up as it gets darker, but not all the way: evenings still look dimmer than noon. */
const ADAPTATION = 0.87;
/** Below this the calculated sky is too dark to matter; the real night gets its light from stars and airglow. */
const DARKEST_SUN = -9;
const [FIRST_STARS, FULL_NIGHT] = [-3, -15];
const AVERAGE_GROUND: Rgb = [0.24, 0.22, 0.17];

const brightness = ([r, g, b]: Rgb) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const scaled = ([r, g, b]: Rgb, by: number): Rgb => [r * by, g * by, b * by];

/** `sunAltitude` in degrees, the eye's height above the sea in metres, and the share of the light that the ground sends back. */
export function lightAt(sunAltitude: number, elevationM: number, ground: Rgb = AVERAGE_GROUND): Light {
  const altitude = Math.max(DARKEST_SUN, sunAltitude) * DEGREE;
  const heightKm = Math.max(0, elevationM) / 1000;
  const sky = mapSky(heightKm, altitude);
  const sun = sunIrradiance(heightKm, altitude);
  const level = Math.max(0, Math.sin(altitude));
  const arriving: Rgb = [0, 1, 2].map(c => sun[c] * level + sky.irradiance[c]) as unknown as Rgb;
  const opening = (USUAL_LIGHT / brightness(arriving)) ** ADAPTATION;
  return {
    sky: { ...sky, data: sky.data.map((value, k) => (k % 4 === 3 ? value : value * opening)), irradiance: scaled(sky.irradiance, opening) },
    sun: scaled(sun, opening),
    fromGround: [0, 1, 2].map(c => (ground[c] * arriving[c] * opening) / Math.PI) as unknown as Rgb,
    darkness: Math.min(1, Math.max(0, (sunAltitude - FIRST_STARS) / (FULL_NIGHT - FIRST_STARS))),
  };
}
