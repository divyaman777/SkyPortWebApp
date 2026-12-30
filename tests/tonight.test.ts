import { readFileSync } from 'node:fs';
import * as Astronomy from 'astronomy-engine';
import { describe, expect, it } from 'vitest';
import { fitWord } from '@/components/cinema/lettering';
import { moonPhaseAt } from '@/components/cinema/moon-shot';
import { frameSky, lightOnStation, momentOverCity, placeIn } from '@/components/tonight/takes';
import { clockTime, dayWords, isTonight, longDay, sharesClock } from '@/lib/clock-words';
import { Dice } from '@/lib/dice';
import { eciToJ2000, j2000ToEci } from '@/lib/frames';
import { lookAnglesFrom, observerEci, registerTLE } from '@/lib/satellite-engine';
import { terrestrialDays } from '@/lib/solar/ephemeris';
import { networksFor } from '@/lib/share/send';
import { dealCards, EARLIEST_BIRTH, findBirthStar, firstCard, latestBirth, type Card, type StarDistance } from '@/lib/tonight/cards';
import { CROWD_MINUTES, gatherCrowd } from '@/lib/tonight/crowd';
import { bestPasses, darkHours, LocalSky, moonIn, planetsIn, starDirection, sunElevation, sunIn, type Figure } from '@/lib/tonight/evening';
import type { SkyFigures } from '@/lib/tonight/sky-things';
import type { Ink } from '@/lib/tonight/paper';
import { directionWords, moonPhaseWords } from '@/lib/sky-words';
import { writeEvening, type WordOrder } from '@/lib/tonight/words';

const read = (file: string) => JSON.parse(readFileSync(new URL(`../public/data/${file}`, import.meta.url), 'utf8'));
const catalog = read('catalog.json');
for (const id of [25544, 48274, 20580]) {
  const [, , line1, line2] = (catalog.sats as string[][]).find(([, , line]) => Number(line.slice(2, 7)) === id)!;
  registerTLE(id, line1, line2);
}
const NOW = new Date(catalog.generatedAt);
const DAY = 86_400_000;
const FIGURES: SkyFigures = read('sky-figures.json');
const DISTANCES: StarDistance[] = read('star-distances.json');
const PLACES = {
  Pune: { lat: 18.52, lon: 73.86, zone: 'Asia/Kolkata' }, London: { lat: 51.51, lon: -0.13, zone: 'Europe/London' },
  Santiago: { lat: -33.45, lon: -70.67, zone: 'America/Santiago' }, Quito: { lat: -0.18, lon: -78.47, zone: 'America/Guayaquil' },
  Tromsø: { lat: 69.65, lon: 18.96, zone: 'Europe/Oslo' }, Suva: { lat: -18.14, lon: 178.44, zone: 'Pacific/Fiji' },
};
const EVERYWHERE = Object.entries(PLACES);
const passes = EVERYWHERE.flatMap(([name, place]) => bestPasses(place, NOW).map(pass => ({ name, place, pass })));
/** Where every star of a constellation stands. */
const cornersOf = (place: { lat: number; lon: number }, { at, lines }: Figure) => {
  const sky = new LocalSky(place, at);
  return lines.flatMap(line => Array.from({ length: line.length / 2 }, (_, k) => sky.spotOf(j2000ToEci(starDirection(line[2 * k], line[2 * k + 1]), at))));
};
const seeds = (count: number) => Array.from({ length: count }, (_, k) => k * 7919 + 1);

describe('chance', () => {
  it('can be repeated, and is another one for another number', () => {
    const rolls = (seed: number) => { const dice = new Dice(seed); return [dice.roll(), dice.pick(['a', 'b', 'c', 'd']), dice.some([1, 2, 3, 4, 5], 3)]; };
    expect(rolls(42)).toEqual(rolls(42));
    expect(new Set(seeds(50).map(seed => new Dice(seed).roll())).size).toBe(50);
  });

  it('is fair, and keeps the order of what it picks', () => {
    const counts = [0, 0, 0, 0];
    for (const seed of seeds(4000)) counts[new Dice(seed).pick([0, 1, 2, 3])]++;
    for (const count of counts) expect(Math.abs(count - 1000)).toBeLessThan(150);
    for (const seed of seeds(50)) {
      const some = new Dice(seed).some([1, 2, 3, 4, 5], 3);
      expect(some).toEqual([...new Set(some)].sort());
      expect(some).toHaveLength(3);
    }
    expect(new Dice(1).some([1, 2], 3)).toEqual([1, 2]);
  });
});

