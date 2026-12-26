'use client';

/** A real space site on the ground: the 3D scene with its controls and panel. */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Compass, Globe, Info, Moon, Sun, Tag } from 'lucide-react';
import { useDsnDishes } from '@/hooks/use-dsn-dishes';
import { useLoaded } from '@/hooks/use-loaded';
import { daylightAt, isDaylight, sunAt } from '@/lib/sites/daylight';
import { placeOf } from '@/lib/sites/places';
import { hasRocketModel, rocketHeight } from '@/lib/sites/rocket-shapes';
import { loadPlace, loadRockets, type Rocket } from '@/lib/sites/site-data';
import { getSiteView, setSiteView, useSiteView } from '@/lib/sites/site-store';
import { openWorld } from '@/lib/world-store';
import { TOOLBAR_BUTTON, ToolbarMenu } from '../solar/toolbar-menu';
import { disposeGeometry } from './models/build-model';
import { newSiteLabelBoard, SiteLabels } from './site-labels';
import { SitePanel } from './site-panel';
import { SitePicker } from './site-picker';
import { SiteScene } from './site-scene';
import { buildStage } from './stage';

const LIGHT_REFRESH_MS = 60_000;

function useRockets(): ReadonlyMap<string, Rocket> {
  const [rockets, setRockets] = useState<ReadonlyMap<string, Rocket>>(new Map());
  useEffect(() => {
    let isGone = false;
    loadRockets()
      .then(all => { if (!isGone) setRockets(all); })
      .catch(error => console.warn('[SKYPORT] Rocket facts unavailable:', error));
    return () => { isGone = true; };
  }, []);
  return rockets;
}

function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), LIGHT_REFRESH_MS);
    return () => clearInterval(interval);
  }, []);
  return now;
}

/** The light to show: now if the Sun is up or the visitor asks for it, otherwise the last morning. */
function useLight(lat: number, lon: number, wantsNow: boolean) {
  const now = useNow();
  return useMemo(() => {
    const isDark = !isDaylight(now, lat, lon);
    const borrowed = isDark && !wantsNow ? daylightAt(now, lat, lon) : null;
    const date = borrowed?.date ?? now;
    return { date, sun: sunAt(date, lat, lon), isDark, borrowed };
  }, [now, lat, lon, wantsNow]);
}

function LightBar({ light, rocketNote }: { light: ReturnType<typeof useLight>; rocketNote: string | null }) {
  const { isLightNow } = useSiteView();
  const { isDark, borrowed, sun } = light;
  const text = borrowed
    ? `Dark there now. Shown in ${borrowed.isToday ? 'this morning’s light' : 'midsummer light, as the Sun does not rise there today'}.`
    : isDark ? 'The real sky there now, brightened so that you can see the site.' : `Lit by the Sun as it stands there now, ${Math.round(sun.altitude)}° up.`;
  return (
    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 glass-panel rounded px-3 py-2 max-sm:py-1.5 font-mono text-[11px] max-sm:text-[10px] w-max max-w-[calc(100%-1rem)] flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center">
      <span className="text-muted-foreground">{text}</span>
      {isDark && (
        <button onClick={() => setSiteView({ isLightNow: !isLightNow })} className="flex items-center gap-1.5 text-[#FFB300] hover:text-white whitespace-nowrap">
          {isLightNow ? <><Sun className="w-3.5 h-3.5" /> SHOW DAYLIGHT</> : <><Moon className="w-3.5 h-3.5" /> SHOW THE NIGHT</>}
        </button>
      )}
      {rocketNote && <span className="text-[#ffb77d]">{rocketNote}</span>}
    </div>
  );
}

