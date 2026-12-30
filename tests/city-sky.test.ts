import { afterEach, describe, expect, it, vi } from 'vitest';
import sitemap from '@/app/sitemap';
import { REGIONS, slugOf } from '@/lib/city-sky/big-cities';
import { calendarFile, entryOf, followAddress, googleCalendarLink } from '@/lib/city-sky/calendar';
import { brightStars, bundledOrbits, CITY_PAGES, cityPage, fullName, neighbours } from '@/lib/city-sky/city-pages';
import { cloudsAt, loadClouds } from '@/lib/city-sky/clouds';
import { DOME_RADIUS, onDome, placeLabels } from '@/lib/city-sky/dome';
import { forecast, orbitAge } from '@/lib/city-sky/forecast';
import { DAYS_AHEAD, ISS, type CityPass, type OrbitLines } from '@/lib/city-sky/shapes';
import { brightnessWords, passSentence, plainDay, timeWords, wayWords, worthOf } from '@/lib/city-sky/words';
import { sunlitFraction, sunPosition } from '@/lib/frames';
import { getStateVector, lookAnglesFrom, predictPasses } from '@/lib/satellite-engine';
import { sunElevation } from '@/lib/tonight/evening';

/** As they were on 30 December 2026: the catalogue in the repository is renewed from time to time. */
const ORBITS: OrbitLines = [
  [25544, '1 25544U 98067A   26359.70258256  .00006352  00000+0  11918-3 0  9998', '2 25544  51.6324  72.1812 0006647 167.1757 192.9402 15.49996160601443'],
  [48274, '1 48274U 21035A   26359.15388923  .00012928  00000+0  16257-3 0  9995', '2 48274  41.4684 241.4549 0005552 129.7220 230.4108 15.59440846322992'],
  [20580, '1 20580U 90037B   26359.63088922  .00003093  00000+0  87985-4 0  9992', '2 20580  28.4712 210.1832 0002354 109.3769 250.7082 15.32689290817956'],
];
const FROM = new Date('2026-12-30T11:00:00Z');
const PUNE = cityPage('pune');
const LONDON = cityPage('london');
const pune = forecast(PUNE, ORBITS, brightStars(), FROM);
const stationPasses = pune.passes.filter(({ craftId }) => craftId === ISS);

/** By another way than the forecast: is the station up, in the Sun, over a dark city? */
function canBeSeen(place: { lat: number; lon: number }, at: Date): boolean {
  const { r } = getStateVector({ noradId: ISS }, at)!;
  return lookAnglesFrom(place.lat, place.lon, r, at).elevation > 10 && sunlitFraction(r, sunPosition(at)) > 0.5 && sunElevation(place, at) < -6;
}

describe('the cities', () => {
  it('have a page each, with an address that can be typed', () => {
    const listed = REGIONS.flatMap(({ cities }) => cities.flatMap(([, names]) => names));
    expect(CITY_PAGES).toHaveLength(listed.length);
    expect(new Set(CITY_PAGES.map(({ slug }) => slug)).size).toBe(listed.length);
    CITY_PAGES.forEach(({ slug }) => expect(slug).toMatch(/^[a-z]+(-[a-z]+)*$/));
    expect(slugOf('São Paulo')).toBe('sao-paulo');
    expect(cityPage('new-york').name).toBe('New York');
  });

  it('are where the space station can be seen at all', () => {
    CITY_PAGES.forEach(({ lat }) => expect(Math.abs(lat)).toBeLessThan(62));
  });

  it('are the ones meant, not others of the same name', () => {
    expect(cityPage('hyderabad')).toMatchObject({ country: 'India', zone: 'Asia/Kolkata' });
    expect(cityPage('birmingham')).toMatchObject({ country: 'United Kingdom', zone: 'Europe/London' });
    expect(cityPage('santiago').country).toBe('Chile');
    expect(cityPage('perth').country).toBe('Australia');
    expect(neighbours(PUNE, 3).map(({ name }) => name)).toEqual(['Mumbai', 'Nashik', 'Surat']);
  });

  it('write the time as people there do', () => {
    const at = new Date('2027-01-03T01:04:31Z');
    expect(timeWords(at, PUNE)).toBe('6:34 AM');
    expect(timeWords(at, LONDON)).toBe('01:04');
    expect(timeWords(at, cityPage('berlin'))).toBe('02:04');
    expect(timeWords(at, cityPage('chicago'))).toBe('7:04 PM');
    expect(plainDay(at, PUNE)).toBe('Sunday 3 January');
    expect(plainDay(at, cityPage('chicago'))).toBe('Saturday 2 January');
  });

  it('are named in full without saying anything twice', () => {
    expect(fullName(PUNE)).toBe('Pune, India');
    expect(fullName(cityPage('singapore'))).toBe('Singapore');
    expect(fullName(cityPage('hong-kong'))).toBe('Hong Kong');
  });

  it('are all in the sitemap', () => {
    const addresses = sitemap().map(({ url }) => url);
    expect(addresses).toContain('https://skyport.space/iss');
    CITY_PAGES.forEach(({ slug }) => expect(addresses).toContain(`https://skyport.space/iss/${slug}`));
  });
});

