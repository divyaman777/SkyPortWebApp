import { useEffect, useState } from 'react';

/** Stays true for a while after `isShown` turns false, so that something can fade out before it is removed. */
export function useLingering(isShown: boolean, ms: number): boolean {
  const [isGone, setIsGone] = useState(!isShown);
  useEffect(() => {
    if (isShown) {
      setIsGone(false);
      return;
    }
    const timer = setTimeout(() => setIsGone(true), ms);
    return () => clearTimeout(timer);
  }, [isShown, ms]);
  return isShown || !isGone;
}