describe('a pass that is worth going outside for', () => {
  it('is lit, high enough and in a dark sky', () => {
    expect(passes.length).toBeGreaterThan(5);
    for (const { place, pass: { track, first, highest, last } } of passes) {
      expect(first.at.getTime()).toBeLessThanOrEqual(highest.at.getTime());
      expect(highest.at.getTime()).toBeLessThanOrEqual(last.at.getTime());
      expect(last.at.getTime()).toBeGreaterThan(NOW.getTime());
      expect(last.at.getTime() - NOW.getTime()).toBeLessThan(3.1 * DAY);
      for (const point of track.filter(({ at }) => at >= first.at && at <= last.at)) {
        expect(point.sunlit).toBeGreaterThan(0.5);
        expect(point.elevation).toBeGreaterThanOrEqual(10);
        expect(point.elevation).toBeLessThanOrEqual(highest.elevation);
        expect(sunElevation(place, point.at)).toBeLessThan(-3);
        if (point.magnitude !== null) expect(Math.abs(point.magnitude + 1.5)).toBeLessThan(4); // between Venus and a faint star
      }
    }
  });

  it('is offered once for each craft', () => {
    for (const [name, place] of EVERYWHERE) {
      const crafts = bestPasses(place, NOW).map(({ craft }) => craft.noradId);
      expect(new Set(crafts).size, name).toBe(crafts.length);
    }
  });
});

describe('what a picture can be about', () => {
  const spotsOf = ({ evening }: Card) => ('body' in evening ? [evening.body] : evening.kind === 'figure' ? [evening.spot] : []);

  it('is found on every evening of the year, everywhere, and can be seen then', () => {
    for (const [name, place] of EVERYWHERE) {
      for (let day = 0; day < 365; day += 45) {
        const now = new Date(NOW.getTime() + day * DAY);
        const cards = dealCards(place, now, FIGURES, new Dice(day + 1));
        expect(cards.length, `${name}, day ${day}`).toBeGreaterThan(0);
        expect(new Set(cards.map(({ id }) => id)).size, name).toBe(cards.length);
        for (const card of cards) {
          if (card.evening.kind === 'pass') continue;
          expect(card.evening.kind === 'crowd' ? 0 : card.evening.at.getTime() - now.getTime(), card.label).toBeGreaterThanOrEqual(0);
          for (const { elevation } of spotsOf(card)) expect(elevation, `${card.label} over ${name}`).toBeGreaterThan(5);
          if (card.evening.kind !== 'white-night' && card.evening.kind !== 'crowd') expect(sunElevation(place, card.evening.at), card.label).toBeLessThan(-5.5);
        }
      }
    }
  });

  it('differs between two people under the same sky', () => {
    const firsts = seeds(40).map(seed => {
      const dice = new Dice(seed);
      const { id, evening } = firstCard(dealCards(PLACES.London, NOW, FIGURES, dice), dice);
      return { id, words: JSON.stringify(writeEvening(evening, { city: 'London', zone: 'Europe/London', now: NOW, seed })) };
    });
    expect(new Set(firsts.map(({ id }) => id)).size).toBeGreaterThan(5);
    expect(new Set(firsts.map(({ words }) => words)).size).toBeGreaterThan(25);
  });

  it('is the midnight Sun where it does not get dark', () => {
    const now = new Date('2027-06-21T12:00:00Z');
    const { evening } = dealCards(PLACES.Tromsø, now, FIGURES, new Dice(1)).find(({ id }) => id === 'white-night')!;
    if (evening.kind !== 'white-night') throw new Error('not a white night');
    expect(evening.sunElevation).toBeGreaterThan(1);
    expect(writeEvening(evening, { city: 'Tromsø', zone: 'Europe/Oslo', now, seed: 1 })).toMatchObject({ hook: 'The Sun does not set over', word: 'Tromsø', lines: [expect.stringContaining('The Sun at its lowest')] });
  });

  it('comes from the hours between dusk and dawn', () => {
    for (const [name, place] of EVERYWHERE) {
      const { evening, night, deepest } = darkHours(place, NOW);
      expect(evening.length, name).toBeGreaterThan(0);
      expect(night.slice(0, evening.length)).toEqual(evening);
      for (const at of night) expect(sunElevation(place, at), name).toBeGreaterThanOrEqual(deepest.sunElevation);
    }
  });
});

