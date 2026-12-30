'use client';

/** What is known about the chosen world, comet or spacecraft, and where it is now. */

import { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { FactTable, type FactRow as Row } from '@/components/fact-table';
import type { Stat } from '@/components/phone/controls';
import { PlacePanel, type PhoneExtras } from '@/components/place-panel';
import { seePastMission } from '@/hooks/use-past-mission';
import { usePhone } from '@/lib/phone/phone';
import { revealView } from '@/lib/phone/phone-store';
import { getBody, moonsOf, radiusKm, type SolarBody } from '@/lib/solar/bodies';
import { useCraftDetails } from '@/lib/solar/craft-details';
import { useDeepSpaceLinks } from '@/lib/solar/deep-space-links';
import { arrival, dateOfDays, distanceKm, hostOf, recordedSpan, velocityOf } from '@/lib/solar/ephemeris';
import { formatAu, formatDate, formatDays, formatKilograms, formatKm, formatLightTime, formatMass, formatNumber } from '@/lib/solar/format';
import { useSolarClock } from '@/lib/solar/solar-clock';
import { setSolarView, useSolarView, visitBody } from '@/lib/solar/solar-store';
import { CraftPortrait } from './craft-portrait';
import { LandedList } from './landed-list';
import { shownPosition, solarFrame } from './solar-frame';

const REFRESH_MS = 500;
const KIND_NAMES: Record<SolarBody['kind'], string> = {
  star: 'Star', planet: 'Planet', dwarf: 'Dwarf planet', moon: 'Moon', asteroid: 'Asteroid', comet: 'Comet', interstellar: 'From another star', craft: 'Spacecraft', landed: 'On the ground',
};
const WHY_UNTRACKED: Record<NonNullable<SolarBody['untracked']>, string> = {
  silent: 'It still circles the Sun, but nobody follows it any more, so it has no place on this map.',
  lost: 'Contact was lost and nobody knows for sure where it went, so it has no place on this map.',
  unpublished: 'Its team knows where it is, but does not publish its path, so it has no place on this map.',
  gone: 'It no longer exists, so it has no place on this map.',
};
const LIKELY_DWARFS = ['sedna', 'quaoar', 'gonggong'];

/** Values that change with time, read from the scene's clock: none where the body is not on the map, null until that is known. */
function useLiveRows(body: SolarBody): Row[] | null {
  const [rows, setRows] = useState<Row[] | null>(null);
  useEffect(() => {
    const read = () => {
      const { days } = solarFrame;
      const at = shownPosition(body.id, days);
      const earth = shownPosition('earth', days);
      if (!at || !earth) { setRows([]); return; }
      const [fromEarth, fromSun] = [distanceKm(at, earth), Math.hypot(...at)];
      const velocity = arrival(body.id, days) ? null : velocityOf(body.id, days);
      const host = getBody(hostOf(body.id, days) ?? '');
      setRows([
        ...(body.id === 'earth' ? [] : [
          ['From Earth', formatKm(fromEarth)],
          ['Light and radio take', formatLightTime(fromEarth)],
        ] as Row[]),
        ...(body.id === 'sun' ? [] : [['From the Sun', `${formatKm(fromSun)} (${formatAu(fromSun)})`]] as Row[]),
        ...(velocity && body.id !== 'sun' ? [[host ? `Speed around ${host.id === 'moon' ? 'the Moon' : host.name}` : 'Speed around the Sun', `${formatNumber(Math.hypot(...velocity), 2)} km/s`]] as Row[] : []),
      ]);
    };
    read();
    const interval = setInterval(read, REFRESH_MS);
    return () => clearInterval(interval);
  }, [body]);
  return rows;
}

/** "Brown, M. E., Trujillo, C. A." → "M. E. Brown, C. A. Trujillo" */
function discoverers(names: string): string {
  const parts = names.split(', ');
  if (parts.length % 2 === 1) return names;
  return parts.flatMap((part, k) => (k % 2 === 0 ? [`${parts[k + 1]} ${part}`] : [])).join(', ');
}

function factRows({ id, facts, parent, kind, launched }: SolarBody, radius: number | null): Row[] {
  const isEarth = id === 'earth';
  const { massKg, gravity, spinDays, yearDays, density, distanceKm: orbitKm, perihelionAu, aphelionAu, discovered, discoverer, extentKm } = facts;
  const rows: [string, string | undefined | false | null][] = [
    ['Launched', launched && new Date(launched).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })],
    ['Diameter', radius !== null && formatKm(radius * 2)],
    ['Size', extentKm && `${extentKm.replace(/\s*x\s*/g, ' × ')} km`],
    ['Mass', massKg !== undefined && formatMass(massKg)],
    ['Gravity', gravity !== undefined && `${gravity} m/s²${isEarth ? '' : ` (${formatNumber((gravity / 9.8) * 100, gravity < 1 ? 1 : 0)}% of Earth’s)`}`],
    ['Density', density !== undefined && `${density} g/cm³`],
    ['Turns once in', spinDays !== undefined && `${formatDays(spinDays)}${spinDays < 0 ? ', backwards' : ''}`],
    [parent ? 'One orbit takes' : 'One year lasts', yearDays !== undefined && formatDays(yearDays)],
    ['Average orbit distance', orbitKm !== undefined && formatKm(orbitKm)],
    ['Closest to the Sun', perihelionAu !== undefined && `${perihelionAu} AU`],
    ['Farthest from the Sun', aphelionAu !== undefined && aphelionAu > 0 && kind !== 'interstellar' && `${formatNumber(aphelionAu, 2)} AU`],
    ['Discovered', discovered && `${discovered.slice(0, 4)}${discoverer ? `, ${discoverers(discoverer)}` : ''}`],
  ];
  return rows.filter((row): row is Row => !!row[1]);
}

