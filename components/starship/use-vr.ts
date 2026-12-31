'use client';

/** Going into VR and out of it again: what the phone has to be asked for, and what it gets back. */

import { useCallback, useEffect, useRef, useState } from 'react';
import { trackVr } from '@/lib/analytics';
import { askForSensors, keepAwake } from '@/lib/point/sensors';
import { loadPosterFont } from '@/lib/share/formats';
import type { Fit } from '@/lib/vr/fit';
import { takeScreen } from '@/lib/vr/screen';
import { VrSession, type VrMode } from './vr-session';

export interface Vr {
  session: VrSession | null;
  /** The phone would not say how it is held, and a viewer cannot do without. */
  isRefused: boolean;
  /** Must be called from a tap. */
  start: (mode: VrMode, fit: Fit) => void;
  leave: () => void;
}

export function useVr({ onStart, onLeave }: { onStart: () => void; onLeave: () => void }): Vr {
  const [session, setSession] = useState<VrSession | null>(null);
  const [isRefused, setIsRefused] = useState(false);
  const giveBack = useRef<(() => void)[]>([]);
  const latest = useRef({ onStart, onLeave });
  latest.current = { onStart, onLeave };

  const tidy = useCallback(() => {
    giveBack.current.forEach(undo => undo());
    giveBack.current = [];
  }, []);
  useEffect(() => tidy, [tidy]);

  const leave = useCallback(() => {
    if (giveBack.current.length === 0) return;
    tidy();
    setSession(null);
    latest.current.onLeave();
  }, [tidy]);

  const start = useCallback(async (mode: VrMode, fit: Fit) => {
    tidy();
    setIsRefused(false);
    // Both have to be asked for while the tap still counts
    const answer = askForSensors();
    if (mode === 'viewer') giveBack.current.push(takeScreen(leave));
    const [isAllowed, font] = await Promise.all([answer, loadPosterFont()]);
    if (!isAllowed && mode === 'viewer') {
      tidy();
      setIsRefused(true);
      return;
    }
    const next = new VrSession(mode, fit, font, leave);
    giveBack.current.push(keepAwake(), () => next.close());
    trackVr('start', mode);
    setSession(next);
    latest.current.onStart();
  }, [leave, tidy]);

  return { session, isRefused, start: (mode, fit) => void start(mode, fit), leave };
}
