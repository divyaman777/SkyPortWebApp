'use client';

/** The name of the site and the search, on top of the view. */

import { flushSync } from 'react-dom';
import { Search, X } from 'lucide-react';
import { openOverlay } from '@/lib/phone/phone-store';
import { SEARCH_FIELD_ID } from './search-screen';
import { useCover } from './use-cover';

function openSearch(): void {
  flushSync(() => openOverlay('search'));
  document.getElementById(SEARCH_FIELD_ID)?.focus(); // still within the tap, or iPhones do not show the keyboard
}

interface TopBarProps {
  onLogoClick: () => void;
  /** What the globe is reduced to at the moment. */
  query: string;
  onQueryClear: () => void;
}

export function TopBar({ onLogoClick, query, onQueryClear }: TopBarProps) {
  const ref = useCover('top', 'top');
  return (
    <header ref={ref} className="phone-bar-top phone-ui">
      <button onClick={onLogoClick} aria-label="Skyport, the whole Earth" className="h-11 pr-3 text-[19px] font-extrabold tracking-[0.04em] font-[family-name:var(--font-digits)] [text-shadow:0_1px_8px_rgba(0,0,0,0.7)]">
        <span className="text-[#00FF41]">SKY</span><span className="text-[#00D4FF]">PORT</span>
      </button>
      {query.trim() === '' ? (
        <button onClick={openSearch} aria-label="Search" className="phone-float"><Search className="w-5 h-5" /></button>
      ) : (
        <div className="phone-float pl-4 min-w-0">
          <button onClick={openSearch} className="flex items-center gap-2 min-w-0 h-full"><Search className="w-4 h-4 flex-shrink-0 text-[#00FF41]" /><span className="truncate">{query}</span></button>
          <button onClick={onQueryClear} aria-label="Show all satellites again" className="grid place-items-center w-11 h-11 flex-shrink-0"><X className="w-[18px] h-[18px]" /></button>
        </div>
      )}
    </header>
  );
}
