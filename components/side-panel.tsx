'use client';

/**
 * Frame shared by the satellite, Starlink and Artemis panels: a right-hand
 * column on desktop. On phones, a bottom sheet that leaves the 3D view visible
 * and can be pulled up to full height.
 */

import { useState, type ReactNode } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

interface SidePanelProps {
  label: string;
  borderColor?: string;
  children: ReactNode;
}

export function SidePanel({ label, borderColor, children }: SidePanelProps) {
  const [isTall, setIsTall] = useState(false);
  return (
    <aside
      aria-label={label}
      style={{ borderColor }}
      className={`fixed right-0 bottom-10 w-full md:w-[380px] md:top-14 md:h-auto ${isTall ? 'top-14' : 'h-[45dvh]'} glass-panel z-50 scan-reveal overflow-hidden flex flex-col bg-[#0a0a0f]`}
    >
      <button
        onClick={() => setIsTall(tall => !tall)}
        aria-label={isTall ? 'Shrink panel' : 'Expand panel'}
        aria-expanded={isTall}
        className="md:hidden flex justify-center py-1 flex-shrink-0 text-muted-foreground"
      >
        {isTall ? <ChevronDown className="w-5 h-5" /> : <ChevronUp className="w-5 h-5" />}
      </button>
      {children}
    </aside>
  );
}
