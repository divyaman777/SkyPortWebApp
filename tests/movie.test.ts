import { readFileSync } from 'node:fs';
import { ALL_FORMATS, BufferSource, BufferTarget, EncodedPacketSink, Input, Mp4OutputFormat, Output } from 'mediabunny';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SHORT_FILM_SECONDS } from '@/lib/ride/film';
import { copyMusic, findEncoding } from '@/lib/share/movie';

const fileOf = (name: string): ArrayBuffer => new Uint8Array(readFileSync(new URL(`../public/audio/${name}.m4a`, import.meta.url))).buffer;

async function packetsOf(file: ArrayBuffer) {
  const track = (await new Input({ source: new BufferSource(file), formats: ALL_FORMATS }).getPrimaryAudioTrack())!;
  const packets = [];
  for await (const packet of new EncodedPacketSink(track).packets()) packets.push(packet);
  return { track, packets };
}

describe('the music of a video', () => {
  it.each([['ride-short', SHORT_FILM_SECONDS], ['tonight', 12]])('%s goes in unchanged, from the first moment to the last', async (name, seconds) => {
    const target = new BufferTarget();
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
    const add = await copyMusic(output, fileOf(name));
    await output.start();
    await add();
    await output.finalize();

    const [original, copy] = [await packetsOf(fileOf(name)), await packetsOf(target.buffer!)];
    const kept = original.packets.filter(({ timestamp }) => timestamp >= 0);
    expect(original.packets.length - kept.length).toBeLessThan(4);
    expect(copy.packets.map(({ data }) => data.length)).toEqual(kept.map(({ data }) => data.length));
    copy.packets.forEach(({ data, timestamp }, k) => {
      expect(Buffer.compare(data, kept[k].data)).toBe(0);
      expect(timestamp).toBeCloseTo(kept[k].timestamp, 3);
    });
    expect(copy.packets[0].timestamp).toBeLessThan(0.03);
    expect(await copy.track.computeDuration()).toBeCloseTo(seconds, 0);
    expect([copy.track.sampleRate, copy.track.numberOfChannels]).toEqual([48_000, 2]);
  });
});

describe('the kind of video', () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  /** A device that can only make these profiles of H.264. */
  const pretend = (...profiles: string[]) => vi.stubGlobal('VideoEncoder', {
    isConfigSupported: async (config: { codec: string }) => ({ supported: profiles.some(profile => config.codec.startsWith(`avc1.${profile}`)), config }),
  });

  // Another size for each, because the library remembers its answers
  it.each([
    ['High', ['64', '4d', '42'], { width: 1080, height: 1920 }, undefined],
    ['Main', ['4d', '42'], { width: 1080, height: 1350 }, 'avc1.4d0028'],
    ['Baseline', ['42'], { width: 720, height: 1280 }, 'avc1.42e028'],
  ])('is the best one that the device can make: %s', async (_name, profiles, size, expected) => {
    pretend(...profiles);
    const encoding = await findEncoding(size);
    expect(encoding).not.toBeNull();
    expect(encoding!.fullCodecString).toBe(expected);
  });

  it('is none where it can make nothing that networks take', async () => {
    pretend('nothing');
    expect(await findEncoding({ width: 640, height: 800 })).toBeNull();
  });

  it('is none where the browser has no way to make one', async () => {
    vi.stubGlobal('VideoEncoder', undefined);
    expect(await findEncoding({ width: 1080, height: 1920 })).toBeNull();
  });
});
