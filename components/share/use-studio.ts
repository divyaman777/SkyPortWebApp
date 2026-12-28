'use client';

/** Borrows the scene that is open already for pictures and films, at their size in place of the size of the screen. */

import { useCallback, useRef, useState } from 'react';
import { SHEETS, type ShareFormat } from '@/lib/share/formats';
import { getView } from '@/lib/view-store';

export interface StudioSize { width: number; height: number; pixelRatio: number }

const WEAK_DEVICE_RATIO = 2 / 3;

/** Asks the scene for another size, and answers once it has it. */
export function useStudio<Stage extends { width: number; height: number }>() {
  const [studio, setStudio] = useState<StudioSize | null>(null);
  const latest = useRef<Stage | null>(null);
  const waiting = useRef<{ size: StudioSize; resolve: (stage: Stage) => void } | null>(null);

  const onStage = useCallback((stage: Stage) => {
    latest.current = stage;
    const wish = waiting.current;
    if (!wish || wish.size.width !== stage.width || wish.size.height !== stage.height) return;
    waiting.current = null;
    wish.resolve(stage);
  }, []);

  const openStage = useCallback((format: ShareFormat): Promise<Stage> => {
    const { width, height } = SHEETS[format];
    const stage = latest.current;
    if (stage?.width === width && stage.height === height) return Promise.resolve(stage);
    const size = { width, height, pixelRatio: getView().quality === 'high' ? 1 : WEAK_DEVICE_RATIO };
    setStudio(size);
    return new Promise(resolve => { waiting.current = { size, resolve }; });
  }, []);

  const closeStage = useCallback(() => setStudio(null), []);
  return { studio, onStage, openStage, closeStage };
}
