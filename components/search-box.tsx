'use client';

import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Search, X } from 'lucide-react';
import { toSatellite, useCatalog, type CatalogEntry } from '@/lib/catalog';
import { categoryColors, categoryLabels, matchesAlias, type Satellite, type SatelliteCategory } from '@/lib/satellite-data';

const MAX_RESULTS = 8;
export const MIN_QUERY = 2;

/** Somewhere to go that is not a satellite: a planet, a comet, a telescope. */
export interface SearchPlace {
  id: string;
  name: string;
  /** "Planet", "Observatory" */
  kind: string;
  color: string;
  /** More words that should find it. */
  keywords?: string;
  open: () => void;
}

export interface Result {
  key: string;
  name: string;
  label: string;
  color: string;
  noradId: number;
  open: () => void;
}

/** Best matches first: the very name, names that start with the query, then places with a word that does, then any other match. */
export function findResults(
  query: string, tracked: Satellite[], places: SearchPlace[], entries: CatalogEntry[], onSelect: (satellite: Satellite) => void, most = MAX_RESULTS,
): { results: Result[]; total: number; satellites: number } {
  const text = query.trim().toUpperCase();
  if (text.length < MIN_QUERY) return { results: [], total: 0, satellites: 0 };
  const starting: Result[] = [];
  const withWord: Result[] = [];
  const containing: Result[] = [];
  const consider = (name: string, noradId: number, category: SatelliteCategory, open: () => Satellite, hasAlias = false) => {
    const upper = name.toUpperCase();
    const isStart = hasAlias || upper.startsWith(text) || (noradId > 0 && String(noradId) === text);
    if (!isStart && !upper.includes(text) && !String(noradId).startsWith(text)) return;
    (isStart ? starting : containing).push({
      key: `${name}-${noradId}`, name, noradId, label: categoryLabels[category], color: categoryColors[category], open: () => onSelect(open()),
    });
  };
  tracked.forEach(satellite =>
    consider(satellite.name, satellite.noradId, satellite.category, () => satellite, matchesAlias(satellite, text)));
  let placeCount = 0;
  for (const { id, name, kind, color, keywords = '', open } of places) {
    const words = `${name} ${keywords}`.toUpperCase();
    if (!words.includes(text)) continue;
    const hasWord = words.split(/[\s(/-]+/).some(word => word.startsWith(text));
    placeCount++;
    (words.startsWith(text) ? starting : hasWord ? withWord : containing).push({ key: id, name, noradId: 0, label: kind, color, open });
  }
  entries.forEach(entry => consider(entry.name, entry.noradId, entry.category, () => toSatellite(entry)));
  const isExact = ({ name }: Result) => name.toUpperCase() === text;
  const results = [...starting.filter(isExact), ...starting.filter(result => !isExact(result)), ...withWord, ...containing];
  const total = results.length;
  return { results: results.slice(0, most), total, satellites: total - placeCount };
}

interface SearchBoxProps {
  query: string;
  onQueryChange: (query: string) => void;
  tracked: Satellite[];
  places: SearchPlace[];
  onSelect: (satellite: Satellite) => void;
  isCursorVisible: boolean;
}

export function SearchBox({ query, onQueryChange, tracked, places, onSelect, isCursorVisible }: SearchBoxProps) {
  const catalog = useCatalog();
  const [isOpen, setIsOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const { results, total, satellites } = useMemo(
    () => findResults(query, tracked, places, catalog?.entries ?? [], onSelect),
    [query, tracked, places, catalog, onSelect],
  );
  const showList = isOpen && query.trim().length >= MIN_QUERY;

  const choose = (result: Result) => {
    result.open();
    onQueryChange('');
    setIsOpen(false);
    input.current?.blur();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      onQueryChange('');
      setIsOpen(false);
      input.current?.blur();
    } else if (results.length > 0 && e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlighted(i => (i + 1) % results.length);
    } else if (results.length > 0 && e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlighted(i => (i - 1 + results.length) % results.length);
    } else if (e.key === 'Enter' && results[highlighted]) {
      choose(results[highlighted]);
    }
  };

  return (
    <div className="relative min-w-0">
      <div className="flex items-center gap-1.5 sm:gap-2 glass-panel px-2 sm:px-3 py-1.5 rounded min-w-0">
        <span className="text-[#00FF41] text-sm flex-shrink-0">&gt;</span>
        <span className="text-muted-foreground text-sm hidden md:inline">search_satellite:</span>
        <div className="relative min-w-0">
          <input
            ref={input}
            type="text"
            role="combobox"
            aria-label="Search satellites by name or NORAD number, planets and sites on Earth"
            aria-expanded={showList}
            aria-controls="satellite-results"
            aria-activedescendant={showList && results[highlighted] ? `satellite-result-${highlighted}` : undefined}
            autoComplete="off"
            value={query}
            onChange={e => {
              onQueryChange(e.target.value);
              setHighlighted(0);
              setIsOpen(true);
            }}
            onFocus={() => setIsOpen(true)}
            onBlur={() => setIsOpen(false)}
            onKeyDown={onKeyDown}
            placeholder="[_________]"
            className="bg-transparent border-none outline-none text-[#00D4FF] placeholder:text-muted-foreground w-20 sm:w-32 md:w-48 text-sm min-w-0"
          />
          {query === '' && (
            <span className={`absolute right-0 top-0 text-[#00FF41] hidden sm:inline pointer-events-none ${isCursorVisible ? 'opacity-100' : 'opacity-0'}`}>|</span>
          )}
        </div>
        {query === '' ? (
          <Search className="w-4 h-4 text-muted-foreground flex-shrink-0" />
        ) : (
          <button onClick={() => onQueryChange('')} aria-label="Clear search" className="text-muted-foreground hover:text-foreground flex-shrink-0">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {showList && (
        <div className="fixed sm:absolute left-2 right-2 sm:left-auto sm:right-0 top-14 sm:top-full sm:mt-2 sm:w-96 glass-panel !bg-[rgba(10,10,15,0.96)] rounded-lg overflow-hidden z-50 font-mono text-xs">
          <ul id="satellite-results" role="listbox" aria-label="Search results">
            {results.map((result, i) => (
              <li
                key={result.key}
                id={`satellite-result-${i}`}
                role="option"
                aria-selected={i === highlighted}
                // mousedown, not click: it runs before the input's blur closes the list
                onMouseDown={e => { e.preventDefault(); choose(result); }}
                onMouseEnter={() => setHighlighted(i)}
                className={`flex items-center gap-2 px-3 py-2 cursor-pointer ${i === highlighted ? 'bg-[rgba(0,255,65,0.12)]' : ''}`}
              >
                <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: result.color }} />
                <span className="text-foreground truncate flex-1">{result.name}</span>
                <span className="text-muted-foreground truncate hidden sm:inline">{result.label}</span>
                {result.noradId > 0 && <span className="text-[#00D4FF] font-vt323 text-sm">{result.noradId}</span>}
              </li>
            ))}
          </ul>
          <p className="px-3 py-2 text-[10px] text-muted-foreground border-t border-[rgba(0,255,65,0.15)]">
            {total === 0 ? 'Nothing matches.' : total > results.length
              ? `${total.toLocaleString('en-US')} matches${satellites === total ? ', all shown on the globe' : ''}`
              : `${total} ${total === 1 ? 'match' : 'matches'}`}
          </p>
        </div>
      )}
    </div>
  );
}
