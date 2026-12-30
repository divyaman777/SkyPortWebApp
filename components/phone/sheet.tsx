'use client';

/**
 * A sheet that comes up from the bottom edge, rests at three heights and follows
 * the finger between them. The view behind it stays in use, unless it is modal.
 */

import { useEffect, useId, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { detentHeights, resist, settle, type Detent, type DetentHeights } from '@/lib/phone/detents';
import { onRevealView } from '@/lib/phone/phone-store';
import { cover } from '@/lib/phone/room';
import { useIsLeaving } from './leaving';
import { TABS_ID } from './tab-bar';

const FREE_ABOVE = 60; // px: the logo and the search button
const FREE_ABOVE_SIDEWAYS = 10;
const FLOATS_FADE_PX = 70;
const VELOCITY_WINDOW_MS = 90;
const MOUSE_SLOP_PX = 4;
/** Things with a gesture of their own. */
const OWN_GESTURE = 'input, canvas, [data-own-gesture]';
const PRESSABLE = 'button, a, input, summary';

/** As in app/phone.css: held sideways, a sheet is a card at the left. */
const SIDEWAYS_QUERY = '(min-width: 480px) and (max-height: 500px)';

interface SheetProps {
  label: string;
  /** Always visible, and what the sheet can be dragged by. */
  head: ReactNode;
  children?: ReactNode;
  /** Buttons that lie on the view and ride on the sheet's upper edge. */
  floats?: ReactNode;
  /** 'three': shows its head, half or all. 'full': all or nothing. 'content': as high as what is in it. */
  rests?: 'three' | 'full' | 'content';
  startsAt?: Detent;
  /** Without it, the sheet cannot be pushed away. */
  onClose?: () => void;
  isModal?: boolean;
  /** Modal, but about the view, which stays bright and moves up into what is left of the screen. */
  isAboutView?: boolean;
  isAboveTabs?: boolean;
  /** What it is about: when that changes, reading starts at the top again. */
  subject?: string;
}

interface Drag {
  x: number;
  y: number;
  from: number;
  isInBody: boolean;
  /** Undecided until the finger has shown where it is going. */
  isSheets: boolean | null;
  trail: { y: number; at: number }[];
}

export function Sheet({
  label, head, children, floats, rests = 'three', startsAt = 'peek', onClose, isModal = false, isAboutView = false, isAboveTabs = false, subject,
}: SheetProps) {
  const id = useId();
  const isLeaving = useIsLeaving();
  const sheet = useRef<HTMLElement>(null);
  const headBox = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const floatBox = useRef<HTMLDivElement>(null);
  const [detent, setDetent] = useState<Detent>(startsAt);
  const [heights, setHeights] = useState<DetentHeights | null>(null);
  const visible = useRef(0);

  // ── How high it can be ──
  useLayoutEffect(() => {
    const measure = () => {
      const isSideways = window.matchMedia(SIDEWAYS_QUERY).matches;
      const free = isSideways ? FREE_ABOVE_SIDEWAYS : FREE_ABOVE;
      if (rests === 'content') {
        const all = Math.min(window.innerHeight - free, headBox.current!.offsetHeight + body.current!.scrollHeight);
        setHeights({ peek: all, half: all, full: all });
        return;
      }
      const under = isAboveTabs ? document.getElementById(TABS_ID)?.offsetHeight ?? 0 : parseFloat(getComputedStyle(body.current!).paddingBottom) - 28;
      const all = detentHeights(window.innerHeight, headBox.current!.offsetHeight + under, free);
      setHeights(rests === 'full' ? { peek: all.full, half: all.full, full: all.full } : all);
    };
    measure();
    const sizes = new ResizeObserver(measure);
    sizes.observe(headBox.current!);
    if (rests === 'content') sizes.observe(body.current!.firstElementChild ?? body.current!);
    window.addEventListener('resize', measure);
    return () => {
      sizes.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [rests, isAboveTabs]);

  // ── Where it is ──
  const place = (px: number, limits: DetentHeights) => {
    visible.current = px;
    sheet.current!.style.transform = `translateY(${(limits.full - px).toFixed(1)}px)`;
    if (floatBox.current) {
      const shown = Math.min(1, Math.max(0, (limits.half + FLOATS_FADE_PX - px) / FLOATS_FADE_PX));
      floatBox.current.style.opacity = String(shown);
      floatBox.current.style.visibility = shown === 0 ? 'hidden' : '';
    }
    if (isModal && !isAboutView) return;
    const isSideways = window.matchMedia(SIDEWAYS_QUERY).matches;
    // Higher than halfway it covers the view, which then stays as it is
    cover(id, isSideways ? { left: sheet.current!.offsetLeft + sheet.current!.offsetWidth } : { bottom: Math.min(px, limits.half) });
  };

  useEffect(() => {
    if (!heights) return;
    if (isLeaving) {
      sheet.current!.style.transform = `translateY(${heights.full}px)`;
      cover(id, null);
      return;
    }
    place(heights[detent], heights);
  }, [heights, detent, isLeaving, id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => cover(id, null), [id]);
  const lastSubject = useRef(subject);
  useEffect(() => {
    if (lastSubject.current === subject) return;
    lastSubject.current = subject;
    body.current!.scrollTop = 0;
    setDetent(startsAt);
  }, [subject, startsAt]);
  useEffect(() => {
    if (!isModal) return onRevealView(() => setDetent(current => (current === 'full' ? 'half' : current)));
  }, [isModal]);
  useEffect(() => { if (detent !== 'full') body.current!.scrollTop = 0; }, [detent]);

  // ── The finger ──
  const scrolls = rests !== 'three' || detent === 'full';
  const latest = useRef({ heights, scrolls, onClose });
  latest.current = { heights, scrolls, onClose };
  useEffect(() => {
    const element = sheet.current!;
    let drag: Drag | null = null;

    const begin = (x: number, y: number, target: EventTarget | null) => {
      const isTaken = target instanceof Element && target.closest(OWN_GESTURE);
      if (isTaken || !latest.current.heights) return;
      drag = { x, y, from: visible.current, isInBody: body.current!.contains(target as Node), isSheets: null, trail: [{ y, at: performance.now() }] };
    };
    /** @returns whether the sheet follows, so that nothing else may */
    const move = (x: number, y: number): boolean => {
      const { heights: limits, scrolls: canScroll } = latest.current;
      if (!drag || !limits) return false;
      if (drag.isSheets === null) {
        const isAcross = Math.abs(x - drag.x) > Math.abs(y - drag.y);
        const isReading = drag.isInBody && canScroll && (body.current!.scrollTop > 0 || y < drag.y);
        drag.isSheets = !isAcross && !isReading;
        if (drag.isSheets) element.dataset.moving = 'true';
      }
      if (!drag.isSheets) return false;
      const now = performance.now();
      drag.trail = [...drag.trail.filter(({ at }) => now - at < VELOCITY_WINDOW_MS), { y, at: now }];
      place(Math.max(0, resist(drag.from + drag.y - y, limits, latest.current.onClose ? 0 : limits.peek)), limits);
      return true;
    };
    const end = () => {
      const { heights: limits, onClose: close } = latest.current;
      const finished = drag;
      drag = null;
      element.dataset.moving = 'false';
      if (!finished?.isSheets || !limits) return;
      const [first, last] = [finished.trail[0], finished.trail[finished.trail.length - 1]];
      const seconds = (last.at - first.at) / 1000;
      const isStill = performance.now() - last.at > VELOCITY_WINDOW_MS;
      const velocity = seconds > 0 && !isStill ? (first.y - last.y) / seconds : 0;
      const rest = settle(visible.current, velocity, limits, close !== undefined);
      if (rest === 'closed') {
        close!();
        return;
      }
      setDetent(rest);
      place(limits[rest], limits); // it may be where it was, and then nothing renders
    };

    const onTouchStart = (e: TouchEvent) => { if (e.touches.length === 1) begin(e.touches[0].clientX, e.touches[0].clientY, e.target); };
    const onTouchMove = (e: TouchEvent) => { if (move(e.touches[0].clientX, e.touches[0].clientY) && e.cancelable) e.preventDefault(); };
    const onMouseDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || !headBox.current!.contains(e.target as Node)) return;
      const [x, y] = [e.clientX, e.clientY];
      begin(x, y, e.target);
      const onMouseMove = (moved: PointerEvent) => { if (Math.hypot(moved.clientX - x, moved.clientY - y) > MOUSE_SLOP_PX) move(moved.clientX, moved.clientY); };
      const onMouseUp = () => {
        window.removeEventListener('pointermove', onMouseMove);
        end();
      };
      window.addEventListener('pointermove', onMouseMove);
      window.addEventListener('pointerup', onMouseUp, { once: true });
    };
    element.addEventListener('touchstart', onTouchStart, { passive: true });
    element.addEventListener('touchmove', onTouchMove, { passive: false });
    element.addEventListener('touchend', end);
    element.addEventListener('touchcancel', end);
    element.addEventListener('pointerdown', onMouseDown);
    return () => {
      element.removeEventListener('touchstart', onTouchStart);
      element.removeEventListener('touchmove', onTouchMove);
      element.removeEventListener('touchend', end);
      element.removeEventListener('touchcancel', end);
      element.removeEventListener('pointerdown', onMouseDown);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Without a finger ──
  const step = () => setDetent(current => (current === 'peek' ? 'half' : current === 'half' ? 'full' : 'peek'));
  const onHeadClick = (e: MouseEvent) => {
    if (rests === 'three' && detent === 'peek' && !(e.target as Element).closest(PRESSABLE)) setDetent('half');
  };
  /** Whatever the keyboard gets to has to be in sight. */
  const onBodyFocus = (target: Element) => {
    if (target.matches('input:not([type=range])') || target.getBoundingClientRect().bottom > window.innerHeight) setDetent('full');
  };
  useEffect(() => {
    if (!isModal || isLeaving) return;
    const before = document.activeElement;
    if (!sheet.current!.contains(before)) sheet.current!.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') latest.current.onClose?.(); };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true });
    };
  }, [isModal, isLeaving]);

  return (
    <>
      {isModal && <div className="phone-backdrop" data-clear={isAboutView} style={{ opacity: isLeaving ? 0 : 1 }} onClick={onClose} />}
      <section
        ref={sheet}
        role={isModal ? 'dialog' : undefined}
        aria-modal={isModal || undefined}
        aria-label={label}
        tabIndex={-1}
        className="phone-sheet phone-ui outline-none"
        style={{ height: heights?.full }}
        data-moving="false"
        data-modal={isModal}
        data-above-tabs={isAboveTabs}
      >
        {floats && <div ref={floatBox} className="phone-floats absolute bottom-full left-0 right-0">{floats}</div>}
        <div ref={headBox} className="phone-sheet-head" onClick={onHeadClick}>
          {rests === 'three' ? (
            <button className="phone-grabber" onClick={step} aria-expanded={detent !== 'peek'} aria-label={detent === 'full' ? 'Show less' : 'Show more'}><span /></button>
          ) : <div className="phone-grabber"><span /></div>}
          {head}
        </div>
        <div
          ref={body}
          className="phone-sheet-body"
          data-scrolls={scrolls}
          onFocus={e => onBodyFocus(e.target)}
          onWheel={e => { if (rests === 'three' && detent !== 'full' && e.deltaY > 0) setDetent('full'); }}
        >
          {children}
        </div>
      </section>
    </>
  );
}