describe('the forecast', () => {
  it('lists passes in order, for ten days', () => {
    const times = pune.passes.map(({ first }) => first.at.getTime());
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(times[0]).toBeGreaterThan(FROM.getTime() - 15 * 60_000);
    expect(times.at(-1)! - FROM.getTime()).toBeLessThan(DAYS_AHEAD * 86_400_000);
    expect(new Set(pune.passes.map(({ craftId }) => craftId))).toEqual(new Set([25544, 48274, 20580]));
  });

  it('only has passes that can really be seen', () => {
    expect(stationPasses.length).toBeGreaterThan(8);
    for (const { first, highest, last } of stationPasses) {
      [first, highest, last].forEach(({ at, elevation }) => {
        expect(canBeSeen(PUNE, at)).toBe(true);
        expect(elevation).toBeGreaterThanOrEqual(10);
      });
      expect(canBeSeen(PUNE, new Date(first.at.getTime() - 30_000))).toBe(false);
      expect(canBeSeen(PUNE, new Date(last.at.getTime() + 30_000))).toBe(false);
    }
  });

  it('comes to the same seconds whenever it is asked', () => {
    const later = forecast(PUNE, ORBITS, [], new Date(FROM.getTime() + 47 * 60_000 + 13_337)).passes;
    const known = pune.passes.map(({ craftId, first, last }) => `${craftId} ${first.at.getTime()} ${last.at.getTime()}`);
    later.slice(0, 12).forEach(({ craftId, first, last }) => expect(known).toContain(`${craftId} ${first.at.getTime()} ${last.at.getTime()}`));
  });

  it('misses none', () => {
    for (let t = FROM.getTime(); t < FROM.getTime() + DAYS_AHEAD * 86_400_000; t += 60_000) {
      if (!canBeSeen(PUNE, new Date(t))) continue;
      expect(stationPasses.some(({ first, last }) => t >= first.at.getTime() - 5000 && t <= last.at.getTime() + 5000), new Date(t).toISOString()).toBe(true);
    }
  });

  it('says so if the station only comes by day or in the shadow', () => {
    const london = forecast(LONDON, ORBITS, [], FROM);
    expect(london.passes.filter(({ craftId }) => craftId === ISS)).toEqual([]);
    expect(predictPasses(ISS, LONDON.lat, LONDON.lon, { from: FROM, hours: 240, minElevation: 10 }).length).toBeGreaterThan(20); // it does come
    for (let t = FROM.getTime(); t < FROM.getTime() + DAYS_AHEAD * 86_400_000; t += 60_000) expect(canBeSeen(LONDON, new Date(t))).toBe(false);
    expect(london.next).toBeNull();
    expect(london.night.planets.length).toBeGreaterThan(0);
  });

  it('puts a good pass of another craft first when the station does not come', () => {
    const sydney = forecast(cityPage('sydney'), ORBITS, brightStars(), FROM);
    expect(sydney.next!.pass.craftId).toBe(48274);
    expect(worthOf(sydney.next!.pass)).not.toBe('low');
    expect(sydney.next!.landmarks.map(({ name }) => name)).toEqual(expect.arrayContaining(['Moon', 'Sirius', 'Canopus']));
  });

  it('keeps a pass until it is over', () => {
    const [first] = stationPasses;
    const during = new Date((first.first.at.getTime() + first.last.at.getTime()) / 2);
    expect(forecast(PUNE, ORBITS, [], during).next!.pass.last.at.getTime()).toBeCloseTo(first.last.at.getTime(), -4);
    expect(forecast(PUNE, ORBITS, [], new Date(first.last.at.getTime() + 10_000)).next!.pass.first.at.getTime()).toBeGreaterThan(first.last.at.getTime());
  });

  it('knows the planets, the Moon and the darkness', () => {
    const { planets, moon, darkness } = pune.night;
    expect(planets[0].name).toBe('Venus');
    planets.forEach(({ at, elevation }) => {
      expect(sunElevation(PUNE, at)).toBeLessThan(-6);
      expect(elevation).toBeGreaterThan(10);
    });
    expect(moon.angle).toBeGreaterThan(260); // last quarter on 30 December 2026
    expect(moon.angle).toBeLessThan(285);
    expect(darkness!.from.getTime()).toBeLessThan(darkness!.until.getTime());
  });

  it('knows how old orbits are', () => {
    expect(orbitAge(ORBITS, new Date('2026-12-26T03:41:36Z'))).toBeCloseTo(1, 1); // the oldest: day 359.15, 25 December
    expect(bundledOrbits().map(([noradId]) => noradId)).toEqual([25544, 48274, 20580]);
  });
});

