import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { arrivalAzimuth, hiddenRocketShare } from '@/components/sites/arrival-view';
import { buildStage, framingOf, standOf } from '@/components/sites/stage';
import { hasRocketModel, rocketHeight } from '@/lib/sites/rocket-shapes';
import { loadPlace, type PlaceDetails } from '@/lib/sites/site-data';

const PUBLIC = resolve(__dirname, '../public');
const DEGREE = Math.PI / 180;
const VIEW_WIDTHS = 3.9; // distance of the camera on a wide screen, in radii of what it frames

const pads = readdirSync(`${PUBLIC}/data/sites`)
  .filter(file => file.endsWith('.json') && file !== 'rockets.json')
  .map(file => JSON.parse(readFileSync(`${PUBLIC}/data/sites/${file}`, 'utf8')) as PlaceDetails)
  .flatMap(place => place.sites
    .filter(site => site.kind === 'launch-pad' && site.rockets?.some(hasRocketModel))
    .map(site => [site.id, place.id] as const));

const eyeAt = (target: THREE.Vector3, distance: number, azimuth: number, elevation: number) =>
  new THREE.Vector3(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), -Math.cos(azimuth) * Math.cos(elevation))
    .multiplyScalar(distance).add(target);

describe('the side a site is seen from on arrival', () => {
  it('has the Sun over a shoulder, near the north-south line', () => {
    expect(arrivalAzimuth(135 * DEGREE, () => 0)).toBeCloseTo(135 * DEGREE + 0.75);
  });

  it('is another one where something hides the first', () => {
    const first = arrivalAzimuth(2, () => 0);
    expect(arrivalAzimuth(2, azimuth => (azimuth === first ? 1 : 0))).not.toBe(first);
  });

  it('stays the same for a mere strut in front', () => {
    const first = arrivalAzimuth(2, () => 0);
    expect(arrivalAzimuth(2, azimuth => (azimuth === first ? 0.05 : 0))).toBe(first);
  });
});

describe('the rocket on its pad', () => {
  beforeAll(() => void vi.stubGlobal('fetch', async (url: string) => new Response(readFileSync(PUBLIC + url))));
  afterAll(() => void vi.unstubAllGlobals());

  it.each(pads)('%s shows most of it on arrival, at any time of the day', async (siteId, placeId) => {
    const place = await loadPlace(placeId);
    const items = buildStage(place);
    const site = place.details.sites.find(({ id }) => id === siteId)!;
    const { target, radius, elevation } = framingOf(place, items, siteId, null);
    const rocket = { position: standOf(place, site).position, height: rocketHeight(site.rockets!.find(hasRocketModel)!) };
    const structures = items.flatMap(({ object }) => object ?? []);
    const hiddenFrom = (azimuth: number) => hiddenRocketShare(rocket, eyeAt(target, radius * VIEW_WIDTHS, azimuth, elevation), structures);
    for (const sunAzimuth of [115, 150, 180, 210, 245]) {
      const towardsSun = (place.details.lat > 0 ? sunAzimuth : 180 - sunAzimuth) * DEGREE;
      expect(hiddenFrom(arrivalAzimuth(towardsSun, hiddenFrom)), `Sun at ${sunAzimuth}°`).toBeLessThanOrEqual(0.3);
    }
  });
});
