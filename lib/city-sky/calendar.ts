/** Passes as calendar entries: a file that every calendar can read, and a link for Google's. */

import { directionWords } from '../sky-words';
import type { CityPass } from './shapes';
import { brightnessWords, minutesInView, minuteWords } from './words';

export interface CalendarEntry { id: string; title: string; text: string; place: string; from: Date; until: Date }

const SITE = 'https://skyport.space';

export function entryOf(pass: CityPass, city: { name: string; slug: string }): CalendarEntry {
  const { first, highest, last, magnitude, craft, craftId } = pass;
  return {
    id: `${craftId}-${city.slug}-${first.at.toISOString().slice(0, 13)}@skyport.space`, // to the hour: it stays the same entry when the time moves by a minute
    title: `${craft} over ${city.name}`,
    text: [
      `Look ${directionWords(first.azimuth)}. ${minuteWords(minutesInView(pass))} in view, up to ${Math.round(highest.elevation)}° high in the ${directionWords(highest.azimuth)}, gone in the ${directionWords(last.azimuth)}.`,
      ...(magnitude === null ? [] : [`${brightnessWords(magnitude)}, if the sky is clear.`]),
      `${SITE}/iss/${city.slug}`,
    ].join('\n'),
    place: city.name,
    from: first.at,
    until: last.at,
  };
}

const stamp = (date: Date): string => date.toISOString().replace(/[-:]|\.\d+/g, '');
const escapeText = (text: string): string => text.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');

const LINE_BYTES = 73; // the standard allows 75, with the space that starts a continued line

/** Long lines are cut, never in the middle of a letter. */
function fold(line: string): string {
  const parts = [''];
  let size = 0;
  for (const letter of line) {
    const bytes = new TextEncoder().encode(letter).length;
    if (size + bytes > LINE_BYTES) {
      parts.push('');
      size = 0;
    }
    parts[parts.length - 1] += letter;
    size += bytes;
  }
  return parts.join('\r\n ');
}

const REMIND_MINUTES = 10;

/** @param made when the times were worked out */
export function calendarFile(name: string, entries: CalendarEntry[], made: Date): string {
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Skyport//Passes//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeText(name)}`, 'REFRESH-INTERVAL;VALUE=DURATION:PT12H', 'X-PUBLISHED-TTL:PT12H',
    ...entries.flatMap(({ id, title, text, place, from, until }) => [
      'BEGIN:VEVENT', `UID:${id}`, `DTSTAMP:${stamp(made)}`, `DTSTART:${stamp(from)}`, `DTEND:${stamp(until)}`,
      `SUMMARY:${escapeText(title)}`, `DESCRIPTION:${escapeText(text)}`, `LOCATION:${escapeText(place)}`, 'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapeText(title)}`, `TRIGGER:-PT${REMIND_MINUTES}M`, 'END:VALARM',
      'END:VEVENT',
    ]),
    'END:VCALENDAR', '',
  ].map(fold).join('\r\n');
}

export function googleCalendarLink({ title, text, place, from, until }: CalendarEntry): string {
  const params = new URLSearchParams({ action: 'TEMPLATE', text: title, dates: `${stamp(from)}/${stamp(until)}`, details: text, location: place });
  return `https://calendar.google.com/calendar/render?${params}`;
}

/** Calendars that follow this address get new passes by themselves. */
export const followAddress = (slug: string): string => `${SITE.replace('https', 'webcal')}/calendar/${slug}.ics`;
export const googleFollowLink = (slug: string): string => `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(followAddress(slug))}`;
