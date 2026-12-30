'use client';

/** The meteor showers in the "My Sky" panel: what is active, and when the next good one can be seen from here. */

import { useMemo } from 'react';
import { bestNight, activeShowers, nextMajorShowers, radiantFrom, type MeteorShower } from '@/lib/meteor-showers';
import { useObserver, type ObserverLocation } from '@/lib/observer-location';
import { revealView } from '@/lib/phone/phone-store';
import { isSkyDark } from '@/lib/satellite-engine';
import { getSimDate, MAX_OFFSET_MS, seekClock } from '@/lib/sim-clock';
import { compass } from '@/lib/sky-watch';
import { visitBody } from '@/lib/solar/solar-store';
import { setView, useView } from '@/lib/view-store';
import { openWorld } from '@/lib/world-store';

const REFRESH_MS = 60 * 60 * 1000; // of simulated time
const BRIGHT_MOON = 0.35; // share lit from which it hides the fainter ones

const formatDay = ([month, day]: [number, number]) =>
  new Date(2000, month - 1, day).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const formatTime = (date: Date) =>
  date.toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** The comet or asteroid that left the dust, with the way to it if it is in the solar system view. */
function Parent({ shower: { parent, parentId }, onLeave }: { shower: MeteorShower; onLeave?: () => void }) {
  if (!parentId) return parent;
  const visit = () => {
    visitBody(parentId);
    openWorld('solar');
    onLeave?.();
  };
  return <button onClick={visit} title="See it in the solar system" className="text-[#00D4FF] hover:underline">{parent}</button>;
}

const COMING_COUNT = 3;

/** The next strong showers, wherever one is: for the events panel. */
export function ComingShowers({ onLeave }: { onLeave: () => void }) {
  const coming = useMemo(() => nextMajorShowers(new Date(), COMING_COUNT), []);
  return (
    <section>
      <h3 className="text-nano text-muted-foreground mb-2 tracking-widest phone:tracking-normal caps">Meteor showers</h3>
      <div className="space-y-1.5">
        {coming.map(({ shower, peak }) => (
          <div key={shower.id} className="text-micro font-mono glass-panel px-2 py-1.5 rounded">
            <div className="flex items-start justify-between gap-2">
              <span className="text-foreground">{shower.name}</span>
              <span className="text-[#00D4FF] flex-shrink-0">peak {peak.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
            </div>
            <div className="text-nano text-muted-foreground mt-0.5">
              Up to {shower.hourlyRate} an hour in a perfectly dark sky{shower.parent && <> · dust from <Parent shower={shower} onLeave={onLeave} /></>}
            </div>
          </div>
        ))}
      </div>
      <div className="text-pico text-muted-foreground mt-1.5">Data: International Meteor Organization, 2027 calendar</div>
    </section>
  );
}

function Active({ shower, observer }: { shower: MeteorShower; observer: ObserverLocation }) {
  const { azimuth, elevation } = radiantFrom(shower, observer, getSimDate());
  return (
    <li className="flex justify-between gap-2">
      <span className="text-foreground">{shower.name}</span>
      <span className="text-muted-foreground text-right">
        {elevation > 0 ? <span className="text-[#a9d2ff]">from the {compass(azimuth)}, {Math.round(elevation)}° up</span> : 'not risen'}
        , until {formatDay(shower.end)}
      </span>
    </li>
  );
}

function NextOne({ observer }: { observer: ObserverLocation }) {
  const slot = Math.floor(getSimDate().getTime() / REFRESH_MS);
  const next = useMemo(() => {
    for (const { shower, peak } of nextMajorShowers(getSimDate(), 10)) {
      const night = bestNight(shower, observer, peak);
      if (night && night.at > getSimDate()) return { shower, night };
    }
    return null;
  }, [observer, slot]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!next) return null;
  const { shower, night } = next;
  const isMoonBright = night.isMoonUp && night.moonlit > BRIGHT_MOON;
  const canJump = Math.abs(night.at.getTime() - Date.now()) < MAX_OFFSET_MS;
  return (
    <div className="mt-2 rounded border border-[rgba(169,210,255,0.35)] bg-[rgba(169,210,255,0.06)] px-2 py-1.5 leading-snug text-foreground">
      <p>
        Next big one here: <span className="text-[#a9d2ff]">{shower.name}</span>, best {formatTime(night.at)}.
        Look {compass(night.azimuth)}, {Math.round(night.elevation)}° up. In a perfectly dark sky, up to {night.hourlyRate} an hour.
      </p>
      <p className="text-muted-foreground text-micro mt-1">
        {isMoonBright ? `The Moon is up and ${Math.round(night.moonlit * 100)}% lit, so expect fewer.` : 'No bright Moon to spoil it.'}
        {shower.parent && <> They are dust from <Parent shower={shower} />.</>}
      </p>
      {canJump && <button onClick={() => { seekClock(night.at); revealView(); }} className="mt-1 text-[#00D4FF] hover:underline">Jump to that night</button>}
    </div>
  );
}

export function MeteorShowers({ observer }: { observer: ObserverLocation }) {
  const { showMeteors } = useView();
  const active = activeShowers(getSimDate());
  return (
    <>
      <div className="flex items-baseline justify-between mt-3 mb-1">
        <h3 className="text-muted-foreground caps">Meteor showers</h3>
        <button onClick={() => setView({ showMeteors: !showMeteors })} aria-pressed={showMeteors} className="text-micro text-[#00D4FF] hover:underline caps phone:text-tiny phone:py-2">
          {showMeteors ? 'Hide in the sky' : 'Show in the sky'}
        </button>
      </div>
      {active.length === 0
        ? <p className="text-muted-foreground">None is active tonight.</p>
        : <ul className="space-y-0.5 text-micro">{active.map(shower => <Active key={shower.id} shower={shower} observer={observer} />)}</ul>}
      <NextOne observer={observer} />
      <p className="text-micro text-muted-foreground mt-1.5 leading-snug">
        Dates, directions and rates: <a href="https://www.imo.net/resources/calendar/" target="_blank" rel="noopener noreferrer" className="text-[#00D4FF] hover:underline">International Meteor Organization</a>.
      </p>
    </>
  );
}

/** Whether simulated meteors cross the sky on the screen, which has to be said there. */
export function useMeteorsShown(): boolean {
  const { showMeteors, reducedMotion } = useView();
  const observer = useObserver();
  return showMeteors && !reducedMotion && observer !== null && isSkyDark(observer.lat, observer.lon, getSimDate());
}

/** Says over the night sky that its meteors are not live. */
export function MeteorCaption() {
  if (!useMeteorsShown()) return null;
  return (
    <p className="absolute left-1/2 md:left-[calc(50%+9.4rem)] -translate-x-1/2 bottom-24 z-20 pointer-events-none whitespace-nowrap rounded bg-black/50 px-2 py-0.5 font-mono text-micro text-[#a9d2ff]">
      Meteors: simulated, and far more often than in the real sky
    </p>
  );
}