describe('the birthday star', () => {
  it('sent its light in the year of birth or a few years later, and is up tonight', () => {
    for (const [name, place] of EVERYWHERE) {
      for (const year of [1950, 1978, 1995, 2004, 2015]) {
        const star = findBirthStar(place, NOW, DISTANCES, year, new Dice(year));
        expect(star, `${year} in ${name}`).not.toBeNull();
        expect(star!.leftIn).toBeGreaterThanOrEqual(year);
        expect(star!.leftIn - year, `${year} in ${name}`).toBeLessThan(12);
        expect(NOW.getUTCFullYear() + 1 - star!.lightYears - star!.leftIn).toBeGreaterThanOrEqual(0);
        expect(star!.body.elevation).toBeGreaterThan(15);
      }
    }
  });

  it('can be found for every age that may be typed', () => {
    for (const year of [EARLIEST_BIRTH, latestBirth(NOW)]) expect(EVERYWHERE.some(([, place]) => findBirthStar(place, NOW, DISTANCES, year, new Dice(1)))).toBe(true);
  });

  it('has the distance that Hipparcos measured', () => {
    const lightYears = Object.fromEntries(DISTANCES.map(([name, , , , distance]) => [name, distance]));
    expect(lightYears.Sirius).toBeCloseTo(8.6, 1);
    expect(lightYears.Vega).toBeCloseTo(25, 0);
    expect(lightYears.Arcturus).toBeCloseTo(36.7, 0);
  });
});

describe('the sky over a place', () => {
  it('has the Sun, the Moon and the planets where the almanac has them', () => {
    for (const { lat, lon } of Object.values(PLACES)) {
      const at = new Date('2027-01-15T18:30:00Z');
      const sky = new LocalSky({ lat, lon }, at);
      const observer = new Astronomy.Observer(lat, lon, 0);
      const almanac = (body: Astronomy.Body) => {
        const { ra, dec } = Astronomy.Equator(body, at, observer, true, true);
        return Astronomy.Horizon(at, observer, ra, dec);
      };
      const isNear = (spot: { azimuth: number; elevation: number }, { azimuth, altitude }: { azimuth: number; altitude: number }) => {
        expect(spot.elevation).toBeCloseTo(altitude, 0);
        const turn = Math.abs(((spot.azimuth - azimuth + 540) % 360) - 180);
        expect(turn * Math.cos((altitude * Math.PI) / 180)).toBeLessThan(0.5);
      };
      isNear(sunIn(sky), almanac(Astronomy.Body.Sun));
      isNear(moonIn(sky), almanac(Astronomy.Body.Moon));
      for (const planet of planetsIn(sky)) isNear(planet, almanac(planet.name as Astronomy.Body));
    }
  });
});

