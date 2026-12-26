/** Drag, wheel, pinch and arrow keys for the views in which a camera circles something. */

import { MathUtils } from 'three';

export interface OrbitActions {
  /** Pixels dragged. */
  turn(dx: number, dy: number): void;
  /** Below 1 comes closer. */
  zoom(factor: number): void;
  /** Two fingers, the right mouse button or Shift; without it they turn too. */
  shift?(dx: number, dy: number): void;
}

const WHEEL_LIMIT = 240;
const KEY_STEP = 30;

/** Starts listening; returns the function that stops it. */
export function listenForOrbitGestures(canvas: HTMLElement, { turn, zoom, shift = (dx, dy) => turn(dx / 2, dy / 2) }: OrbitActions): () => void {
  const pointers = new Map<number, { x: number; y: number }>();
  const spread = () => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const listening = new AbortController();
  const { signal } = listening;

  const onDown = (e: PointerEvent) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const onMove = (e: PointerEvent) => {
    const last = pointers.get(e.pointerId);
    if (!last) return;
    const before = pointers.size === 2 ? spread() : 0;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const [dx, dy] = [e.clientX - last.x, e.clientY - last.y];
    if (pointers.size === 1) {
      if (e.buttons === 2 || e.shiftKey) shift(dx, dy);
      else turn(dx, dy);
    } else if (pointers.size === 2) {
      zoom((before / Math.max(1, spread())) ** 1.5);
      shift(dx, dy);
    }
  };
  const onUp = (e: PointerEvent) => { pointers.delete(e.pointerId); };
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const pixels = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? e.deltaY * 16 : e.deltaY;
    zoom(Math.exp(MathUtils.clamp(pixels, -WHEEL_LIMIT, WHEEL_LIMIT) * 0.0022));
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.target !== document.body) return;
    const actions: Record<string, () => void> = {
      ArrowLeft: () => turn(-KEY_STEP, 0), ArrowRight: () => turn(KEY_STEP, 0), ArrowUp: () => turn(0, KEY_STEP), ArrowDown: () => turn(0, -KEY_STEP),
      '+': () => zoom(0.7), '=': () => zoom(0.7), '-': () => zoom(1.4),
    };
    actions[e.key]?.();
  };

  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', onDown, { signal });
  canvas.addEventListener('pointermove', onMove, { signal });
  canvas.addEventListener('pointerup', onUp, { signal });
  canvas.addEventListener('pointercancel', onUp, { signal });
  canvas.addEventListener('contextmenu', e => e.preventDefault(), { signal });
  canvas.addEventListener('wheel', onWheel, { passive: false, signal });
  window.addEventListener('keydown', onKey, { signal });
  return () => listening.abort();
}
