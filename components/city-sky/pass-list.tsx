/** All passes of the coming days, one line each. */

import { CalendarPlus } from 'lucide-react';
import { trackCity } from '@/lib/analytics';
import { dayWords } from '@/lib/clock-words';
import { entryOf, googleCalendarLink } from '@/lib/city-sky/calendar';
import type { CityPage } from '@/lib/city-sky/city-pages';
import { cloudsAt, type CloudHours, type CloudNote } from '@/lib/city-sky/clouds';
import { ISS, type CityPass } from '@/lib/city-sky/shapes';
import { CRAFT_NAMES, minutesInView, plainDay, timeWords, wayWords, worthOf } from '@/lib/city-sky/words';
import { CloudIcon } from './next-pass';
import { DomeSketch } from './sky-dome';

const WORTH_WORDS = { great: 'One of the best', good: 'Good', low: 'Low' };
const CLOUD_WORDS: Record<CloudNote, string> = { clear: 'Clear', some: 'Some clouds', cloudy: 'Cloudy' };

/** "Tonight, Wednesday 30 December", and only the date for later days. */
function dayOf(at: Date, now: Date | null, city: CityPage): string {
  const words = now ? dayWords(at, now, city.zone) : '';
  return /^(Tonight|This|Tomorrow)/.test(words) ? `${words}, ${plainDay(at, city)}` : plainDay(at, city);
}

const capital = (text: string): string => text[0].toUpperCase() + text.slice(1);

interface RowProps { pass: CityPass; city: CityPage; now: Date | null; clouds: CloudHours | null }

function PassRow({ pass, city, now, clouds }: RowProps) {
  const { first, highest, craftId } = pass;
  const cloudNote = clouds && cloudsAt(clouds, first.at);
  const worth = worthOf(pass);
  return (
    <li className="city-row" data-worth={worth}>
      <DomeSketch pass={pass} />
      <div className="city-row-when">
        <time dateTime={first.at.toISOString()}>{timeWords(first.at, city)}</time>
        <span>{dayOf(first.at, now, city)}</span>
      </div>
      <div className="city-row-where">
        {craftId !== ISS && <b>{CRAFT_NAMES[craftId]}</b>}
        <span>{capital(wayWords(pass))}, up to {Math.round(highest.elevation)}° high, {minutesInView(pass)} min</span>
      </div>
      <div className="city-row-notes">
        <span className="city-worth">{WORTH_WORDS[worth]}</span>
        {cloudNote && <span className="city-cloud"><CloudIcon note={cloudNote} /> {CLOUD_WORDS[cloudNote]}</span>}
      </div>
      <a
        className="city-row-add" href={googleCalendarLink(entryOf(pass, city))} target="_blank" rel="noopener"
        aria-label={`Add the pass on ${plainDay(first.at, city)} to Google Calendar`} onClick={() => trackCity('google', city.slug)}
      >
        <CalendarPlus aria-hidden />
      </a>
    </li>
  );
}

export function PassList({ passes, ...rest }: Omit<RowProps, 'pass'> & { passes: CityPass[] }) {
  return <ol className="city-list">{passes.map(pass => <PassRow key={`${pass.craftId}-${pass.first.at.getTime()}`} pass={pass} {...rest} />)}</ol>;
}
