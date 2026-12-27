'use client';

/** What a site is, what stands there, what it is doing now, and where the facts come from. */

import { useEffect, useState } from 'react';
import { Crosshair, X } from 'lucide-react';
import { FactTable, type FactRow as Row } from '@/components/fact-table';
import { ShareButton } from '@/components/share-button';
import { SidePanel } from '@/components/side-panel';
import { getPlaceLink } from '@/hooks/use-open-place';
import { formatDataRate, type DsnDish } from '@/lib/dsn';
import { describeSize, rocketRows } from '@/lib/sites/describe';
import { SITE_KINDS } from '@/lib/sites/places';
import { hasRocketModel, ROCKET_SHAPES } from '@/lib/sites/rocket-shapes';
import type { PlaceDetails, Rocket, SiteDetails } from '@/lib/sites/site-data';
import { lookAt, setSiteView, useSiteView, visitSite } from '@/lib/sites/site-store';
import { fetchNextLaunchFrom, formatCountdown, type SpaceLaunch } from '@/lib/space-events';
import type { StageItem } from './stage';

function Heading({ children }: { children: string }) {
  return <h3 className="text-[11px] text-[#00D4FF] mb-2">{children}</h3>;
}

// ─── Live ────────────────────────────────────────────────────

function useNextLaunch(padIds: number[] | undefined): SpaceLaunch | null {
  const padId = padIds?.[0];
  const [answer, setAnswer] = useState<{ padId: number; launch: SpaceLaunch | null } | null>(null);
  useEffect(() => {
    if (padId === undefined) return;
    let isGone = false;
    fetchNextLaunchFrom(padId)
      .then(launch => { if (!isGone) setAnswer({ padId, launch }); })
      .catch(error => console.warn('[SKYPORT] Next launch unavailable:', error));
    return () => { isGone = true; };
  }, [padId]);
  return answer !== null && answer.padId === padId ? answer.launch : null;
}

const EXACT_TIMES = ['Second', 'Minute', 'Hour'];

function NextLaunch({ launch }: { launch: SpaceLaunch }) {
  const [, tick] = useState(0);
  const isExact = !launch.precision || EXACT_TIMES.includes(launch.precision);
  useEffect(() => {
    if (!isExact) return;
    const interval = setInterval(() => tick(n => n + 1), 1000);
    return () => clearInterval(interval);
  }, [isExact]);
  const date = new Date(launch.net);
  const when = isExact
    ? date.toLocaleString('en-GB', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZoneName: 'short' })
    : `${date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', ...(launch.precision === 'Day' && { day: 'numeric' }) })}, time not fixed yet`;
  return (
    <section className="rounded border border-[#ff9a4d]/40 bg-[#ff9a4d]/10 p-2.5 text-xs leading-relaxed">
      <div className="text-[10px] text-[#ff9a4d]">NEXT LAUNCH FROM THIS PAD</div>
      <div className="text-foreground mt-0.5">{launch.name.replace(' | ', ': ')}</div>
      <div className="text-muted-foreground">{when}{isExact && <span className="text-[#ff9a4d] ml-2 tabular-nums">{formatCountdown(launch.net)}</span>}</div>
    </section>
  );
}

