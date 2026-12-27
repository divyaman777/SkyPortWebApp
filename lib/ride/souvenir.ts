/** The words on a picture or a video of the ride. */

import type { Dice } from '../dice';
import { about, count, lightTime } from '../distance-words';
import { shortDay } from '../clock-words';
import { FADE_SECONDS, lightSetOut, type RideFacts } from './captions';
import { cutAt, startOf, type Cut } from './film';

/** Where the giant word stands inside the scene: behind every world, or only behind the space station. */
export type InsideDepth = 'far' | 'behind-station';
/** Or in front of everything. */
export type TitleDepth = InsideDepth | 'near';

/** What is said about one stretch of the ride. */
export interface Telling {
  // Film times
  from: number;
  until: number;
  depth: TitleDepth;
  /** Small, above the giant word. */
  hook: string;
  word: string;
  /** At the foot. */
  line: string;
}

/** Of these, one title and one line are dealt. */
interface Choice { until: number; depth: TitleDepth; titles: [hook: string, word: string][]; lines: string[] }

// Film times
export const EDGE_OF_SPACE = 14; // from here on the horizon is in sight, well over 100 km up
const EARTH_IN_SIGHT = startOf('saturn') + 13;

const NEBULA_FADES = 1.6; // seconds after the way home has begun

const NEAR_KM = 1000;

const GRAVITY_KM3_S2 = 398_600.4;
const EARTH_RADIUS_KM = 6378;
const minutesAroundEarth = (altitudeKm: number): number => (2 * Math.PI * Math.sqrt((EARTH_RADIUS_KM + altitudeKm) ** 3 / GRAVITY_KM3_S2)) / 60;

function choices({ plan, stationSpeedKmh, moonKm, saturnKm, nebulaLightYears, cloudDay }: RideFacts, city: string | null): Choice[] {
  const [station, moon, saturn, nebula, home] = (['station', 'moon', 'saturn', 'nebula', 'home'] as const).map(startOf);
  const { altitudeKm, awayKm } = plan.meeting;
  const start = city ?? 'Home';
  const fromStart = `From ${city ?? 'home'} to`;
  const clouds = `With the real clouds of ${shortDay(cloudDay, 'UTC')}`;
  return [
    { until: EDGE_OF_SPACE, depth: 'near', titles: [['Leaving', start], ['Lift-off from', start], ['Goodbye', start]], lines: ['Real land, photographed by satellites', clouds] },
    { until: station, depth: 'far', titles: [[fromStart, 'Space'], ['Above the air', 'Space']], lines: ['That thin blue line is all the air we have', clouds] },
    {
      until: station + 14, depth: 'behind-station', titles: [[`${fromStart} the space station`, 'In orbit'], ['Meeting the space station', 'In orbit'], ['Face to face with', 'The ISS']],
      lines: [
        `${count(altitudeKm)} km up, at ${about(stationSpeedKmh)} km/h`, '109 metres from end to end', 'People have lived here since November 2000',
        `Around the Earth in ${Math.round(minutesAroundEarth(altitudeKm))} minutes`, ...(city && awayKm < NEAR_KM ? [`It really comes past, ${about(awayKm)} km from ${city}`] : []),
      ],
    },
    { until: moon, depth: 'near', titles: [['The view from the space station', 'Our world'], ['A window on', 'The world']], lines: ['Inside the Cupola', 'The round pane is 80 cm across'] },
    { until: moon + 8, depth: 'far', titles: [['On the way to', 'The Moon'], ['Next stop', 'The Moon']], lines: ['Only 28 people have come this way', `Even light needs ${lightTime(moonKm)}`] },
    {
      until: saturn, depth: 'far', titles: [['Everyone I know is in this picture', 'Earthrise'], ['Home, from very far away', 'Earthrise']],
      lines: ['Seen from behind the Moon', `This light left home ${lightTime(moonKm)} ago`],
    },
    { until: EARTH_IN_SIGHT, depth: 'far', titles: [[fromStart, 'Saturn'], ['Hello', 'Saturn'], ['Flying past', 'Saturn']], lines: [`Light from home needs ${lightTime(saturnKm)}`] },
    { until: nebula, depth: 'far', titles: [['That dot is', 'Home'], ['We all live on', 'That dot']], lines: ['Seen from behind Saturn', 'As the Cassini spacecraft saw it in 2013'] },
    {
      until: home, depth: 'near', titles: [['Where stars are born', 'Orion'], ['Inside the nebula of', 'Orion']],
      lines: [`Its light needs ${count(nebulaLightYears)} years to reach home`, `From home we see it as it was around the year ${lightSetOut(plan.departure, nebulaLightYears)}`],
    },
    { until: Infinity, depth: 'far', titles: [['To Saturn and back in 100 seconds', 'Home'], ['And back to', 'Earth']], lines: ['Take your own ride', 'Now fly from your own city'] },
  ];
}

/** What is told along the ride, chosen once for a whole picture or film. */
export function dealWords(facts: RideFacts, city: string | null, dice: Dice): Telling[] {
  let from = 0;
  return choices(facts, city).map(({ until, depth, titles, lines }) => {
    const [hook, word] = dice.pick(titles);
    const telling = { from, until, depth, hook, word, line: dice.pick(lines) };
    from = until;
    return telling;
  });
}

export const tellingAt = (tellings: Telling[], time: number): Telling => tellings.find(({ until }) => time < until)!;

/** 0 to 1: every cut, and everything new that is told within it, brings its words in and lets them go. Only the last ones stay. */
export function wordsStrength(tellings: Telling[], cuts: Cut[], seconds: number): number {
  const { cut, inside, isLast } = cutAt(cuts, seconds);
  const pace = cut.seconds / (cut.to - cut.from);
  const secondsUntil = (time: number) => (time - cut.from) * pace;
  const { from, until } = tellingAt(tellings, cut.from + inside / pace);
  const shown = inside - Math.max(0, secondsUntil(from));
  const left = isLast && until >= cut.to ? Infinity : Math.min(cut.seconds, secondsUntil(until)) - inside;
  return Math.min(1, Math.max(0, shown / FADE_SECONDS), Math.max(0, left / (FADE_SECONDS / 2)));
}

/** Their licences ask for these lines wherever the pictures and the sound go. */
const CREDITS = {
  ground: 'EOxCloudless 2016 (contains modified Copernicus Sentinel data 2016 & 2017). Clouds: NASA',
  saturnSound: 'Radio sound of Saturn: Cassini RPWS, University of Iowa (CC BY 3.0)',
  nebula: 'Photo behind the 3D nebula: ESO/Igor Chekalin (CC BY 4.0)',
};

export function creditAt(time: number, hasSound: boolean): string | null {
  if (time < startOf('station')) return CREDITS.ground;
  if (time >= startOf('nebula') && time < startOf('home') + NEBULA_FADES) return CREDITS.nebula;
  return hasSound && time >= startOf('saturn') && time < startOf('nebula') ? CREDITS.saturnSound : null;
}