describe('the Moon in the sky', () => {
  it('is as full as the almanac says, and lit from where the Sun is', () => {
    for (const day of [3, 8, 14, 20, 26]) {
      const at = new Date(Date.UTC(2027, 0, day, 21));
      const { lat, lon } = PLACES.London;
      const { lit, towardsSun } = moonPhaseAt(terrestrialDays(at), eciToJ2000(observerEci(lat, lon, at, 1), at));
      expect(lit, `day ${day}`).toBeCloseTo(Astronomy.Illumination(Astronomy.Body.Moon, at).phase_fraction, 1);
      const sky = new LocalSky(PLACES.London, at);
      const [sun, moon] = [sunIn(sky), moonIn(sky)];
      const turn = ((sun.azimuth - moon.azimuth + 540) % 360) - 180;
      if (Math.abs(turn) > 20 && Math.abs(turn) < 160) expect(Math.sign(towardsSun.x), `day ${day}`).toBe(Math.sign(turn));
    }
  });

  it('has the names of its phases', () => {
    expect([1, 45, 90, 135, 180, 225, 270, 315, 356].map(moonPhaseWords)).toEqual([
      'New Moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full Moon', 'Waning gibbous', 'Last quarter', 'Waning crescent', 'New Moon',
    ]);
  });
});

describe('all satellites at once', async () => {
  const entries = (catalog.sats as string[][]).slice(0, 3000).map(([name, , line1, line2]) => ({ name, line1, line2 }));
  const crowd = await gatherCrowd(PLACES.Pune, NOW, { entries } as unknown as Parameters<typeof gatherCrowd>[2]);

  it('are those over the horizon, each with its way for the film', () => {
    expect(crowd.members.length).toBeGreaterThan(20);
    expect(crowd.members.length).toBeLessThan(entries.length / 4);
    for (const { track } of crowd.members) expect(lookAnglesFrom(PLACES.Pune.lat, PLACES.Pune.lon, track[0], NOW).elevation).toBeGreaterThan(0);
    expect(crowd.starlinks).toBe(crowd.members.filter(({ name }) => name.startsWith('STARLINK')).length);
    expect(CROWD_MINUTES).toBeGreaterThan(1);
  });

  it('are counted in the giant word', () => {
    const lines = seeds(8).map(seed => {
      const { word, hook, lines: [, fact] } = writeEvening(crowd, { city: 'Pune', zone: 'Asia/Kolkata', now: NOW, seed });
      expect(word).toBe(crowd.members.length.toLocaleString('en-US'));
      expect(hook).toBe('Satellites over Pune');
      return fact;
    });
    expect(lines).toContain(`${crowd.starlinks.toLocaleString('en-US')} of them are Starlinks`);
  });
});

describe('the camera', () => {
  it('holds a whole constellation and the edge of the Earth in one picture', () => {
    let count = 0;
    for (const [name, place] of EVERYWHERE) {
      for (const seed of seeds(6)) {
        for (const { evening, label } of dealCards(place, NOW, FIGURES, new Dice(seed))) {
          if (evening.kind !== 'figure') continue;
          count++;
          for (const [format, halfHeight] of [['story', 1920 / 1080], ['post', 1350 / 1080]] as const) {
            const corners = cornersOf(place, evening);
            const frame = frameSky(corners, format);
            for (const spot of corners) {
              const { x, y } = placeIn(frame, spot);
              expect(Math.abs(x), `${label} over ${name}, ${format}`).toBeLessThan(1);
              expect(Math.abs(y), `${label} over ${name}, ${format}`).toBeLessThan(halfHeight);
            }
          }
        }
      }
    }
    expect(count).toBeGreaterThan(30);
  });

  it('is not sent out for a constellation that is too long for a picture', () => {
    const labels = EVERYWHERE.flatMap(([, place]) => seeds(12).flatMap(seed => dealCards(place, NOW, FIGURES, new Dice(seed)).map(({ label }) => label)));
    expect(labels).toContain('Orion');
    expect(labels).not.toContain('Eridanus');
    expect(labels).not.toContain('Hydra');
  });

  it('has north on the left when it looks east, and what is higher above', () => {
    const frame = { azimuth: 90, elevation: 10, fov: 60 };
    expect(placeIn(frame, { azimuth: 90, elevation: 10 }).x).toBeCloseTo(0, 9);
    expect(placeIn(frame, { azimuth: 90, elevation: 10 }).y).toBeCloseTo(0, 9);
    expect(placeIn(frame, { azimuth: 75, elevation: 10 }).x).toBeLessThan(0);
    expect(placeIn(frame, { azimuth: 90, elevation: 20 }).y).toBeGreaterThan(0);
    expect(placeIn(frame, { azimuth: 270, elevation: 0 }).x).toBe(Infinity);
  });

  it('meets a space station in the sunlight, from its lit side if there is a choice', () => {
    for (const { name, place, pass } of passes) {
      for (const seed of seeds(5)) {
        const { at, light } = momentOverCity(pass, place, new Dice(seed));
        const point = pass.track.reduce((a, b) => (Math.abs(b.at.getTime() - at.getTime()) < Math.abs(a.at.getTime() - at.getTime()) ? b : a));
        expect(point.sunlit, name).toBeGreaterThan(0.5);
        const others = pass.track.filter(({ sunlit, elevation }) => sunlit > 0.95 && elevation > 23 && elevation < 47).map(other => lightOnStation(pass.craft.noradId, place, other.at));
        if (others.some(other => other > 0.1)) expect(light, name).toBeGreaterThan(0);
      }
    }
  });
});

