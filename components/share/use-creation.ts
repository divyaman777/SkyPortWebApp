'use client';

/** Makes the picture or the video that is asked for, and keeps what has been made. */

import { useEffect, useRef, useState } from 'react';
import { SHEETS, type ShareFormat } from '@/lib/share/formats';
import { findEncoding, makeMovie, type MovieScript } from '@/lib/share/movie';
import { getView } from '@/lib/view-store';

export type Medium = 'picture' | 'video';

export type Paint = (format: ShareFormat) => Promise<HTMLCanvasElement>;
export type Film = (format: ShareFormat) => Promise<MovieScript>;

export interface Creation {
  file: File;
  /** Of the file, for as long as the studio is open. */
  url: string;
}

export type CreationState =
  | { status: 'working'; progress: number }
  | { status: 'ready'; creation: Creation }
  | { status: 'failed' }
  | { status: 'unsupported' };

const JPEG_QUALITY = 0.94;
/** A weaker phone makes a smaller video, which networks show just as well on a phone. */
const SMALL = 2 / 3;

const toBlob = (canvas: HTMLCanvasElement): Promise<Blob> =>
  new Promise((resolve, reject) => canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('The picture could not be packed'))), 'image/jpeg', JPEG_QUALITY));

/** Keeps a phone from going to sleep in the middle of a video. */
async function stayAwake(): Promise<() => void> {
  try {
    const lock = await navigator.wakeLock.request('screen');
    return () => { void lock.release(); };
  } catch {
    return () => {}; // not every browser can, and it may still work
  }
}

interface CreationOrder {
  paint: Paint;
  film: Film | null;
  medium: Medium;
  format: ShareFormat;
  fileName: string;
  /** Shows how a video comes along. */
  onPicture: (canvas: HTMLCanvasElement) => void;
}

export function useCreation({ paint, film, medium, format, fileName, onPicture }: CreationOrder): CreationState & { retry: () => void } {
  const [state, setState] = useState<CreationState>({ status: 'working', progress: 0 });
  const [attempt, setAttempt] = useState(0);
  const made = useRef(new Map<string, Creation>());
  const show = useRef(onPicture);
  show.current = onPicture;

  // Whatever was made before is out of date when the picture changes, for example to another city
  useEffect(() => {
    const creations = made.current;
    return () => {
      creations.forEach(({ url }) => URL.revokeObjectURL(url));
      creations.clear();
    };
  }, [paint, film]);

  useEffect(() => {
    const key = `${medium}-${format}`;
    const existing = made.current.get(key);
    if (existing) {
      setState({ status: 'ready', creation: existing });
      return;
    }
    const cancel = new AbortController();
    setState({ status: 'working', progress: 0 });

    const make = async (): Promise<Blob | null> => {
      if (medium === 'picture') return toBlob(await paint(format));
      const { width, height } = SHEETS[format];
      const scale = getView().quality === 'high' ? 1 : SMALL;
      const size = { width: Math.round(width * scale), height: Math.round(height * scale) };
      const encoding = film && await findEncoding(size);
      if (!film || !encoding) return null;
      const release = await stayAwake();
      try {
        const script = await film(format);
        try {
          cancel.signal.throwIfAborted();
          return await makeMovie({
            ...size, script, encoding, sheetWidth: width, signal: cancel.signal,
            onProgress: (progress, picture) => {
              show.current(picture);
              setState({ status: 'working', progress });
            },
          });
        } finally {
          script.close?.();
        }
      } finally {
        release();
      }
    };

    make().then(blob => {
      if (cancel.signal.aborted) return;
      if (!blob) return setState({ status: 'unsupported' });
      const file = new File([blob], `${fileName}-${format}.${medium === 'picture' ? 'jpg' : 'mp4'}`, { type: blob.type });
      const creation = { file, url: URL.createObjectURL(file) };
      made.current.set(key, creation);
      setState({ status: 'ready', creation });
    }).catch(err => {
      if (cancel.signal.aborted) return;
      console.error('[SKYPORT] Making the', medium, 'failed:', err);
      setState({ status: 'failed' });
    });
    return () => cancel.abort();
  }, [paint, film, medium, format, fileName, attempt]);

  return { ...state, retry: () => setAttempt(count => count + 1) };
}