describe('the chart', () => {
  it('has north at the top and, as it is held overhead, east on the left', () => {
    expect(onDome({ azimuth: 0, elevation: 0 })).toEqual([-0, -DOME_RADIUS]);
    expect(onDome({ azimuth: 90, elevation: 0 })[0]).toBe(-DOME_RADIUS);
    expect(onDome({ azimuth: 270, elevation: 0 })[0]).toBe(DOME_RADIUS);
    expect(Math.hypot(...onDome({ azimuth: 123, elevation: 90 }))).toBe(0);
  });

  it('never writes one name over another', () => {
    const { pass, landmarks } = pune.next!;
    const { times, names } = placeLabels([['6:35 AM', onDome(pass.first)], ['6:39 AM', onDome(pass.last)]], landmarks, pass.path.map(spot => onDome(spot)));
    expect(times).toHaveLength(2);
    const spans = [...times, ...names].map(({ text, at: [x, y], anchor }) => {
      const width = text.length * 5;
      const left = anchor === 'start' ? x : anchor === 'end' ? x - width : x - width / 2;
      return [left, y - 9, left + width, y];
    });
    spans.forEach((a, i) => spans.slice(i + 1).forEach(b => expect(a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]).toBe(false)));
  });
});

const moment = (time: string, azimuth: number, elevation: number) => ({ at: new Date(`2027-01-03T${time}Z`), azimuth, elevation });
const PASS: CityPass = {
  craftId: ISS, craft: 'Space station', fades: false, magnitude: -3.4, path: [],
  first: moment('01:04:31', 318, 10), highest: moment('01:07:40', 47, 65), last: moment('01:11:03', 130, 10),
};

describe('the words', () => {
  it('tell where to look, and when', () => {
    expect(passSentence(PASS, PUNE)).toBe('Look north-west at 6:34 AM. It climbs until it is high up in the north-east, and is gone in the south-east at 6:41 AM.');
    expect(passSentence({ ...PASS, highest: moment('01:07:40', 47, 15) }, PUNE)).toContain('It stays low, just above the rooftops in the north-east');
    expect(passSentence({ ...PASS, fades: true, last: moment('01:07:44', 48, 65) }, PUNE)).toBe('Look north-west at 6:34 AM. It climbs until it is high up, and fades away in the north-east at 6:37 AM.');
    expect(passSentence({ ...PASS, first: moment('01:07:36', 46, 65) }, PUNE)).toBe('Look north-east at 6:37 AM. It appears high up, sinks from there and is gone in the south-east at 6:41 AM.');
    expect(wayWords(PASS)).toBe('from north-west to south-east');
    expect(wayWords({ ...PASS, last: moment('01:05:10', 320, 12) })).toBe('in the north-west');
  });

  it('tell which passes are worth it', () => {
    expect(worthOf(PASS)).toBe('great');
    expect(worthOf({ ...PASS, craftId: 20580, magnitude: null })).toBe('good');
    expect(worthOf({ ...PASS, highest: moment('01:07:40', 47, 14) })).toBe('low');
    expect(brightnessWords(-3.4)).toContain('more than any star');
    expect(brightnessWords(-1)).toBe('As bright as the brightest stars');
  });
});