/** NASA's Solar Dynamics Observatory publishes a new picture every few minutes. */
const SUN_PICTURES = [
  { url: 'https://sdo.gsfc.nasa.gov/assets/img/latest/latest_512_HMIIF.jpg', label: 'Visible light, with sunspots' },
  { url: 'https://sdo.gsfc.nasa.gov/assets/img/latest/latest_512_0171.jpg', label: 'Extreme ultraviolet, false colour' },
];

function SunNow() {
  return (
    <section>
      <h3 className="text-tiny text-[#FFB300] mb-2 caps">The Sun right now</h3>
      <div className="grid grid-cols-2 gap-2">
        {SUN_PICTURES.map(({ url, label }) => (
          <figure key={url}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt={`The Sun now. ${label}`} loading="lazy" className="w-full rounded bg-black aspect-square" />
            <figcaption className="text-micro text-muted-foreground mt-1">{label}</figcaption>
          </figure>
        ))}
      </div>
      <p className="text-micro text-muted-foreground mt-1">NASA Solar Dynamics Observatory, live pictures.</p>
    </section>
  );
}

/** Goes back in time to a mission that is over. */
function SeeItThen({ body, day }: { body: SolarBody; day: string }) {
  const [hasFailed, setHasFailed] = useState(false);
  const go = () => seePastMission(body.id, day).catch(err => {
    console.warn('[SKYPORT] Past missions unavailable:', err);
    setHasFailed(true);
  });
  return (
    <>
      <button onClick={go} className="w-full text-xs rounded border border-[#d39bff]/60 text-[#d39bff] hover:bg-[#d39bff]/10 px-3 py-2.5 transition-colors">
        See it in space on {formatDate(day)}
      </button>
      {hasFailed && <p role="alert" className="text-xs text-[#FFB300]">Its path could not be loaded. Please try again.</p>}
    </>
  );
}

const MOST_STATS = 3;

/** For a phone: the first few of these that are known. */
function quickFacts(body: SolarBody, liveRows: Row[]): Stat[] {
  const live = new Map(liveRows);
  const radius = body.kind === 'craft' ? null : radiusKm(body);
  const known: [string, string | undefined | null | false][] = [
    ['From Earth', live.get('From Earth')],
    ['Light takes', live.get('Light and radio take')],
    ['Diameter', radius !== null && formatKm(radius * 2)],
    ['Speed', liveRows.find(([label]) => label.startsWith('Speed'))?.[1]],
    ['From the Sun', live.get('From the Sun')?.split(' (')[0]],
  ];
  return known.filter((fact): fact is [string, string] => !!fact[1]).slice(0, MOST_STATS);
}

