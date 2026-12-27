import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { eciToSceneAxes, moonPosition, sunPosition, type Vec3 } from '@/lib/frames';
import { getGMST } from '@/lib/satellite-engine';
import { nameOf, parseSharedView } from '@/lib/share-link';
import { FEATURE_PARAM, FEATURES, SHARED_VIEW_PARAMS } from '@/lib/share-params';
import { addressOf, ARRIVAL_SCRIPT, arrivalOf } from '@/lib/start/arrival';
import { focalLength, frameEarth, globeArea, GLOBE_DISTANCE, yawOver } from '@/lib/start/framing';
import { skyNow } from '@/lib/start/sky-now';

const degrees = (radians: number) => (radians * 180) / Math.PI;
const angleBetween = (a: Vec3, b: Vec3) => {
  const cosine = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b));
  return degrees(Math.acos(Math.min(1, cosine)));
};

describe('the sky of the start picture', () => {
  const dates = Array.from({ length: 60 }, (_, i) => new Date(Date.UTC(2026, 0, 1) + i * 47.3 * 86400000)); // to 2033

  it('has the Sun where the globe has it', () => {
    const worst = Math.max(...dates.map(date => angleBetween(skyNow(date).sun, eciToSceneAxes(sunPosition(date)))));
    expect(worst).toBeLessThan(0.02);
  });

  it('has the Moon where the globe has it', () => {
    const worst = Math.max(...dates.map(date => angleBetween(skyNow(date).moon, eciToSceneAxes(moonPosition(date)))));
    expect(worst).toBeLessThan(0.5);
  });

  it('turns the Earth as far as the globe does', () => {
    for (const date of dates) {
      const difference = skyNow(date).earthTurn - getGMST(date);
      expect(Math.abs(degrees(Math.sin(difference)))).toBeLessThan(0.01);
      expect(Math.cos(difference)).toBeGreaterThan(0);
    }
  });
});

describe('the side of the Earth that is shown', () => {
  /** Longitude below the camera, degrees. */
  const longitudeAt = (date: Date, timezoneOffset: number) => {
    const longitude = 180 - degrees(yawOver(date, timezoneOffset) + skyNow(date).earthTurn);
    return longitude - 360 * Math.round(longitude / 360);
  };
  const INDIA = -330;

  it("is the visitor's own at midday", () => {
    expect(longitudeAt(new Date('2026-12-27T06:30:00Z'), INDIA)).toBeCloseTo(82.5, 1);
  });

  it('turns towards the day at night, with home still in view', () => {
    const evening = longitudeAt(new Date('2026-12-27T16:30:00Z'), INDIA); // 22:00
    expect(evening).toBeLessThan(82.5 - 60);
    expect(evening).toBeGreaterThanOrEqual(82.5 - 77.1);
    const early = longitudeAt(new Date('2026-12-27T21:30:00Z'), INDIA); // 03:00
    expect(early).toBeGreaterThan(82.5 + 60);
    expect(early).toBeLessThanOrEqual(82.5 + 77.1);
  });
});

describe('where the Earth stands on the screen', () => {
  /** Centre and radius of the Earth's disc in the window. */
  const discOf = (screen: { width: number; height: number }, share: number, canvas = { left: 0, top: 0, ...screen }) => {
    const { distance, shiftX, shiftY } = frameEarth(canvas, screen, share, GLOBE_DISTANCE);
    return {
      x: canvas.left + canvas.width / 2 + shiftX,
      y: canvas.top + canvas.height / 2 + shiftY,
      radius: (focalLength(canvas.height) * 2) / Math.sqrt(distance ** 2 - 4),
    };
  };
  const screens = { computer: { width: 1440, height: 900 }, tablet: { width: 820, height: 1180 }, phone: { width: 390, height: 844 }, sideways: { width: 844, height: 390 } };

  it.each(Object.entries(screens))('is whole and beside the words on a %s', (_, screen) => {
    const { x, y, radius } = discOf(screen, 1);
    expect(x - radius).toBeGreaterThanOrEqual(0);
    expect(x + radius).toBeLessThanOrEqual(screen.width);
    expect(y - radius).toBeGreaterThanOrEqual(0);
    expect(y + radius).toBeLessThanOrEqual(screen.height);
    if (screen.width > 760 && screen.width > screen.height) expect(x - radius).toBeGreaterThan(screen.width * 0.44);
    else expect(y + radius).toBeLessThan(screen.height * 0.56);
  });

  it('stays put when the bars take their share of the window', () => {
    const full = discOf(screens.computer, 1);
    const withBars = discOf(screens.computer, 1, globeArea(1440, 900));
    expect(withBars.x).toBeCloseTo(full.x);
    expect(withBars.y).toBeCloseTo(full.y);
    expect(withBars.radius).toBeCloseTo(full.radius);
  });

  it('ends in the plain globe view', () => {
    expect(frameEarth(globeArea(1440, 900), screens.computer, 0, GLOBE_DISTANCE)).toEqual({ distance: GLOBE_DISTANCE, shiftX: 0, shiftY: 0 });
  });
});