describe('the calendar', () => {
  const entry = entryOf(PASS, PUNE);

  it('is a file that calendars can read', () => {
    const file = calendarFile('Space station over Pune', [entry], FROM);
    expect(file).toContain('DTSTART:20270103T010431Z\r\nDTEND:20270103T011103Z\r\n');
    expect(file).toContain('TRIGGER:-PT10M');
    expect(file).toContain('UID:25544-pune-2027-01-03T01@skyport.space');
    file.split('\r\n').forEach(line => expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75));
    const unfolded = file.replace(/\r\n /g, '');
    expect(unfolded).toContain('up to 65° high in the north-east\\, gone in the south-east.\\nVery bright');
    expect(unfolded.match(/^BEGIN:/gm)).toHaveLength(unfolded.match(/^END:/gm)!.length);
  });

  it('has a link for Google, and an address to follow', () => {
    const link = new URL(googleCalendarLink(entry));
    expect(link.searchParams.get('dates')).toBe('20270103T010431Z/20270103T011103Z');
    expect(link.searchParams.get('text')).toBe('Space station over Pune');
    expect(followAddress('pune')).toBe('webcal://skyport.space/calendar/pune.ics');
  });
});

describe('the clouds', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('are those of the nearest hour', async () => {
    const hour = Date.UTC(2027, 0, 3, 1) / 1000;
    const ask = vi.fn(async () => new Response(JSON.stringify({ hourly: { time: [hour, hour + 3600, hour + 7200, hour + 10800], cloud_cover: [10, 50, 90, null] } })));
    vi.stubGlobal('fetch', ask);
    const clouds = await loadClouds(PUNE);
    expect(cloudsAt(clouds, new Date('2027-01-03T01:04:31Z'))).toBe('clear');
    expect(cloudsAt(clouds, new Date('2027-01-03T01:40:00Z'))).toBe('some');
    expect(cloudsAt(clouds, new Date('2027-01-03T03:00:00Z'))).toBe('cloudy');
    expect(cloudsAt(clouds, new Date('2027-01-03T04:00:00Z'))).toBeNull();
    expect(cloudsAt(clouds, new Date('2027-01-09T04:00:00Z'))).toBeNull();
    expect(String((ask.mock.calls as unknown as string[][])[0][0])).toContain('latitude=18.52&longitude=73.86');
  });

  it('may fail, and then nobody guesses', async () => {
    vi.stubGlobal('fetch', async () => new Response('', { status: 503 }));
    await expect(loadClouds(PUNE)).rejects.toThrow('503');
  });
});

describe('newer orbits', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.resetModules(); });

  const loadWith = async (answer: unknown) => {
    vi.stubEnv('NEXT_PUBLIC_CATALOG_URL', 'https://example.test/catalog.json');
    vi.stubGlobal('fetch', async (url: string) => (url === 'https://example.test/stations.json' ? new Response(JSON.stringify(answer)) : new Response('', { status: 404 })));
    const { loadFreshOrbits } = await import('@/lib/city-sky/fresh-orbits');
    return loadFreshOrbits();
  };

  it('are taken if they make sense', async () => expect(await loadWith({ orbits: ORBITS })).toEqual(ORBITS));
  it('are left alone if not', async () => {
    expect(await loadWith({ orbits: [[25544, 'x', 'y']] })).toBeNull();
    vi.resetModules();
    expect(await loadWith({})).toBeNull();
  });
});
