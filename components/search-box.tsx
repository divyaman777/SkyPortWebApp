'use client';

import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Search, X } from 'lucide-react';
import { toSatellite, useCatalog, type CatalogEntry } from '@/lib/catalog';
import { categoryColors, categoryLabels, matchesAlias, type Satellite, type SatelliteCategory } from '@/lib/satellite-data';

const MAX_RESULTS = 8;
const MIN_QUERY = 2;

interface Result {
  key: string;
  name: string;
  noradId: number;
  category: SatelliteCategory;
  open: () => Satellite;
}

/** Best matches first: names that start with the query, then any other match. */
function findResults(query: string, tracked: Satellite[], entries: CatalogEntry[]): { results: Result[]; total: number } {
  const text = query.trim().toUpperCase();
  if (text.length < MIN_QUERY) return { results: [], total: 0 };
  const starting: Result[] = [];
  const containing: Result[] = [];
  const consider = (name: string, noradId: number, category: SatelliteCategory, open: () => Satellite, hasAlias = false) => {
    const upper = name.toUpperCase();
    const isStart = hasAlias || upper.startsWith(text) || (noradId > 0 && String(noradId) === text);
    if (!isStart && !upper.includes(text) && !String(noradId).startsWith(text)) return;
    (isStart ? starting : containing).push({ key: `${name}-${noradId}`, name, noradId, category, open });
  };
  tracked.forEach(satellite =>
    consider(satellite.name, satellite.noradId, satellite.category, () => satellite, matchesAlias(satellite, text)));
  entries.forEach(entry => consider(entry.name, entry.noradId, entry.category, () => toSatellite(entry)));
  return { results: [...starting, ...containing].slice(0, MAX_RESULTS), total: starting.length + containing.length };
}

interface SearchBoxProps {
  query: string;
  onQueryChange: (query: string) => void;
  tracked: Satellite[];
  onSelect: (satellite: Satellite) => void;
  isCursorVisible: boolean;
}

export function SearchBox({ query, onQueryChange, tracked, onSelect, isCursorVisible }: SearchBoxProps) {
  const catalog = useCatalog();
  const [isOpen, setIsOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const { results, total } = useMemo(
    () => findResults(query, tracked, catalog?.entries ?? []),
    [query, tracked, catalog],
  );
  const showList = isOpen && query.trim().length >= MIN_QUERY;

  const choose = (result: Result) => {
    onSelect(result.open());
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
            aria-label="Search satellites by name or NORAD number"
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
          <ul id="satellite-results" role="listbox" aria-label="Matching satellites">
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
                <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: categoryColors[result.category] }} />
                <span className="text-foreground truncate flex-1">{result.name}</span>
                <span className="text-muted-foreground truncate hidden sm:inline">{categoryLabels[result.category]}</span>
                {result.noradId > 0 && <span className="text-[#00D4FF] font-vt323 text-sm">{result.noradId}</span>}
              </li>
            ))}
          </ul>
          <p className="px-3 py-2 text-[10px] text-muted-foreground border-t border-[rgba(0,255,65,0.15)]">
            {total === 0 ? 'No satellite matches.' : total > results.length
              ? `${total.toLocaleString('en-US')} matches, all shown on the globe`
              : `${total} ${total === 1 ? 'match' : 'matches'}`}
          </p>
        </div>
      )}
    </div>
  );
}
