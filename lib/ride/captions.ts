/**
 * captions.ts
 *
 * The few words of the ride. Every number in them is worked out for this ride:
 * from the station's orbit, and from where the Moon and Saturn really are.
 */

import { clockTime, shortDay } from '../clock-words';
import { about, count, formatDistance, lightTime } from '../distance-words';
import { actAt, startOf } from './film';
import type { RidePlan } from './plan';

export interface RideFacts {
  plan: RidePlan;
  stationSpeedKmh: number;
  moonKm: number;
  saturnKm: number;
  nebulaLightYears: number;
  /** Day on which the clouds were photographed. */
  cloudDay: Date;
}

export interface Caption {
  from: number;
  to: number;
  title: string;
  text: string;
}

/** The year in which the light of the nebula that arrives now began its way. The distance is only known to about 1 in 100. */
export const lightSetOut = (now: Date, lightYears: number): number => Math.round((now.getUTCFullYear() - lightYears) / 10) * 10;

export function writeCaptions({ plan, stationSpeedKmh, moonKm, saturnKm, nebulaLightYears, cloudDay }: RideFacts): Caption[] {
  const { city, departure, meeting } = plan;
  const [station, moon, saturn, nebula, home] = (['station', 'moon', 'saturn', 'nebula', 'home'] as const).map(startOf);
  return [
    { from: 0.5, to: 6.4, title: city.name, text: `${shortDay(departure, city.timeZone)}, ${clockTime(departure, city.timeZone)} local time` },
    { from: 7.2, to: 12.6, title: 'This is the real land', text: `Photographed by the Sentinel-2 satellites. The clouds are those of ${shortDay(cloudDay, 'UTC')}.` },
    { from: 13.6, to: station - 0.8, title: 'You are in space', text: 'It begins 100 km up, where there is hardly any air left.' },
    {
      from: station + 0.8, to: station + 6.6, title: 'The International Space Station',
      text: `${count(meeting.altitudeKm)} km up, at ${about(stationSpeedKmh)} km/h. At ${clockTime(meeting.at, city.timeZone)} local time it really is here, ${about(meeting.awayKm)} km from ${city.name}.`,
    },
    { from: station + 7.4, to: station + 11.6, title: '109 metres from end to end', text: 'People have lived here without a break since November 2000.' },
    { from: station + 16, to: moon - 1, title: 'The Cupola', text: 'The crew’s window on the world. The round pane is 80 cm across.' },
    { from: moon + 1.4, to: moon + 6.6, title: 'Farther than almost anyone', text: 'Only 28 people have ever travelled to the Moon.' },
    { from: moon + 9, to: saturn - 0.6, title: 'Earthrise', text: `Seen from behind the Moon. This light left home ${lightTime(moonKm)} ago.` },
    { from: saturn + 2.4, to: saturn + 8.4, title: 'Saturn', text: `${formatDistance(saturnKm)} from home. Light needs ${lightTime(saturnKm)}.` },
    { from: saturn + 12.8, to: nebula - 0.4, title: 'That dot is the Earth', text: 'Seen from behind Saturn, as the Cassini spacecraft saw it in 2013.' },
    {
      from: nebula + 4, to: home - 0.8, title: 'The Orion Nebula',
      text: `New stars are being born in it. Its light needs ${count(nebulaLightYears)} years to reach home: there we see it as it was around the year ${lightSetOut(departure, nebulaLightYears)}.`,
    },
    { from: home + 3.6, to: home + 10.4, title: 'And home again', text: `${city.name} is down there.` },
  ];
}

export const captionAt = (captions: Caption[], time: number): Caption | null => captions.find(({ from, to }) => time >= from && time < to) ?? null;

/** Captions fade in and out; 0 to 1. */
export const FADE_SECONDS = 0.5;
export const captionStrength = ({ from, to }: Caption, time: number): number =>
  Math.max(0, Math.min(1, (time - from) / FADE_SECONDS, (to - time) / FADE_SECONDS));

// ─── For people who prefer no movement ───────────────────────

/** One quiet view for each caption. */
const STILLS = [2, 9, 16, 26, 29.6, 38.6, 44, 55.6, 67.4, 74, 84.6, 98];

/** The film time that stands still while the captions go on. */
export function stillAt(captions: Caption[], time: number): number {
  const index = captions.findIndex(({ to }) => time < to + 0.4);
  return STILLS[index === -1 ? STILLS.length - 1 : index];
}

export const actName = (time: number): string => {
  const names = { launch: 'Launch', station: 'Space station', moon: 'Moon', saturn: 'Saturn', nebula: 'Orion Nebula', home: 'Home' } as const;
  return names[actAt(time).id];
};
