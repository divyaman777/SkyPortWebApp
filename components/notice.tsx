'use client';

/** A short message over the globe that goes away by itself. */

import { useEffect } from 'react';
import { X } from 'lucide-react';

const VISIBLE_MS = 9000;

export function Notice({ text, onDismiss }: { text: string; onDismiss: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onDismiss, VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [text, onDismiss]);

  return (
    <div
      role="status"
      className="absolute top-28 left-1/2 -translate-x-1/2 z-40 flex items-start gap-3 w-max max-w-[min(24rem,calc(100%-1.5rem))] glass-panel !bg-[rgba(10,10,15,0.96)] !border-[rgba(255,179,0,0.5)] rounded px-3 py-2 font-mono text-xs text-foreground animate-in"
    >
      <span>{text}</span>
      <button onClick={onDismiss} aria-label="Dismiss" className="text-muted-foreground hover:text-foreground mt-0.5">
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
