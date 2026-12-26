'use client';

import type { ReactNode } from 'react';

export const TOOLBAR_BUTTON = 'flex items-center gap-1.5 glass-panel rounded px-2.5 py-2 text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap';

interface ToolbarMenuProps {
  label: string;
  icon: ReactNode;
  isOpen: boolean;
  onToggle: () => void;
  /** Tailwind width of the opened list. */
  width?: string;
  children: ReactNode;
}

/** A button that opens a list below the toolbar. On phones the list spans the screen. */
export function ToolbarMenu({ label, icon, isOpen, onToggle, width = 'sm:w-80', children }: ToolbarMenuProps) {
  return (
    <div className="sm:relative">
      <button onClick={onToggle} aria-expanded={isOpen} className={`${TOOLBAR_BUTTON} ${isOpen ? '!text-foreground' : ''}`}>
        {icon} {label}
      </button>
      {isOpen && (
        <div className={`absolute top-full left-0 right-0 sm:right-auto ${width} mt-2 max-h-[min(60dvh,30rem)] glass-panel rounded flex flex-col !bg-[#0a0a0f]/95 z-40`}>
          {children}
        </div>
      )}
    </div>
  );
}
