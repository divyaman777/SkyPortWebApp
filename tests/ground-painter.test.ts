import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGroundUniforms } from '@/components/ride/ground-material';
import { GroundPainter, piecesOf, simplePiecesOf } from '@/components/ride/ground-painter';
import { GroundLoader, pieceKey } from '@/lib/ride/ground-loader';
import { chooseTiles, tileKey, type GroundView, type Tile } from '@/lib/ride/ground-tiles';
import { EARTH_RADIUS_KM } from '@/lib/space-scale';

type Answer = number | 'no network' | 'never';
/** What the made-up network says to an address. */
let answerTo: (url: string) => Answer;
let asked: string[];

const PHOTO = /s2cloudless_3857\/default\/g\/(\d+)\/(\d+)\/(\d+)\.jpg/;
const zoomOfPhoto = (url: string): number | null => (PHOTO.test(url) ? Number(url.match(PHOTO)![1]) : null);
const askedFor = (part: string): number => asked.filter(url => url.includes(part)).length;
const settle = () => vi.advanceTimersByTimeAsync(5);
/** For what has to be over within ten seconds, although a service is in trouble. */
async function inTime<T>(work: Promise<T>): Promise<T> {
  await vi.advanceTimersByTimeAsync(10_000);
  return work;
}

beforeEach(() => {
  vi.useFakeTimers();
  asked = [];
  answerTo = () => 200;
  vi.stubGlobal('fetch', vi.fn((url: string, { signal }: { signal: AbortSignal }) => {
    asked.push(url);
    const answer = answerTo(url);
    if (answer === 'no network') return Promise.reject(new TypeError('no network'));
    if (answer === 'never') return new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error('aborted'))));
    return Promise.resolve(new Response(new Blob([url]), { status: answer }));
  }));
  vi.stubGlobal('createImageBitmap', vi.fn(() => Promise.resolve({ width: 256, height: 256, close: () => {} })));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('the downloads of the land', () => {
  const tile: Tile = { z: 9, x: 303, y: 170 };

  it('asks again for a lost photo, but only after a pause', async () => {
    const loader = new GroundLoader();
    answerTo = () => 'no network';
    expect(await loader.file({ layer: 'photo', tile })).toBeNull();
    const first = asked.length;
    expect(await loader.file({ layer: 'photo', tile })).toBeNull();
    expect(asked).toHaveLength(first);
    answerTo = () => 200;
    await vi.advanceTimersByTimeAsync(1500);
    expect(await loader.file({ layer: 'photo', tile })).toBeInstanceOf(Blob);
    expect(asked).toHaveLength(first + 1);
  });

  it('waits longer each time, so that a service in trouble is left in peace', async () => {
    const loader = new GroundLoader();
    answerTo = () => 503;
    for (let second = 0; second < 300; second++) {
      void loader.file({ layer: 'photo', tile });
      await vi.advanceTimersByTimeAsync(1000);
    }
    expect(asked.length).toBeLessThan(25);
  });

  it('does not ask again for what does not exist', async () => {
    const loader = new GroundLoader();
    answerTo = () => 404;
    await loader.file({ layer: 'photo', tile });
    await vi.advanceTimersByTimeAsync(600_000);
    expect(await loader.file({ layer: 'photo', tile })).toBeNull();
    expect(asked).toHaveLength(1);
  });

  it('lets what is seen soon go first, in its own order', async () => {
    const loader = new GroundLoader();
    answerTo = () => 'never';
    const column = (x: number) => ({ layer: 'photo' as const, tile: { z: 9, x, y: 0 } });
    for (let x = 0; x < 30; x++) void loader.file(column(x), x < 20); // 20 at once, 10 in line
    void loader.file(column(100), true);
    void loader.file(column(101), true);
    void loader.file(column(29), true); // was in line already
    await settle();
    expect(asked).toHaveLength(20);
    answerTo = () => 200;
    await vi.advanceTimersByTimeAsync(12_000);
    const order = asked.slice(20).filter(url => !/\/0\/(\d|1\d)\.jpg/.test(url)).map(url => url.match(/\/(\d+)\.jpg/)![1]);
    expect(order.slice(0, 3)).toEqual(['100', '101', '29']);
  });

  describe('from a service that blocks crowds', () => {
    const photos = (count: number, from = 0) => Array.from({ length: count }, (_, i) => ({ layer: 'photo' as const, tile: { z: 9, x: from + i, y: 0 } }));

    it('are few at once when they are only for later', async () => {
      const loader = new GroundLoader();
      answerTo = () => 'never';
      for (const piece of photos(30)) void loader.file(piece);
      await settle();
      expect(asked).toHaveLength(8);
      for (const piece of photos(30, 100)) void loader.file(piece, true);
      await settle();
      expect(asked).toHaveLength(20);
    });

    it('stop when it refuses, and go on by themselves when it answers again', async () => {
      const loader = new GroundLoader();
      answerTo = () => 'no network';
      const files = photos(200).map(piece => loader.file(piece, true));
      await vi.advanceTimersByTimeAsync(900);
      expect(asked.length).toBeLessThanOrEqual(24); // without a rest it would be all 200, twice
      answerTo = () => 200;
      await vi.advanceTimersByTimeAsync(1000);
      expect((await Promise.all(files)).filter(file => file !== null).length).toBeGreaterThan(170);
    });

    it('do not keep anybody waiting when it stays silent', async () => {
      const loader = new GroundLoader();
      answerTo = () => 503;
      let isOver = false;
      void Promise.all(photos(200).map(piece => loader.file(piece, true))).then(() => { isOver = true; });
      await vi.advanceTimersByTimeAsync(5000);
      expect(isOver).toBe(true);
      expect(asked.length).toBeLessThan(40);
    });

    it('end when the film is left', async () => {
      const loader = new GroundLoader();
      answerTo = () => 'never';
      const files = photos(50).map(piece => loader.file(piece, true));
      await settle();
      loader.dispose();
      expect(await Promise.all(files)).toEqual(Array(50).fill(null));
      expect(asked).toHaveLength(20);
    });
  });
});

