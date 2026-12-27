/**
 * clock-words.ts
 *
 * Times and days in words, always by the clocks of the place they are about: a
 * pass over New York is in New York's evening, whoever looks at it. Written as
 * the visitor's own device writes the time of day: "19:42" or "7:42 PM".
 */

const HOUR_MS = 3_600_000;

const usesTwelveHours = (): boolean => new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12 === true;

const checked = new Map<string, string | undefined>();
/** Undefined, which stands for the device's own zone, if this browser has never heard of it. */
function knownZone(zone: string | undefined): string | undefined {
  if (!zone) return undefined;
  if (!checked.has(zone)) {
    try {
      new Intl.DateTimeFormat('en-GB', { timeZone: zone });
      checked.set(zone, zone);
    } catch {
      checked.set(zone, undefined);
    }
  }
  return checked.get(zone);
}

interface LocalClock { hour: number; minute: number; /** Counts the days, without regard to zones. */ day: number }

function localClock(date: Date, zone: string | undefined): LocalClock {
  const format = new Intl.DateTimeFormat('en-GB', {
    timeZone: knownZone(zone), hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
  });
  const part = Object.fromEntries(format.formatToParts(date).map(({ type, value }) => [type, Number(value)]));
  return { hour: part.hour, minute: part.minute, day: Date.UTC(part.year, part.month - 1, part.day) / (24 * HOUR_MS) };
}

export const clockTime = (date: Date, zone?: string, isTwelveHours = usesTwelveHours()): string =>
  date.toLocaleTimeString(isTwelveHours ? 'en-US' : 'en-GB', { timeZone: knownZone(zone), hour: isTwelveHours ? 'numeric' : '2-digit', minute: '2-digit', hour12: isTwelveHours });

export const longDay = (date: Date, zone?: string): string => date.toLocaleDateString('en-GB', { timeZone: knownZone(zone), weekday: 'long', day: 'numeric', month: 'long' });

export const shortDay = (date: Date, zone?: string): string => date.toLocaleDateString('en-GB', { timeZone: knownZone(zone), day: 'numeric', month: 'long' });

const [EVENING_FROM, NIGHT_UNTIL] = [17, 4]; // o'clock

/** In the night that people mean when they say "tonight" at the moment `now`. */
export function isTonight(date: Date, now: Date, zone?: string): boolean {
  const { hour } = localClock(date, zone);
  const isNight = hour >= EVENING_FROM || hour < NIGHT_UNTIL;
  return isNight && date.getTime() - now.getTime() < 14 * HOUR_MS && (localClock(now, zone).hour >= NIGHT_UNTIL || hour < NIGHT_UNTIL);
}

/** "Tonight", "Tomorrow morning", "Tuesday evening": which one people would call it at the moment `now`. */
export function dayWords(date: Date, now: Date, zone?: string): string {
  if (isTonight(date, now, zone)) return 'Tonight';
  const { hour, day } = localClock(date, zone);
  const part = hour < NIGHT_UNTIL ? 'night' : hour < 12 ? 'morning' : hour < EVENING_FROM ? 'afternoon' : 'evening';
  const days = day - localClock(now, zone).day;
  if (days === 0) return `This ${part}`;
  if (days === 1) return `Tomorrow ${part}`;
  return `${date.toLocaleDateString('en-GB', { timeZone: knownZone(zone), weekday: 'long' })} ${part}`;
}

/** False if a clock over there shows another time than the visitor's. */
export function sharesClock(zone: string | undefined, date: Date): boolean {
  const [there, here] = [localClock(date, zone), localClock(date, undefined)];
  return there.hour === here.hour && there.minute === here.minute;
}
