import { useLayoutEffect, useRef, type RefObject } from 'react';
import { cover } from '@/lib/phone/room';

/** Tells the 3D view how much of it lies under this element at the top or bottom of the screen. */
export function useCover(name: string, side: 'top' | 'bottom', isOn = true): RefObject<HTMLElement | null> {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (!isOn) return;
    // Not its box on the screen: it may still be sliding in
    const measure = () => {
      const { offsetTop, offsetHeight } = ref.current!;
      cover(name, side === 'top' ? { top: offsetTop + offsetHeight } : { bottom: window.innerHeight - offsetTop });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => {
      cover(name, null);
      window.removeEventListener('resize', measure);
    };
  }, [name, side, isOn]);
  return ref;
}
