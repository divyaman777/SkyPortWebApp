/** Fingers and mouse on the sky: one turns it, two bring it closer, a tap asks what something is. */

import { useMemo, type PointerEvent, type WheelEvent } from 'react';
import type { Finder } from './finder';

const TAP_PIXELS = 8;
const TAP_MS = 400;
const WHEEL_SPEED = 0.0016;

export function useSkyTouch(finder: { current: Finder | null }) {
  return useMemo(() => {
    const fingers = new Map<number, { x: number; y: number }>();
    let start = { x: 0, y: 0, at: 0 };
    let isTap = false;
    const spread = () => {
      const [a, b] = [...fingers.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    const onEnd = (e: PointerEvent) => {
      const wasTap = isTap && fingers.size === 1 && e.type === 'pointerup' && e.timeStamp - start.at < TAP_MS;
      fingers.delete(e.pointerId);
      if (wasTap) finder.current?.tap(e.clientX, e.clientY);
    };
    return {
      onPointerDown: (e: PointerEvent<HTMLElement>) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        isTap = fingers.size === 1;
        start = { x: e.clientX, y: e.clientY, at: e.timeStamp };
      },
      onPointerMove: (e: PointerEvent) => {
        const finger = fingers.get(e.pointerId);
        if (!finger) return;
        const before = fingers.size === 2 ? spread() : 0;
        const [dx, dy] = [e.clientX - finger.x, e.clientY - finger.y];
        Object.assign(finger, { x: e.clientX, y: e.clientY });
        if (fingers.size === 2) {
          finder.current?.zoomBy(spread() / Math.max(1, before));
          return;
        }
        // A finger that only presses trembles a little
        if (isTap && Math.hypot(e.clientX - start.x, e.clientY - start.y) < TAP_PIXELS) return;
        isTap = false;
        finder.current?.drag(dx, dy);
      },
      onPointerUp: onEnd,
      onPointerCancel: onEnd,
      onWheel: (e: WheelEvent) => finder.current?.zoomBy(Math.exp(-e.deltaY * WHEEL_SPEED)),
    };
  }, [finder]);
}