function Antennas({ names, dishes }: { names: string[]; dishes: ReadonlyMap<string, DsnDish> }) {
  const own = names.flatMap(name => dishes.get(name) ?? []);
  if (own.length === 0) return null;
  return (
    <section>
      <Heading>RIGHT NOW</Heading>
      <ul className="space-y-1.5 text-xs">
        {own.map(({ dish, links, azimuth, elevation, activity }) => (
          <li key={dish} className="flex gap-2">
            <span className={`mt-1.5 w-1.5 h-1.5 rounded-full flex-shrink-0 ${links.length > 0 ? 'bg-[#6dffa8] animate-pulse' : 'bg-white/25'}`} />
            <span>
              <button onClick={() => lookAt(dish.replace('DSS', 'DSS-'))} className="text-foreground hover:underline">{dish.replace('DSS', 'DSS-')}</button>
              {links.length > 0
                ? <span className="text-[#a9ffcb]"> talking to {links.map(({ spacecraft, dataRateBps }) => `${spacecraft}${dataRateBps ? ` (${formatDataRate(dataRateBps)})` : ''}`).join(' and ')}</span>
                : <span className="text-muted-foreground"> {activity ? activity.toLowerCase() : 'not in use'}</span>}
              <span className="text-muted-foreground">, points {Math.round(elevation)}° up towards {Math.round(azimuth)}°</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="text-[10px] text-muted-foreground mt-1.5">Live from NASA’s Deep Space Network. The dishes in the 3D view point the same way.</p>
    </section>
  );
}

// ─── Rockets ─────────────────────────────────────────────────

interface RocketsProps { site: SiteDetails; rockets: ReadonlyMap<string, Rocket>; shownId: string | null }

function Rockets({ site, rockets, shownId }: RocketsProps) {
  const [readId, setReadId] = useState<string | null>(null);
  const [current, past] = [site.rockets ?? [], site.history ?? []];
  const rocket = rockets.get(readId ?? shownId ?? current[0] ?? past[0] ?? '');
  if (current.length + past.length === 0) return null;
  const chip = (id: string) => {
    const isShown = rocket?.id === id;
    return (
      <button
        key={id}
        aria-pressed={isShown}
        onClick={() => {
          setReadId(id);
          if (hasRocketModel(id)) setSiteView({ rocketId: id });
        }}
        className={`text-xs px-2.5 py-1.5 rounded border transition-colors ${isShown ? 'border-[#ff9a4d] text-[#ffb77d] bg-[#ff9a4d]/10' : 'border-white/15 text-foreground hover:border-white/50'}`}
      >
        {rockets.get(id)?.name ?? id}
      </button>
    );
  };
  return (
    <section className="space-y-2.5">
      {current.length > 0 && <div><Heading>ROCKETS THAT FLY FROM HERE</Heading><div className="flex flex-wrap gap-1.5">{current.map(chip)}</div></div>}
      {past.length > 0 && <div><Heading>ROCKETS THAT FLEW FROM HERE</Heading><div className="flex flex-wrap gap-1.5">{past.map(chip)}</div></div>}
      {rocket && (
        <div>
          {rocket.look && <p className="text-xs leading-relaxed text-foreground/85 font-sans">{rocket.look}</p>}
          {!hasRocketModel(rocket.id) && <p className="text-xs text-[#FFB300] mt-1.5">Not shown in 3D: {rocket.dims.heightM ? 'no clear photo of it is published' : 'its height is not published'}.</p>}
          <FactTable rows={rocketRows(rocket)} />
          {ROCKET_SHAPES[rocket.id]?.jointsFromPhotos && <p className="text-[10px] text-muted-foreground mt-1.5">Height and widths as published. Where one stage meets the next was read from photos.</p>}
        </div>
      )}
      {shownId !== null && (
        <button onClick={() => setSiteView({ rocketId: null })} className="text-[11px] text-muted-foreground hover:text-foreground underline underline-offset-2">Empty the pad</button>
      )}
    </section>
  );
}

// ─── Hardware ────────────────────────────────────────────────

function HardwareList({ site, items }: { site: SiteDetails; items: readonly StageItem[] }) {
  const { focus } = useSiteView();
  const own = items.filter(item => item.site.id === site.id);
  // A site's structures repeat its hardware under their mapped names
  const structures = own.filter(({ name }) => !site.hardware.some(hardware => hardware.name === name));
  const lines = [
    ...site.hardware.map(hardware => ({ name: hardware.name, look: hardware.look, size: describeSize(hardware), item: own.find(({ name }) => name === hardware.name) })),
    ...structures.map(item => ({ name: item.name, look: null, size: `height ${Math.round(item.height)} m`, item })),
  ];
  return (
    <section>
      <Heading>WHAT STANDS HERE</Heading>
      <ul className="space-y-2.5 text-xs">
        {lines.map(({ name, look, size, item }) => (
          <li key={name} className={focus === name ? 'border-l-2 border-[#00D4FF] pl-2' : ''}>
            <div className="flex items-start justify-between gap-2">
              <span className="text-foreground">{name}{size && <span className="text-muted-foreground">: {size}</span>}</span>
              {item && (
                <button onClick={() => lookAt(name)} aria-label={`Look at ${name}`} title="Look at it" className="p-1 -m-1 text-[#00D4FF] hover:text-white flex-shrink-0">
                  <Crosshair className="w-4 h-4" />
                </button>
              )}
            </div>
            {look && <p className="text-muted-foreground font-sans leading-relaxed mt-0.5">{look}</p>}
            {item && !item.object && <p className="text-[10px] text-[#FFB300]/80">Marked by its name only: not enough of its sizes are published for a true model.</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}

// ─── Panel ───────────────────────────────────────────────────

const hostName = (url: string) => new URL(url).hostname.replace(/^www\./, '');

function Credits({ site, place }: { site: SiteDetails; place: PlaceDetails }) {
  const photos = [place.ground.far.photo, ...place.ground.near.flatMap(({ photo }) => photo ?? [])];
  const credits = [...new Set(photos.map(({ credit, date }) => (date ? `${credit} (${date})` : credit)))];
  const mappers = [...new Set(site.models.flatMap(({ source }) => source ?? []))];
  return (
    <footer className="text-[10px] text-muted-foreground leading-relaxed space-y-1.5 pt-1">
      <p>Models are simplified and built to published sizes. Where none are published, sizes are measured in photos, maps and scans, and details inside domes are typical. Which way a dish or dome faces is live only for NASA’s Deep Space Network.</p>
      {site.scan && (
        <p>Within 250 m: ground, buildings, tanks and trees where a laser scan of {site.scan.year} ({site.scan.by}) found them and the newer photo still shows them. What walls and trees look like, nobody recorded: those are typical ones, and the trees are those of the region’s natural forest (RESOLVE Ecoregions 2017).</p>
      )}
      {site.mapped && (
        <p>
          Within 250 m: {site.mapped === 'everything' && 'roads, rails, '}buildings and tanks stand where the map has them (© OpenStreetMap contributors, Overture Maps Foundation, Google, Microsoft), trees where Meta and the World Resources Institute measured their height from space.{' '}
          {site.mapped === 'everything' && 'No sharp photo of this place is free to use: colours are those that the satellite saw, 10 m apart. '}
          Typical, because nobody recorded them: the height of most buildings, {site.mapped === 'everything' && 'the width of roads, '}what walls and the round covers of antennas look like, and the trees, which are those of the region’s natural forest (RESOLVE Ecoregions 2017).
        </p>
      )}
      <p>
        Ground: {credits.join('; ')}. Dishes that stand here as models are taken out of the photos. Finer grain than the photos have is added from scans of ordinary soil, grass and rock (ambientCG).
        Heights: Terrain Tiles (Mapzen, SRTM and others). Out to the horizon: © ESA WorldCover 2021, contains modified Copernicus Sentinel data.
      </p>
      <p>The light is calculated for a clear day; real weather is not shown.</p>
      {mappers.length > 0 && <p>Positions of towers: {mappers.join('; ').replace('OpenStreetMap', '© OpenStreetMap contributors')}.</p>}
      <p>
        Facts:{' '}
        {site.sources.map((url, k) => (
          <span key={url}>{k > 0 && ', '}<a href={url} target="_blank" rel="noopener noreferrer" className="text-[#00D4FF] hover:underline">{hostName(url)}</a></span>
        ))}.
      </p>
    </footer>
  );
}

interface SitePanelProps {
  site: SiteDetails;
  place: PlaceDetails;
  items: readonly StageItem[];
  dishes: ReadonlyMap<string, DsnDish>;
  rockets: ReadonlyMap<string, Rocket>;
  shownRocketId: string | null;
}

export function SitePanel({ site, place, items, dishes, rockets, shownRocketId }: SitePanelProps) {
  const { one, color } = SITE_KINDS[site.kind];
  const nextLaunch = useNextLaunch(site.launchLibraryPadIds);
  const neighbours = place.sites.filter(({ id }) => id !== site.id);
  return (
    <SidePanel label={site.name} borderColor={color}>
      <header className="flex items-start justify-between gap-3 p-4 border-b border-white/10">
        <div>
          <div className="text-[10px] font-mono" style={{ color }}>{one.toUpperCase()}</div>
          <h2 className="font-vt323 text-2xl leading-none mt-1 text-foreground">{site.name}</h2>
          <div className="text-xs text-muted-foreground mt-1.5">{site.town}{site.town.includes(site.country) ? '' : `, ${site.country}`}</div>
        </div>
        <div className="flex items-center gap-2 font-mono text-[11px]">
          <ShareButton title={site.name} getLink={getPlaceLink} className="p-1.5" />
          <button onClick={() => setSiteView({ isPanelOpen: false })} aria-label="Close" className="p-2 -m-1 text-muted-foreground hover:text-foreground">
            <X className="w-5 h-5" />
          </button>
        </div>
      </header>
      <div className="flex-1 overflow-y-auto p-4 space-y-4 font-mono">
        <p className="text-[13px] leading-relaxed text-foreground/90 font-sans">{site.summary}</p>
        {site.shownAs && <p className="text-xs text-muted-foreground leading-relaxed">{site.shownAs}</p>}
        {site.arms && <p className="text-xs text-[#ff8a80]">The red lines show where the laser light runs{site.arms.isUnderground ? ', deep below the surface' : ', inside long tubes on the ground'}.</p>}
        {nextLaunch && <NextLaunch launch={nextLaunch} />}
        <Antennas names={site.hardware.map(({ name }) => name)} dishes={dishes} />
        <Rockets site={site} rockets={rockets} shownId={shownRocketId} />
        <FactTable rows={[
          ['Status', site.status],
          ['Run by', site.operator],
          ...(site.since ? [['Since', site.since] as Row] : []),
          ...(site.elevationM !== null ? [['Height above the sea', `${site.elevationM.toLocaleString('en-US')} m`] as Row] : []),
          ...site.facts.map(({ label, value }): Row => [label, value]),
        ]} />
        <HardwareList site={site} items={items} />
        {neighbours.length > 0 && (
          <section>
            <Heading>NEARBY</Heading>
            <div className="flex flex-wrap gap-1.5">
              {neighbours.map(({ id, name, kind }) => (
                <button key={id} onClick={() => visitSite(id)} className="text-xs px-2.5 py-1.5 rounded border border-white/15 hover:border-white/50 transition-colors text-left" style={{ color: SITE_KINDS[kind].color }}>
                  {name}
                </button>
              ))}
            </div>
          </section>
        )}
        <Credits site={site} place={place} />
      </div>
    </SidePanel>
  );
}
