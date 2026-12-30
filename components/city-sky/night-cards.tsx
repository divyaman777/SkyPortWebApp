/** Planets, the Moon and the hours of darkness in the coming night. */

import type { CityPage } from '@/lib/city-sky/city-pages';
import type { NightSky } from '@/lib/city-sky/shapes';
import { heightWords, timeWords } from '@/lib/city-sky/words';
import { directionWords, moonPhaseWords } from '@/lib/sky-words';

const PLANET_NOTES: Record<string, string> = {
  Venus: 'The brightest of all, white and steady',
  Jupiter: 'White and steady. Binoculars show its four big moons',
  Saturn: 'Pale yellow. A small telescope shows its rings',
  Mars: 'Orange, and it does not twinkle much',
  Mercury: 'Close to where the Sun is, and only for a short time',
};

const TEN_MINUTES = 10 * 60_000;

function moonWords({ moon, darkness }: NightSky, city: CityPage): string {
  if (!moon.upFrom || !moon.upUntil || !darkness) return 'Down while it is dark, so faint stars show better';
  const isUpFirst = moon.upFrom.getTime() - darkness.from.getTime() < TEN_MINUTES;
  const isUpLast = darkness.until.getTime() - moon.upUntil.getTime() < TEN_MINUTES;
  if (isUpFirst && isUpLast) return 'Up as long as it is dark';
  return isUpFirst ? `Up until about ${timeWords(moon.upUntil, city)}` : `Up from about ${timeWords(moon.upFrom, city)}`;
}

export function NightCards({ night, city }: { night: NightSky; city: CityPage }) {
  const { darkness, planets, moon } = night;
  return (
    <ul className="city-cards">
      {planets.map(({ name, at, azimuth, elevation }) => (
        <li key={name}>
          <i className="city-ball" data-body={name} />
          <h3>{name}</h3>
          <p>Best at about {timeWords(at, city)}: look {directionWords(azimuth)}, {heightWords(elevation)}.</p>
          <p className="city-dim">{PLANET_NOTES[name]}</p>
        </li>
      ))}
      <li>
        <i className="city-ball" data-body="Moon" />
        <h3>{moonPhaseWords(moon.angle)}</h3>
        <p>{moonWords(night, city)}.</p>
        <p className="city-dim">{Math.round(moon.litShare * 100)}% of its face is lit</p>
      </li>
      <li>
        <i className="city-ball" data-body="night" />
        <h3>Darkness</h3>
        <p>{darkness ? `From about ${timeWords(darkness.from, city)} to ${timeWords(darkness.until, city)}.` : 'It does not get dark tonight.'}</p>
        <p className="city-dim">Away from street lamps you see many more stars</p>
      </li>
    </ul>
  );
}