describe('how someone arrives', () => {
  const arrive = (query: string, hash = '', hasVisited = false) => arrivalOf(query, hash, hasVisited, '#start', SHARED_VIEW_PARAMS);

  it('shows the start page once', () => {
    expect(arrive('')).toBe('first');
    expect(arrive('?utm_source=newsletter')).toBe('first');
    expect(arrive('', '', true)).toBe('again');
    expect(arrive('', '#start', true)).toBe('first');
  });

  it.each(['?sat=iss', '?view=sky', '?sim=artemis-ii', '?world=saturn', '?site=ksc-lc-39b', '?landing=apollo-11', '?utm_source=x&sat=iss'])(
    'goes straight to what %s leads to', query => {
      expect(arrive(query)).toBe('link');
      expect(arrive(query, '', true)).toBe('link');
    });

  it('leaves its answer on the document before anything is drawn', () => {
    const run = (search: string, storage: unknown, pathname = '/') => {
      const document = { documentElement: { dataset: {} as Record<string, string> } };
      const location = { pathname, search, hash: '' };
      const history = { state: null, replaceState: (_: unknown, __: string, address: string) => { location.search = address.slice(1); } };
      new Function('document', 'location', 'history', 'localStorage', ARRIVAL_SCRIPT)(document, location, history, storage);
      return document.documentElement.dataset.arrival;
    };
    expect(run('', { getItem: () => null })).toBe('first');
    expect(run('', { getItem: () => '1' })).toBe('again');
    expect(run('?sat=iss', { getItem: () => { throw new Error('storage is blocked'); } })).toBe('link');
    expect(run('', { getItem: () => null }, '/ride')).toBe('link');
  });
});

describe('the name of what a link opens', () => {
  it.each([
    ['?world=saturn', 'Saturn'],
    ['?sat=25544', 'ISS (ZARYA)'],
    ['?landing=apollo-11', 'Apollo 11'],
    ['?sat=101512', null],
    ['?view=sky', null],
  ])('%s: %s', (query, name) => {
    const found = nameOf(parseSharedView(query));
    if (name) expect(found).toContain(name);
    else expect(found).toBeNull();
  });
});

describe('leaving the start page', () => {
  beforeEach(() => { vi.resetModules(); });
  afterEach(() => { vi.restoreAllMocks(); });

  it('moves the Earth over smoothly, and only once', async () => {
    const { getWelcomeShare, leaveStart, getStart } = await import('@/lib/start/start-store');
    const now = vi.spyOn(performance, 'now').mockReturnValue(10_000);
    expect(getWelcomeShare()).toBe(1);

    leaveStart('sky');
    expect(getWelcomeShare(10_000)).toBe(1);
    expect(getWelcomeShare(11_200)).toBeCloseTo(0.5);
    expect(getWelcomeShare(12_400)).toBe(0);

    now.mockReturnValue(11_000);
    leaveStart('globe');
    expect(getStart().choice).toBe('sky');
    expect(getWelcomeShare(12_400)).toBe(0);
  });

  it('keeps the picture up until the globe has been drawn', async () => {
    const { isStartPictureUp, reportLoaded, reportSatellites, getStart } = await import('@/lib/start/start-store');
    reportSatellites(17_003);
    expect(isStartPictureUp()).toBe(true);
    reportLoaded('globe');
    expect(isStartPictureUp()).toBe(false);
    expect(getStart()).toMatchObject({ satelliteCount: 17_003, loaded: { picture: false, globe: true, satellites: true } });
  });
});

describe('the pages of the ride and of tonight’s sky', () => {
  const address = (path: string, query = '', hash = '') => addressOf(path, query, hash, FEATURES, FEATURE_PARAM);

  it('lead into the app, with campaign tags kept', () => {
    expect(address('/ride')).toBe('/?open=ride');
    expect(address('/tonight/', '?utm_source=x', '#a')).toBe('/?open=tonight&utm_source=x#a');
  });

  it('leave every other page alone', () => {
    for (const path of ['/', '/riders', '/ride/more', '/index.html']) expect(address(path)).toBeNull();
  });
});