describe('the giant word', () => {
  /** Every letter is 0.6 of its size wide. */
  const ink = { font: '', measureText(this: { font: string }, text: string) { return { width: Number(/([\d.]+)px/.exec(this.font)![1]) * 0.6 * text.length }; } } as unknown as Ink;
  const widthOf = (row: string, size: number) => size * (0.6 * row.length + 0.16 * (row.length - 1));

  it('fills the width, but never leaves the picture', () => {
    for (const word of ['MARS', '948', 'JUPITER', 'HYDERABAD', 'SAN FRANCISCO', 'THIRUVANANTHAPURAM', 'SAN CARLOS DE BARILOCHE']) {
      const { size, rows } = fitWord(ink, word, 928, 'Jost', 240);
      expect(rows.join(' ')).toBe(word);
      expect(size).toBeLessThanOrEqual(240);
      for (const row of rows) expect(widthOf(row, size), word).toBeLessThanOrEqual(928.001);
    }
  });

  it('takes two rows rather than small letters', () => {
    expect(fitWord(ink, 'NEW YORK', 928, 'Jost', 240).rows).toHaveLength(1);
    expect(fitWord(ink, 'SAN CARLOS DE BARILOCHE', 928, 'Jost', 240).rows).toEqual(['SAN CARLOS', 'DE BARILOCHE']);
  });
});

