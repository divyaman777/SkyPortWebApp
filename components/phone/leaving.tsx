'use client';

/** Lets something slide or fade away: what was there stays for a moment after its owner has let it go. */

import { createContext, useContext, useRef, type ReactNode } from 'react';
import { useLingering } from '@/hooks/use-lingering';

const LEAVING_MS = 320; // a little longer than the slowest transition in app/phone.css

const IsLeaving = createContext(false);
export const useIsLeaving = (): boolean => useContext(IsLeaving);

export function Leaving({ children }: { children: ReactNode }) {
  const isThere = Boolean(children);
  const isMounted = useLingering(isThere, LEAVING_MS);
  const last = useRef<ReactNode>(null);
  if (isThere) last.current = children;
  if (!isMounted) return null;
  return (
    <IsLeaving value={!isThere}>
      <div className="contents" inert={!isThere}>{last.current}</div>
    </IsLeaving>
  );
}
