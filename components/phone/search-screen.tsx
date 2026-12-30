'use client';

/** The search with the whole screen to itself: satellites, worlds, nebulae, sites and landing places. */

import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useCatalog } from '@/lib/catalog';
import { closeOverlay } from '@/lib/phone/phone-store';
import { categoryColors, type Satellite } from '@/lib/satellite-data';
import { findResults, MIN_QUERY, type Result, type SearchPlace } from '../search-box';

export const SEARCH_FIELD_ID = 'phone-search-field';

const MAX_RESULTS = 40;
const WELL_KNOWN_SATELLITES = ['iss', 'hubble', 'jwst', 'tiangong', 'moon'];
const WELL_KNOWN_PLACES = ['world-mars', 'world-saturn', 'world-voyager-1', 'landing-apollo-11', 'site-ksc-lc-39a', 'sky-m42'];

interface SearchScreenProps {
  query: string;
  onQueryChange: (query: string) => void;
  tracked: Satellite[];
  places: SearchPlace[];
  onSelect: (satellite: Satellite) => void;
}

function useWellKnown({ tracked, places, onSelect }: SearchScreenProps): Result[] {
  return useMemo(() => [
    ...WELL_KNOWN_SATELLITES.flatMap(id => tracked.filter(({ registryId }) => registryId === id)).map(satellite => ({
      key: satellite.id, name: satellite.name, label: satellite.type ?? '', color: categoryColors[satellite.category], noradId: satellite.noradId, open: () => onSelect(satellite),
    })),
    ...WELL_KNOWN_PLACES.flatMap(id => places.filter(place => place.id === id)).map(({ id, name, kind, color, open }) => ({ key: id, name, label: kind, color, noradId: 0, open })),
  ], [tracked, places, onSelect]);
}

function ResultRow({ result, onOpened }: { result: Result; onOpened: () => void }) {
  return (
    <li>
      <button onClick={() => { result.open(); onOpened(); }} className="phone-row !px-1">
        <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: result.color }} />
        <span className="flex-1 min-w-0">
          <span className="block truncate">{result.name}</span>
          {result.label && <span className="block text-[13px] text-muted-foreground truncate">{result.label}</span>}
        </span>
        {result.noradId > 0 && <span className="phone-digits text-[13px] text-muted-foreground">{result.noradId}</span>}
      </button>
    </li>
  );
}

export function SearchScreen(props: SearchScreenProps) {
  const { query, onQueryChange, tracked, places, onSelect } = props;
  const catalog = useCatalog();
  const [text, setText] = useState(query);
  const { results, total, satellites } = useMemo(
    () => findResults(text, tracked, places, catalog?.entries ?? [], onSelect, MAX_RESULTS),
    [text, tracked, places, catalog, onSelect],
  );
  const wellKnown = useWellKnown(props);
  const isSearching = text.trim().length >= MIN_QUERY;
  const opened = () => {
    onQueryChange('');
    closeOverlay();
  };
  const showOnGlobe = () => {
    onQueryChange(text);
    closeOverlay();
  };

  return (
    <section role="dialog" aria-modal aria-label="Search" onKeyDown={e => { if (e.key === 'Escape') closeOverlay(); }} className="phone-ui fixed inset-0 z-[63] flex flex-col bg-[#0b0d12] fade-in">
      <form
        onSubmit={e => {
          e.preventDefault();
          if (!results[0]) return;
          results[0].open();
          opened();
        }}
        className="flex items-center gap-2 pt-[calc(env(safe-area-inset-top)+8px)] pb-2 pl-[calc(env(safe-area-inset-left)+14px)] pr-[calc(env(safe-area-inset-right)+6px)]"
      >
        <label className="phone-field flex-1">
          <Search aria-hidden className="w-[19px] h-[19px] flex-shrink-0 text-muted-foreground" />
          <input
            id={SEARCH_FIELD_ID}
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder="Search space"
            aria-label="Search satellites, planets and places"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
            className="flex-1 min-w-0 bg-transparent outline-none text-[17px] placeholder:text-muted-foreground"
          />
          {text !== '' && <button type="button" onClick={() => setText('')} aria-label="Clear" className="phone-round !w-6 !h-6"><X className="!w-3.5 !h-3.5" /></button>}
        </label>
        <button type="button" onClick={closeOverlay} className="h-12 px-3 text-[16px] font-medium text-[#00FF41]">Cancel</button>
      </form>

      <div className="flex-1 overflow-y-auto overscroll-contain px-[18px] pb-[calc(env(safe-area-inset-bottom)+24px)]">
        {isSearching && satellites > 1 && (
          <button onClick={showOnGlobe} className="phone-main-button mt-2" data-quiet="true">Show {satellites.toLocaleString('en-US')} matches on the globe</button>
        )}
        {!isSearching && <h3 className="phone-heading !mt-3">Well known</h3>}
        <ul>
          {(isSearching ? results : wellKnown).map(result => <ResultRow key={result.key} result={result} onOpened={opened} />)}
        </ul>
        {isSearching && (
          <p role="status" className="pt-3 px-1 text-[13px] text-muted-foreground">
            {total === 0 ? 'Nothing matches.' : total > results.length ? `The first ${results.length} of ${total.toLocaleString('en-US')} matches.` : ''}
          </p>
        )}
      </div>
    </section>
  );
}
