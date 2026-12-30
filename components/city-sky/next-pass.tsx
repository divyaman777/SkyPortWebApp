/** The next time that something comes over: when, where to look, and how to be reminded. */

import type { ReactNode } from 'react';
import { CalendarPlus, Clock, Cloud, CloudSun, Eye, MoveUp, Sparkles, Telescope } from 'lucide-react';
import { trackCity } from '@/lib/analytics';
import { dayWords } from '@/lib/clock-words';
import { calendarFile, entryOf, googleCalendarLink } from '@/lib/city-sky/calendar';
import type { CityPage } from '@/lib/city-sky/city-pages';
import { cloudsAt, type CloudHours, type CloudNote } from '@/lib/city-sky/clouds';
import { ISS, type CityForecast, type CityPass } from '@/lib/city-sky/shapes';
import { brightnessWords, CRAFT_NAMES, minutesInView, minuteWords, passSentence, plainDay, timeWords, worthOf } from '@/lib/city-sky/words';
import { SkyDome } from './sky-dome';

const CLOUD_WORDS: Record<CloudNote, string> = { clear: 'Clear sky expected', some: 'Some clouds expected', cloudy: 'Clouds expected' };

export function CloudIcon({ note }: { note: CloudNote }) {
  if (note === 'clear') return <Sparkles aria-hidden />;
  return note === 'some' ? <CloudSun aria-hidden /> : <Cloud aria-hidden />;
}

const MINUTE = 60_000;

/** "in 2 days 4 hours", "in 12 minutes" */
function countdown(at: Date, now: Date): string {
  const minutes = Math.max(1, Math.round((at.getTime() - now.getTime()) / MINUTE));
  const [days, hours] = [Math.floor(minutes / 1440), Math.floor((minutes % 1440) / 60)];
  const some = (count: number, word: string) => (count ? [`${count} ${word}${count === 1 ? '' : 's'}`] : []);
  if (days) return `in ${[...some(days, 'day'), ...some(hours, 'hour')].join(' ')}`;
  return `in ${[...some(hours, 'hour'), ...some(minutes % 60, 'minute')].join(' ')}`;
}

/** Saves the pass as a file, which phones and computers open in their calendar. */
function saveEntry(pass: CityPass, city: CityPage) {
  const entry = entryOf(pass, city);
  const address = URL.createObjectURL(new Blob([calendarFile(entry.title, [entry], new Date())], { type: 'text/calendar;charset=utf-8' }));
  const link = Object.assign(document.createElement('a'), { href: address, download: `${city.slug}-${pass.first.at.toISOString().slice(0, 10)}.ics` });
  link.click();
  setTimeout(() => URL.revokeObjectURL(address), MINUTE);
  trackCity('calendar', city.slug);
}

const Fact = ({ icon, children }: { icon: ReactNode; children: ReactNode }) => <li>{icon}<span>{children}</span></li>;

interface NextPassProps { city: CityPage; forecast: CityForecast; now: Date | null; clouds: CloudHours | null }

export function NextPass({ city, forecast: { next, passes }, now, clouds }: NextPassProps) {
  if (!next) return null;
  const { pass, landmarks } = next;
  const isNow = now !== null && now >= pass.first.at;
  const cloudNote = clouds && cloudsAt(clouds, pass.first.at);
  const better = worthOf(pass) === 'low' ? passes.find(other => other.craftId === pass.craftId && worthOf(other) !== 'low') : undefined;
  return (
    <section className="city-next" aria-label="The next pass">
      <div className="city-next-words">
        <p className="city-eyebrow">{pass.craftId === ISS ? 'Next time you can see it' : CRAFT_NAMES[pass.craftId]}</p>
        <p className="city-when">
          <span className="city-day">{isNow ? 'Right now' : now ? dayWords(pass.first.at, now, city.zone) : plainDay(pass.first.at, city)}</span>
          <time dateTime={pass.first.at.toISOString()}>{timeWords(pass.first.at, city)}</time>
          {/* Keeps its line before the browser knows the time, so that nothing jumps */}
          <span className="city-countdown">{now ? `${plainDay(pass.first.at, city)}${isNow ? '' : `, ${countdown(pass.first.at, now)}`}` : `${city.name} time`}</span>
        </p>
        <p className="city-sentence">{passSentence(pass, city)}</p>
        {better && <p className="city-better">The next high one: <b>{plainDay(better.first.at, city)}, {timeWords(better.first.at, city)}</b>, up to {Math.round(better.highest.elevation)}° high.</p>}
        <ul className="city-facts">
          <Fact icon={<Clock aria-hidden />}>{minuteWords(minutesInView(pass))} in view</Fact>
          <Fact icon={<MoveUp aria-hidden />}>Up to {Math.round(pass.highest.elevation)}° high</Fact>
          {pass.magnitude !== null && <Fact icon={<Eye aria-hidden />}>{brightnessWords(pass.magnitude)}</Fact>}
          {cloudNote && <Fact icon={<CloudIcon note={cloudNote} />}>{CLOUD_WORDS[cloudNote]}</Fact>}
        </ul>
        <div className="city-buttons">
          <button type="button" className="city-button is-main" onClick={() => saveEntry(pass, city)}><CalendarPlus aria-hidden /> Remind me</button>
          <a className="city-button" href={googleCalendarLink(entryOf(pass, city))} target="_blank" rel="noopener" onClick={() => trackCity('google', city.slug)}>Google Calendar</a>
          <a className="city-button" href="/point"><Telescope aria-hidden /> <span>Find it<span className="city-more-words"> with your phone</span></span></a>
        </div>
      </div>
      <figure className="city-chart">
        <SkyDome pass={pass} landmarks={landmarks} clock={city} />
        <figcaption>The whole sky at that time. Hold it over your head with N towards north, and the path is where it will fly.</figcaption>
      </figure>
    </section>
  );
}