export function SolarPanel({ body, phone }: { body: SolarBody; phone: PhoneExtras }) {
  const details = useCraftDetails(body.id);
  const { live } = useSolarClock();
  const { underClouds } = useSolarView();
  const link = useDeepSpaceLinks().get(body.id);
  const currentRows = useLiveRows(body);
  const liveRows = currentRows ?? [];
  const isPhone = usePhone();
  const stats = quickFacts(body, liveRows);
  /** On a phone the first facts stand above, and need not be repeated. */
  const unlessAbove = (rows: Row[]) => (isPhone ? rows.filter(([, value]) => !stats.some(([, shown]) => shown === value)) : rows);
  const radius = radiusKm(body);
  const moons = moonsOf(body.id);
  const parent = body.parent ? getBody(body.parent) : undefined;
  const span = recordedSpan(body.id);
  const arrived = arrival(body.id, solarFrame.days);
  const isOutsideSpan = liveRows.length === 0 && span !== null;
  const isGone = body.seenOn !== undefined && liveRows.length === 0;

  return (
    <PlacePanel
      name={body.name}
      kind={`${LIKELY_DWARFS.includes(body.id) ? 'Likely dwarf planet' : KIND_NAMES[body.kind]}${parent ? ` of ${parent.name}` : ''}`}
      color={body.color}
      stats={stats}
      onClose={() => setSolarView({ selectedId: null })}
      {...phone}
    >
        <p className="text-[13px] leading-relaxed text-foreground/90 font-sans">{details?.about ?? body.about}</p>
        {details?.status && (
          <p className="text-xs leading-relaxed">
            <span className={`inline-block w-1.5 h-1.5 rounded-full mr-2 align-middle ${details.isWorking ? 'bg-[#5cff9d]' : 'bg-white/40'}`} />
            {details.status}
          </p>
        )}

        {arrived && <p className="text-xs text-[#5fe0ff]">{arrived.note}. Shown at that world; the exact orbit is not drawn for this date.</p>}
        {body.untracked && <p className="text-xs text-[#5fe0ff]">{WHY_UNTRACKED[body.untracked]}</p>}
        {body.seenOn && (isGone || arrived
          ? <SeeItThen body={body} day={body.seenOn} />
          : !live && <p className="text-xs text-[#d39bff]">You see it as it flew on {formatDate(dateOfDays(solarFrame.days).toISOString().slice(0, 10))}.</p>)}
        {body.model && (arrived || (body.untracked && currentRows?.length === 0)) && <CraftPortrait file={body.model.file} name={body.name} />}
        {isOutsideSpan && !isGone && (
          <p className="text-xs text-[#FFB300]">
            {body.kind === 'craft' && Date.parse(body.launched!) > dateOfDays(solarFrame.days).getTime() ? 'Not launched yet on this date.' : 'Not shown for this date.'} Its path is known from {dateOfDays(span[0]).getUTCFullYear()} to {dateOfDays(span[1]).getUTCFullYear()}.
          </p>
        )}
        {link && live && (
          <p className="text-xs rounded border border-[#5cff9d]/40 bg-[#5cff9d]/10 text-[#8dffba] p-2.5 leading-relaxed">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#5cff9d] animate-pulse mr-2 align-middle" />
            Talking to Earth right now through antenna {link.dish.replace('DSS', 'DSS-')} in {link.station}.
          </p>
        )}

        {liveRows.length > 0 && <FactTable rows={unlessAbove(liveRows)} />}

        {body.hiddenMap && (
          <button
            onClick={() => { setSolarView({ underClouds: !underClouds }); revealView(); }}
            aria-pressed={underClouds}
            className={`w-full text-xs rounded border px-3 py-2.5 transition-colors ${underClouds ? 'border-[#FFB300] text-[#FFB300] bg-[#FFB300]/10' : 'border-white/20 text-foreground hover:border-white/50'}`}
          >
            {underClouds ? 'Back to what the eye sees' : body.hiddenMap.label}
          </button>
        )}

        {body.id === 'sun' && <SunNow />}
        <FactTable
          rows={[
            ...unlessAbove(factRows(body, body.kind === 'craft' ? null : radius)),
            ...(details ? [['Built by', details.agency] as Row] : []),
            ...(details?.massKg ? [['Mass at launch', formatKilograms(details.massKg)] as Row] : []),
          ]}
        />

        {(moons.length > 0 || parent) && (
          <section>
            <h3 className="text-tiny text-[#00D4FF] mb-2 caps">{moons.length > 0 ? 'Fly to a moon' : 'Nearby'}</h3>
            <div className="flex flex-wrap gap-1.5">
              {[...(parent ? [parent, ...moonsOf(parent.id).filter(({ id }) => id !== body.id)] : moons)].map(other => (
                <button
                  key={other.id}
                  onClick={() => visitBody(other.id)}
                  className="text-xs px-2.5 py-1.5 rounded border border-white/15 hover:border-white/50 transition-colors"
                  style={{ color: other.color }}
                >
                  {other.name}
                </button>
              ))}
            </div>
          </section>
        )}

        <LandedList world={body.inOrbit ? getBody(body.inOrbit.world)! : body} except={body.id} />

        <footer className="text-micro text-muted-foreground leading-relaxed space-y-1 pt-1">
          {body.picture && <p>{body.picture}</p>}
          {body.model && <p>{body.model.by ? `Simplified 3D model by ${body.model.by} (CC BY 4.0), at its true size.` : '3D model by NASA, at its true size.'}</p>}
          {body.kind === 'craft' && !body.model && !arrived && <p>Shown as a dot, without a 3D model.</p>}
          {details?.sources.map(({ name, url }) => (
            <p key={url}><a href={url} target="_blank" rel="noopener noreferrer" className="text-[#00D4FF] hover:underline">{name} <ExternalLink className="w-3 h-3 inline" /></a></p>
          ))}
          {!body.untracked && <p>
            Position: {span || body.kind === 'craft' ? 'JPL Horizons' : body.parent && body.parent !== 'earth' && body.parent !== 'jupiter' ? 'fitted to JPL Horizons' : 'VSOP87 and related theories, checked against JPL Horizons'}.
            {(body.facts.source ?? body.source) && !details && (
              <a href={body.facts.source ?? body.source} target="_blank" rel="noopener noreferrer" className="ml-1 text-[#00D4FF] hover:underline inline-flex items-center gap-1">
                Facts: NASA JPL <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </p>}
        </footer>
    </PlacePanel>
  );
}
