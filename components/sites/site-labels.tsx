'use client';

/** Names on what stands at a place, and a compass. Page elements, so they stay sharp and reach screen readers. */

import { SITE_KINDS } from '@/lib/sites/places';
import { getSiteView, lookAt, useSiteView, visitSite } from '@/lib/sites/site-store';
import { Compass } from './compass';
import { LabelBoard } from './label-board';
import type { StageItem } from './stage';

const rankOf = (item: StageItem) => {
  const { siteId, focus } = getSiteView();
  if (item.site.id !== siteId) return 2;
  return item.name === focus ? 0 : 1;
};
export type SiteLabelBoard = LabelBoard<StageItem>;
export const newSiteLabelBoard = (): SiteLabelBoard => new LabelBoard(rankOf);

export function SiteLabels({ board, items }: { board: SiteLabelBoard; items: readonly StageItem[] }) {
  const { showLabels, siteId } = useSiteView();
  return (
    <div className="absolute inset-0 overflow-hidden [contain:strict] pointer-events-none font-mono">
      {showLabels && items.map(({ key, name, site, object }) => (
        <button
          key={key}
          ref={board.register(key)}
          onClick={() => {
            if (site.id !== siteId) visitSite(site.id);
            lookAt(name);
          }}
          title={`Look at ${name}`}
          style={{ visibility: 'hidden', color: SITE_KINDS[site.kind].color }}
          className="absolute left-0 top-0 pointer-events-auto whitespace-nowrap text-[11px] px-1.5 py-0.5 rounded bg-black/45 hover:bg-black/75 will-change-transform after:absolute after:left-1/2 after:top-full after:h-2.5 after:w-px after:bg-current after:opacity-60"
        >
          {object ? '' : '◦ '}{name}
        </button>
      ))}
      <Compass ref={board.registerCompass} />
    </div>
  );
}
