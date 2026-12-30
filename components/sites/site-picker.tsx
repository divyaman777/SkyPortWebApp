'use client';

/** Every site in lists by kind, with a search field. */

import { useMemo, useState } from 'react';
import { isAtWork, PLACES, SITE_KINDS, type SiteKind } from '@/lib/sites/places';
import { useSiteView, visitSite } from '@/lib/sites/site-store';

const ORDER = Object.keys(SITE_KINDS) as SiteKind[];
const ALL = PLACES.flatMap(({ country, sites }) => sites.map(site => ({ ...site, country })));

export function SitePicker({ onPicked }: { onPicked: () => void }) {
  const { siteId } = useSiteView();
  const [query, setQuery] = useState('');
  const groups = useMemo(() => {
    const text = query.trim().toLowerCase();
    const found = ALL.filter(({ name, keywords, country }) => `${name} ${keywords} ${country}`.toLowerCase().includes(text));
    return ORDER.map(kind => ({ kind, sites: found.filter(site => site.kind === kind) })).filter(({ sites }) => sites.length > 0);
  }, [query]);
  return (
    <>
      <div className="p-2 border-b border-white/10">
        <input
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Name, country or rocket"
          aria-label="Find a site by name, country or rocket"
          className="w-full bg-black/40 rounded px-2 py-1.5 text-base sm:text-xs outline-none border border-white/10 focus:border-[#00D4FF]"
        />
      </div>
      <div className="overflow-y-auto p-2 space-y-3">
        {groups.map(({ kind, sites }) => (
          <section key={kind}>
            <h3 className="text-micro px-1 mb-1 caps" style={{ color: SITE_KINDS[kind].color }}>{SITE_KINDS[kind].many}</h3>
            {sites.map(site => (
              <button
                key={site.id}
                onClick={() => { visitSite(site.id); onPicked(); }}
                aria-pressed={siteId === site.id}
                className={`w-full flex justify-between gap-3 text-left text-xs px-2 py-1.5 rounded transition-colors ${siteId === site.id ? 'bg-white/15' : 'hover:bg-white/10'}`}
              >
                <span className={isAtWork(site) ? 'text-foreground' : 'text-muted-foreground'}>{site.name}</span>
                <span className="text-muted-foreground flex-shrink-0">{site.country}</span>
              </button>
            ))}
          </section>
        ))}
        {groups.length === 0 && <p className="text-xs text-muted-foreground p-2">Nothing by that name here.</p>}
      </div>
    </>
  );
}
