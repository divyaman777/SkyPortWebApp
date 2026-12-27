/**
 * movie.ts
 *
 * Makes an MP4 on the visitor's own device: frame after frame is drawn and
 * packed, at whatever speed the device manages. Nothing is uploaded. The video
 * library is only downloaded when somebody makes one.
 */

import type { Output } from 'mediabunny';

export interface MovieSize { width: number; height: number }

/** What a video shows and plays. */
export interface MovieScript {
  seconds: number;
  /** Draws one moment, in seconds from the start, at the size of its sheet (lib/share/formats.ts). */
  drawFrame: (ink: CanvasRenderingContext2D, seconds: number) => Promise<void> | void;
  /** An AAC file, as long as the film. */
  sound: ArrayBuffer | null;
  /** Tidies up, whether the film was finished or not. */
  close?: () => void;
}

export interface MovieOrder extends MovieSize {
  script: MovieScript;
  encoding: MovieEncoding;
  /** Of the sheet that the script draws on. */
  sheetWidth: number;
  onProgress: (share: number, picture: HTMLCanvasElement) => void;
  signal: AbortSignal;
}

const CODEC = 'avc'; // H.264: the one that every social network takes
const BITS_PER_PIXEL = 0.08;
const KEY_FRAME_SECONDS = 2;
const FRAMES_PER_SECOND = 30;
const BREATHE_EVERY_MS = 60;

const bitrateFor = ({ width, height }: MovieSize): number => Math.round(width * height * FRAMES_PER_SECOND * BITS_PER_PIXEL);

/** Lets the page draw its progress and answer to a tap. */
const breathe = () => new Promise<void>(resolve => setTimeout(resolve));

/** How this device packs H.264. */
export interface MovieEncoding {
  /** The library's own choice if left out. */
  fullCodecString?: string;
}

/** The library asks for the High profile, which many Android phones cannot make. Main and Baseline look nearly as good. */
const ENCODINGS: MovieEncoding[] = [{}, { fullCodecString: 'avc1.4d0028' }, { fullCodecString: 'avc1.42e028' }];

/** Null if this browser cannot make videos. */
export async function findEncoding(size: MovieSize): Promise<MovieEncoding | null> {
  if (typeof VideoEncoder === 'undefined') return null;
  try {
    const { canEncodeVideo } = await import('mediabunny');
    for (const encoding of ENCODINGS) {
      if (await canEncodeVideo(CODEC, { ...size, ...encoding, bitrate: bitrateFor(size) })) return encoding;
    }
  } catch (err) {
    console.warn('[SKYPORT] Videos cannot be made:', err);
  }
  return null;
}

/**
 * Puts the music into the video as it is. Many phones cannot pack sound
 * themselves, and it would only get worse from being packed a second time.
 */
export async function copyMusic(output: Output, file: ArrayBuffer): Promise<() => Promise<void>> {
  const { BufferSource, EncodedAudioPacketSource, EncodedPacketSink, Input, MP4 } = await import('mediabunny');
  const track = await new Input({ source: new BufferSource(file), formats: [MP4] }).getPrimaryAudioTrack();
  const decoderConfig = await track?.getDecoderConfig();
  if (!track || !decoderConfig) throw new Error('The music file has no sound track');
  const source = new EncodedAudioPacketSource('aac');
  output.addAudioTrack(source);
  return async () => {
    for await (const packet of new EncodedPacketSink(track).packets()) {
      // The encoder's run-up, before the music begins, is silence
      if (packet.timestamp >= 0) await source.add(packet, { decoderConfig });
    }
    source.close();
  };
}

/** Rejects with an AbortError when it is cancelled. */
export async function makeMovie({ width, height, encoding, script: { seconds, drawFrame, sound }, sheetWidth, onProgress, signal }: MovieOrder): Promise<Blob> {
  const { BufferTarget, CanvasSource, Mp4OutputFormat, Output } = await import('mediabunny');
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width, height });
  const ink = canvas.getContext('2d', { alpha: false })!;
  ink.scale(width / sheetWidth, width / sheetWidth);

  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
  const pictures = new CanvasSource(canvas, { ...encoding, codec: CODEC, bitrate: bitrateFor({ width, height }), keyFrameInterval: KEY_FRAME_SECONDS });
  output.addVideoTrack(pictures, { frameRate: FRAMES_PER_SECOND });
  const addMusic = sound && await copyMusic(output, sound);

  await output.start();
  try {
    await addMusic?.();
    const frames = Math.round(seconds * FRAMES_PER_SECOND);
    let breathed = performance.now();
    for (let frame = 0; frame < frames; frame++) {
      signal.throwIfAborted();
      await drawFrame(ink, frame / FRAMES_PER_SECOND);
      await pictures.add(frame / FRAMES_PER_SECOND, 1 / FRAMES_PER_SECOND);
      if (performance.now() - breathed < BREATHE_EVERY_MS) continue;
      onProgress((frame + 1) / frames, canvas);
      await breathe();
      breathed = performance.now();
    }
    pictures.close();
    await output.finalize();
  } catch (err) {
    if (output.state !== 'finalized') await output.cancel();
    throw err;
  }
  return new Blob([target.buffer!], { type: 'video/mp4' });
}