describe('the squares of the land', () => {
  /** High enough that the land has no heights, which need a real canvas. */
  const viewFrom = (longitude: number, altitude = 2500): GroundView => {
    const up = new THREE.Vector3(Math.cos(longitude), 0, -Math.sin(longitude));
    return { eye: up.clone().multiplyScalar(EARTH_RADIUS_KM + altitude), ahead: up.clone().negate(), halfAngle: 0.5, sharpness: 0.0016 };
  };
  const cover = { clouds: 'VIIRS/default/2026-12-26' };
  const newPainter = () => new GroundPainter({ initTexture: () => {} }, createGroundUniforms(new THREE.Vector3(1, 0, 0), new THREE.Vector3()), 'low');
  const shown = (painter: GroundPainter) => painter.group.children.filter(child => child.visible) as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[];
  const view = viewFrom(0.3);
  const tiles = chooseTiles(view);
  const sharpZoom = Math.max(...tiles.map(({ z }) => z));

  /** As the scene does: loads, then draws for a while. */
  async function look(painter: GroundPainter, at: GroundView, frames = 1): Promise<void> {
    for (let frame = 0; frame < frames; frame++) {
      painter.show(at);
      await vi.advanceTimersByTimeAsync(1000 / 60);
    }
  }

  it('are looked at from a height where they need no heights', () => {
    expect(tiles.length).toBeGreaterThan(8);
    expect(sharpZoom).toBeLessThan(7);
    expect(sharpZoom).toBeGreaterThan(4);
  });

  it('are all there and sharp when nothing gets lost', async () => {
    const painter = newPainter();
    await painter.prepare(view, cover);
    await look(painter, view);
    expect(painter.hasGap).toBe(false);
    expect(shown(painter)).toHaveLength(tiles.length);
    for (const { material } of shown(painter)) {
      expect(material.uniforms.uPhotoPart.value.x).toBe(1);
      expect(material.uniforms.uHasClouds.value).toBe(1);
    }
  });

  it('show a part of a wider photo where their own got lost, and their own as soon as it can be had', async () => {
    const painter = newPainter();
    answerTo = url => (zoomOfPhoto(url) === sharpZoom ? 'no network' : 200);
    await inTime(painter.prepare(view, cover));
    await look(painter, view);
    expect(painter.hasGap).toBe(false);
    expect(shown(painter)).toHaveLength(tiles.length);
    expect(shown(painter).some(({ material }) => material.uniforms.uPhotoPart.value.x === 1 / 8)).toBe(true);
    answerTo = () => 200;
    await look(painter, view, 600);
    expect(shown(painter)).toHaveLength(tiles.length);
    for (const { material } of shown(painter)) expect(material.uniforms.uPhotoPart.value.x).toBe(1);
  });

  it('get their clouds later if those were lost', async () => {
    const painter = newPainter();
    answerTo = url => (url.includes('gibs') ? 503 : 200);
    await inTime(painter.prepare(view, cover));
    await look(painter, view);
    for (const { material } of painter.group.children as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[]) expect(material.uniforms.uHasClouds.value).toBe(0);
    answerTo = () => 200;
    await look(painter, view, 600);
    expect(shown(painter)).toHaveLength(tiles.length);
    for (const { material } of shown(painter)) expect(material.uniforms.uHasClouds.value).toBe(1);
  });

  it('keep their own clouds while a scene with other ones is made ready', async () => {
    const painter = newPainter();
    await painter.prepare(view, cover);
    await look(painter, view);
    const cloudsShown = () => shown(painter).map(({ material }) => material.uniforms.uClouds.value);
    const before = cloudsShown();
    await painter.prepare(viewFrom(2.5), { clouds: 'VIIRS/default/2026-12-27' });
    await look(painter, view, 60);
    expect(cloudsShown()).toEqual(before);
  });

  it('get one picture out of the photos of two satellites where these change over', async () => {
    const drawn: string[] = [];
    vi.stubGlobal('document', { createElement: () => {
      const context = { drawImage: () => { drawn.push('picture'); }, createLinearGradient: () => ({ addColorStop: () => {} }), fillRect: () => {} };
      return { getContext: () => context };
    } });
    const painter = newPainter();
    const between = [-5, 5] as const; // below the camera: longitude 0.3 is 17° east
    await painter.prepare(view, { clouds: { west: 'WEST', east: 'EAST', between } });
    await look(painter, view);
    expect(askedFor('/WEST/')).toBeGreaterThan(0);
    expect(askedFor('/EAST/')).toBeGreaterThan(askedFor('/WEST/'));
    expect(drawn.length).toBeGreaterThan(0);
    expect(shown(painter).every(({ material }) => material.uniforms.uHasClouds.value === 1)).toBe(true);
  });

  it('are not a patchwork after a jump: the globe alone, until there is land everywhere', async () => {
    const painter = newPainter();
    await painter.prepare(view, cover);
    await look(painter, view);
    const there = viewFrom(2.6);
    const wide = simplePiecesOf(chooseTiles(there)[0], cover)[0].tile; // the only photo that comes
    answerTo = url => (url.includes(`/g/${wide.z}/${wide.y}/${wide.x}.jpg`) || zoomOfPhoto(url) === null ? 200 : 'never');
    void painter.prepare(there, cover);
    await settle();
    await look(painter, there, 5);
    expect(painter.hasGap).toBe(true);
    expect(shown(painter)).toHaveLength(0);
    await look(painter, there, 200); // but not for ever
    expect(shown(painter).length).toBeGreaterThan(0);
  });

  it('do not stop the film for one slow photo, but for many', async () => {
    const isReady = async (isSlow: (url: string) => boolean) => {
      const painter = newPainter();
      let hasResolved = false;
      answerTo = url => (isSlow(url) ? 'never' : 200);
      void painter.prepareNearly(view, cover).then(() => { hasResolved = true; });
      await vi.advanceTimersByTimeAsync(1000);
      return { painter, hasResolved };
    };
    const slowOne = tiles.find(({ z }) => z === sharpZoom)!;
    const one = await isReady(url => url.includes(`/g/${slowOne.z}/${slowOne.y}/${slowOne.x}.jpg`));
    expect(one.hasResolved).toBe(true);
    await look(one.painter, view);
    expect(one.painter.hasGap).toBe(false);
    expect(shown(one.painter)).toHaveLength(tiles.length);
    expect((await isReady(url => zoomOfPhoto(url) === sharpZoom)).hasResolved).toBe(false);
  });

  it('do not stop the film again and again when a service refuses: the wider photos do', async () => {
    const painter = newPainter();
    await painter.fetchSimple(view, cover);
    answerTo = url => (zoomOfPhoto(url) === null ? 200 : 503);
    let isReady = false;
    void painter.prepareNearly(view, cover).then(() => { isReady = true; });
    await vi.advanceTimersByTimeAsync(300);
    expect(isReady).toBe(true);
    await look(painter, view);
    expect(painter.hasGap).toBe(false);
  });

  it('are not thrown away while they are still being made', async () => {
    const painter = newPainter();
    const there = viewFrom(3.4);
    await painter.prepare(view, cover);
    answerTo = url => (zoomOfPhoto(url) === sharpZoom ? 'never' : 200); // the first try ends after 12 seconds
    let isReady = false;
    void painter.prepare(there, cover).then(() => { isReady = true; });
    await look(painter, view, 60 * 11);
    answerTo = () => 200;
    for (let frame = 0; frame < 300 && !isReady; frame++) await look(painter, view);
    expect(isReady).toBe(true);
    await look(painter, there);
    expect(painter.hasGap).toBe(false);
    expect(shown(painter)).toHaveLength(chooseTiles(there).length);
    for (const { material } of shown(painter)) expect(material.uniforms.uPhotoPart.value.x).toBe(1);
  });

  it('are made of their quarters for a moment on the way up, when the wider one is not there yet', async () => {
    const painter = newPainter();
    await painter.prepare(view, cover);
    await look(painter, view);
    const higher = viewFrom(0.3, 3000);
    const there = new Set(tiles.map(tileKey));
    const missing = chooseTiles(higher).filter(tile => !there.has(tileKey(tile)));
    expect(missing.length).toBeGreaterThan(0);
    await look(painter, higher);
    expect(painter.hasGap).toBe(true);
    expect(shown(painter).length).toBeGreaterThan(chooseTiles(higher).length - missing.length);
  });

  it.each(['no network', 'never'] as const)('take an even wider photo if the wide one does not come either: %s', async trouble => {
    const painter = newPainter();
    answerTo = url => ([sharpZoom, sharpZoom - 3].includes(zoomOfPhoto(url)!) ? trouble : 200);
    void painter.prepare(view, cover);
    await vi.advanceTimersByTimeAsync(1500);
    await look(painter, view);
    expect(painter.hasGap).toBe(false);
    expect(shown(painter)).toHaveLength(tiles.length);
  });

  it('are not asked for where nobody wanted them', async () => {
    const painter = newPainter();
    await look(painter, view, 90);
    expect(painter.hasGap).toBe(true);
    expect(asked).toHaveLength(0);
  });

  it('keep a shared photo when one of its squares is thrown away', async () => {
    const painter = newPainter();
    answerTo = url => (zoomOfPhoto(url) === sharpZoom ? 404 : 200);
    await painter.prepare(view, cover);
    await look(painter, view);
    const photos = new Set(shown(painter).filter(({ material }) => material.uniforms.uPhotoPart.value.x < 1).map(({ material }) => material.uniforms.uPhoto.value as THREE.Texture));
    expect(photos.size).toBeGreaterThan(0);
    const disposed = vi.fn();
    photos.forEach(photo => photo.addEventListener('dispose', disposed));
    await look(painter, view, 400);
    expect(disposed).not.toHaveBeenCalled();
    // Somewhere else, long enough for everything here to go
    const there = viewFrom(3.4);
    await painter.prepare(there, cover);
    await look(painter, there, 400);
    expect(disposed).toHaveBeenCalledTimes(photos.size);
  });

  it('ask first for the few files that leave no holes', () => {
    const everything = new Set(tiles.flatMap(tile => piecesOf(tile, cover)).map(pieceKey));
    const simple = new Set(tiles.flatMap(tile => simplePiecesOf(tile, cover)).map(pieceKey));
    for (const key of simple) expect(everything).toContain(key);
    expect(simple.size).toBeLessThan(everything.size / 2);
    expect(new Set(tiles.map(tileKey)).size).toBe(tiles.length);
  });
});
