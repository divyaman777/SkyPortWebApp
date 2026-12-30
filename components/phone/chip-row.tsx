'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/** A row of choices that runs on beyond the edge. The chosen one is always brought into sight. */
export function ChipRow({ label, chosen, className = 'pb-4', children }: { label?: string; chosen?: string | null; className?: string; children: ReactNode }) {
  const row = useRef<HTMLDivElement>(null);
  const isFirst = useRef(true);
  useEffect(() => {
    const chip = row.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (row.current && chip) {
      const left = chip.offsetLeft - (row.current.clientWidth - chip.offsetWidth) / 2;
      row.current.scrollTo({ left, behavior: isFirst.current ? 'auto' : 'smooth' });
    }
    isFirst.current = false;
  }, [chosen]);
  return <div ref={row} role={label ? 'group' : undefined} aria-label={label} className={`phone-chips relative ${className}`}>{children}</div>;
}