describe('the words on the picture', () => {
  const at = (day: number, hour: number, minute = 0) => new Date(Date.UTC(2026, 11, day, hour, minute));
  const order = (more: Partial<WordOrder> = {}): WordOrder => ({ city: 'London', zone: 'UTC', now: NOW, seed: 1, ...more });

  it('call an evening what people call it', () => {
    expect(dayWords(at(27, 19, 42), at(27, 15), 'UTC')).toBe('Tonight');
    expect(dayWords(at(28, 1), at(27, 20), 'UTC')).toBe('Tonight');
    expect(dayWords(at(28, 5, 40), at(27, 20), 'UTC')).toBe('Tomorrow morning');
    expect(dayWords(at(28, 19), at(27, 15), 'UTC')).toBe('Tomorrow evening');
    expect(dayWords(at(27, 6), at(27, 1), 'UTC')).toBe('This morning');
    expect(dayWords(at(30, 19), at(27, 15), 'UTC')).toBe('Wednesday evening');
    expect(isTonight(at(28, 19), at(27, 20), 'UTC')).toBe(false);
  });

  it('go by the clocks of the place, whoever looks at it', () => {
    const moment = new Date('2026-12-27T20:30:00Z');
    expect(clockTime(moment, 'Asia/Kolkata', false)).toBe('02:00');
    expect(clockTime(moment, 'America/New_York', true)).toBe('3:30 PM');
    expect(longDay(moment, 'Asia/Kolkata')).toMatch(/Monday,? 28 December/);
    expect(dayWords(moment, new Date('2026-12-27T14:00:00Z'), 'Asia/Kolkata')).toBe('Tonight');
    expect(sharesClock('Europe/London', moment)).toBe(sharesClock('Africa/Accra', moment));
    expect(sharesClock('Asia/Kolkata', moment) && sharesClock('Asia/Tokyo', moment)).toBe(false);
    expect(() => clockTime(moment, 'Mars/Olympus_Mons', false)).not.toThrow();
  });

  it('write the time as the device does', () => {
    expect(clockTime(at(27, 19, 5), 'UTC', false)).toBe('19:05');
    expect(clockTime(at(27, 19, 5), 'UTC', true)).toBe('7:05 PM');
  });

  it('point the right way', () => {
    expect([0, 44, 91, 200, 337, 359, -45].map(directionWords)).toEqual(['north', 'north-east', 'east', 'south', 'north-west', 'north', 'north-west']);
  });

  it('keep the city to themselves when asked to', () => {
    for (const [name, place] of EVERYWHERE) {
      const star = findBirthStar(place, NOW, DISTANCES, 1990, new Dice(3))!;
      const evenings = [star, ...dealCards(place, NOW, FIGURES, new Dice(5)).map(({ evening }) => evening)];
      for (const evening of evenings) {
        for (const seed of seeds(6)) {
          expect(JSON.stringify(writeEvening(evening, order({ city: null, zone: place.zone, seed }))), evening.kind).not.toContain(name);
          if (evening !== star) expect(JSON.stringify(writeEvening(evening, order({ city: name, zone: place.zone, seed }))), evening.kind).toContain(name);
        }
      }
    }
  });

  it('say of a pass only what is true of it', () => {
    for (const { name, pass } of passes) {
      for (const seed of seeds(12)) {
        const { hook, word, lines: [when, fact], message } = writeEvening(pass, order({ city: name, seed }));
        expect(hook).toMatch(/ over$/);
        expect(word).toBe(name);
        expect(when).toContain(`Look ${directionWords(pass.first.azimuth)}`);
        expect(when).toContain(clockTime(pass.first.at, 'UTC'));
        expect(message).toContain(`${pass.craft.the.slice(1)} comes over ${name}`);
        if (fact.includes('° high')) expect(fact).toContain(`${Math.round(pass.highest.elevation)}°`);
        if (fact.includes('fades')) expect(pass.fades).toBe(true);
        if (fact.includes('overhead')) expect(pass.highest.elevation).toBeGreaterThan(65);
        if (fact.includes('Brighter')) expect(Math.min(...pass.track.map(({ magnitude }) => magnitude ?? 9))).toBeLessThan(-1.46);
      }
    }
  });

  it('say when a constellation stands highest only if that is during the night', () => {
    for (const [name, place] of EVERYWHERE) {
      const { night } = darkHours(place, NOW);
      for (const { evening, label } of dealCards(place, NOW, FIGURES, new Dice(11))) {
        if (evening.kind !== 'figure' || !evening.highestAt) continue;
        expect(evening.highestAt.getTime(), `${label} over ${name}`).toBeGreaterThan(night[0].getTime());
        expect(evening.highestAt.getTime(), `${label} over ${name}`).toBeLessThan(night.at(-1)!.getTime());
      }
    }
  });

  it('leave room for a few of one\u2019s own', () => {
    expect(writeEvening(passes[0].pass, order({ own: '  Good night, Mum ' })).own).toBe('Good night, Mum');
    expect(writeEvening(passes[0].pass, order()).own).toBe('');
  });
});

describe('links to the networks', () => {
  it('carry the message and the address unharmed', () => {
    const message = 'China’s space station over São Paulo. Tonight & tomorrow?';
    const link = 'https://skyport.space/tonight';
    for (const { name, href } of networksFor(message, link)) {
      const words = [...new URL(href).searchParams.values()].join(' ');
      expect(words, name).toContain(link);
      if (name !== 'Facebook') expect(words, name).toContain(message);
    }
  });
});