export default function SiteView() {
  const view = useSiteView();
  const { siteId, isPanelOpen, showLabels, isLightNow, rocketId } = view;
  const entry = placeOf(siteId)!;
  const { value: place, hasFailed } = useLoaded(entry.id, loadPlace);
  const rockets = useRockets();
  const light = useLight(entry.lat, entry.lon, isLightNow);
  const board = useMemo(newSiteLabelBoard, []);
  const items = useMemo(() => (place ? buildStage(place) : []), [place]);
  useEffect(() => () => { items.forEach(({ object }) => object && disposeGeometry(object)); }, [items]);
  const dishes = useDsnDishes(entry.id.startsWith('dsn-'));

  const [readyId, setReadyId] = useState<string | null>(null);
  const markReady = useCallback(() => setReadyId(entry.id), [entry.id]);
  const [isPicking, setIsPicking] = useState(false);

  const site = place?.details.sites.find(({ id }) => id === siteId);
  const shownRocketId = rocketId !== undefined ? rocketId : site?.rockets?.find(hasRocketModel) ?? null;
  const shownRocket = shownRocketId ? rockets.get(shownRocketId) : undefined;
  const rocketNote = shownRocket ? `${shownRocket.name}, ${Math.round(rocketHeight(shownRocket.id))} m: shown for size, not live.` : null;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target !== document.body || e.key !== 'Escape') return;
      setIsPicking(false);
      if (getSiteView().isPanelOpen) setSiteView({ isPanelOpen: false });
      else openWorld('earth');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <>
      <div className={`fixed inset-0 pt-14 pb-10 z-[36] bg-black transition-[padding] duration-300 ${isPanelOpen ? 'md:pr-[380px] max-md:pb-[calc(45dvh_+_2.5rem)]' : ''}`}>
        <div className="relative w-full h-full overflow-hidden">
          {place && (
            <SiteScene
              key={entry.id} place={place} items={items} board={board} dishes={dishes}
              date={light.date} sun={light.sun} rocketId={shownRocketId} onReady={markReady}
            />
          )}
          {place && <SiteLabels board={board} items={items} />}
          <div className={`absolute inset-0 bg-black flex items-center justify-center font-mono text-sm text-[#00FF41] transition-opacity duration-700 ${readyId === entry.id ? 'opacity-0 pointer-events-none' : ''}`} role="status">
            {hasFailed
              ? <span className="text-[#FFB300] px-6 text-center">This place could not be loaded. Check your connection and try again.</span>
              : readyId !== entry.id && <span className="animate-pulse">Coming down to the ground...</span>}
          </div>
          {isPicking && <div className="absolute inset-0 z-[34]" onClick={() => setIsPicking(false)} />}
          <div className="absolute top-3 left-3 right-3 z-[35] font-mono text-[11px] flex flex-wrap items-start gap-2 pointer-events-none [&>*]:pointer-events-auto">
            <button onClick={() => openWorld('earth')} className={`${TOOLBAR_BUTTON} !text-[#7fb4ff]`} title="Back to Earth and its satellites">
              <Globe className="w-3.5 h-3.5" /> EARTH<span className="max-sm:sr-only"> VIEW</span>
            </button>
            <ToolbarMenu label="GO TO" icon={<Compass className="w-3.5 h-3.5 text-[#FFB300]" />} isOpen={isPicking} onToggle={() => setIsPicking(open => !open)} width="sm:w-96">
              <SitePicker onPicked={() => setIsPicking(false)} />
            </ToolbarMenu>
            <button onClick={() => setSiteView({ showLabels: !showLabels })} aria-pressed={showLabels} className={`${TOOLBAR_BUTTON} ${showLabels ? '!text-foreground' : ''}`}>
              <Tag className="w-3.5 h-3.5 text-[#00D4FF]" /> NAMES
            </button>
            {!isPanelOpen && (
              <button onClick={() => setSiteView({ isPanelOpen: true })} className={TOOLBAR_BUTTON}>
                <Info className="w-3.5 h-3.5 text-[#6dffa8]" /> ABOUT
              </button>
            )}
          </div>
          <LightBar light={light} rocketNote={rocketNote} />
        </div>
      </div>
      {isPanelOpen && site && place && (
        <SitePanel key={site.id} site={site} place={place.details} items={items} dishes={dishes} rockets={rockets} shownRocketId={shownRocketId} />
      )}
    </>
  );
}
