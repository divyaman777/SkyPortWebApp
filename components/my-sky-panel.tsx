'use client';

/** Companion to the "My Sky" view: what is above you, and what passes over next. */

import { useMemo, useSyncExternalStore } from 'react';
import { Image as ImageIcon, Telescope, X } from 'lucide-react';
import { LocationPicker } from '@/components/location-picker';
import { MeteorShowers } from '@/components/meteor-showers';
import { PassAlerts } from '@/components/pass-alerts';
import { ShareButton } from '@/components/share-button';
import { useObserver, type ObserverLocation } from '@/lib/observer-location';
import { revealView } from '@/lib/phone/phone-store';
import { openPoint } from '@/lib/point/point-store';
import type { Satellite } from '@/lib/satellite-data';
import { isSkyDark, MIN_VIEWING_ELEVATION } from '@/lib/satellite-engine';
import { getClockSnapshot, getSimDate, seekClock, subscribeClock } from '@/lib/sim-clock';
import { brightOrbits, compass, nextVisiblePass, upcomingPasses, visibleNow, type SkySurvey } from '@/lib/sky-watch';
import { setTonightOpen } from '@/lib/tonight/tonight-store';
import { setView } from '@/lib/view-store';

const HOURS_AHEAD = 36;
const DAYS_AHEAD = 5; // for the next one that can be seen; orbits are not known well for longer
const MAX_ROWS = 8;
// Of simulated time. The next sighting has to be replaced soon after it is over
const PASSES_REFRESH_MS = 10 * 60 * 1000;
const SIGHTING_REFRESH_MS = 60 * 1000;

const formatTime = (date: Date) =>
  date.toLocaleString(undefined, { weekday: 'short', hour: '2-digit', minute: '2-digit' });

interface MySkyPanelProps {
  /** Null while the location is unknown. Renewed every second, which keeps the panel current. */
  survey: SkySurvey | null;
  onSatelliteSelect: (satellite: Satellite) => void;
  getLink: () => string;
}

export function MySkyPanel({ survey, onSatelliteSelect, getLink }: MySkyPanelProps) {
  const observer = useObserver();
  return (
    <section
      aria-label="My sky"
      className="absolute top-14 left-3 z-30 w-72 max-w-[calc(100%-1.5rem)] max-h-[calc(100%-9rem)] max-md:max-h-[46%] overflow-y-auto glass-panel rounded p-3 font-mono text-tiny scan-reveal"
    >
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-[#00D4FF]">MY_SKY</h2>
        <div className="flex items-center gap-3">
          <ShareButton title="My sky" getLink={getLink} />
          <button onClick={() => setView({ cameraMode: 'globe' })} aria-label="Leave my sky" className="text-muted-foreground hover:text-foreground">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <LocationPicker />

      <button
        onClick={() => setTonightOpen(true)}
        className="flex items-center justify-center gap-2 w-full mt-3 px-3 py-2 rounded bg-[#00FF41] hover:bg-[#5cff85] text-[12px] font-bold text-[#021206] transition-colors"
      >
        <ImageIcon className="w-4 h-4" aria-hidden /> Picture of my sky tonight
      </button>
      <button
        onClick={openPoint}
        className="flex items-center justify-center gap-2 w-full mt-2 px-3 py-2 rounded border border-[rgba(0,212,255,0.55)] hover:bg-[rgba(0,212,255,0.12)] text-[12px] font-bold text-[#5fe0ff] transition-colors"
      >
        <Telescope className="w-4 h-4" aria-hidden /> Point your phone at the sky
      </button>

      {observer && (
        <>
          {survey && <AboveYou observer={observer} survey={survey} onSatelliteSelect={onSatelliteSelect} />}
          <Passes observer={observer} />
          <MeteorShowers observer={observer} />
        </>
      )}
    </section>
  );
}

/** Numbers the stretches of simulated time, so that passes are only searched for once in each. */
const timeSlot = (lengthMs: number) => Math.floor(getSimDate().getTime() / lengthMs);

interface AboveYouProps {
  observer: ObserverLocation;
  survey: SkySurvey;
  onSatelliteSelect: (satellite: Satellite) => void;
}

function AboveYou({ observer, survey, onSatelliteSelect }: AboveYouProps) {
  const clock = useSyncExternalStore(subscribeClock, getClockSnapshot, getClockSnapshot);
  const count = <span className="text-[#00FF41] font-vt323 text-base glow-green">{survey.total.toLocaleString('en-US')}</span>;
  return (
    <>
      <h3 className="text-muted-foreground uppercase mt-3 mb-1">{clock.live ? 'Above you now' : `Above you, ${formatTime(getSimDate())}`}</h3>
      <p className="text-foreground leading-snug mb-2">
        {survey.isComplete
          ? <>{count} satellites are over your horizon: {survey.starlinks.toLocaleString('en-US')} Starlinks and {(survey.total - survey.starlinks).toLocaleString('en-US')} others.</>
          : <>{count} of the best-known satellites {survey.total === 1 ? 'is' : 'are'} over your horizon.</>}
      </p>
      <p className="rounded border border-[rgba(255,179,0,0.4)] bg-[rgba(255,179,0,0.06)] px-2 py-1.5 leading-snug text-foreground">
        <span className="text-[#FFB300]">★ </span><Sightings observer={observer} />
      </p>
      <div className="mt-2"><Highlights survey={survey} onSatelliteSelect={onSatelliteSelect} /></div>
    </>
  );
}

/** The best known of the satellites overhead. */
export function Highlights({ survey, onSatelliteSelect }: Omit<AboveYouProps, 'observer'>) {
  return (
      <ul className="space-y-0.5">
        {survey.highlights.map(satellite => (
          <li key={satellite.noradId}>
            <button
              onClick={() => onSatelliteSelect(satellite.open())}
              title="Fly to this satellite"
              className="w-full text-left px-1.5 py-1 phone:py-2.5 rounded hover:bg-[rgba(0,255,65,0.08)]"
            >
              <span className="flex justify-between gap-2">
                <span className="text-foreground truncate">{satellite.name}</span>
                <span className="text-[#00D4FF] whitespace-nowrap">{compass(satellite.azimuth)}, {Math.round(satellite.elevation)}° up</span>
              </span>
              <span className="flex justify-between gap-2 text-micro text-muted-foreground">
                <span className="truncate">{satellite.type}</span>
                <span className="whitespace-nowrap">{Math.round(satellite.distanceKm).toLocaleString('en-US')} km away</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
  );
}

/** What can be seen without a telescope, now or next. */
export function Sightings({ observer }: { observer: ObserverLocation }) {
  const now = getSimDate();
  const slot = timeSlot(SIGHTING_REFRESH_MS);
  const orbits = brightOrbits();
  const next = useMemo(() => nextVisiblePass(observer, getSimDate(), DAYS_AHEAD), [observer, slot, orbits]);
  const sightings = visibleNow(observer, now);

  const nextText = next?.firstSeen
    ? `Next one you can see: ${next.name}, ${formatTime(next.firstSeen.at)}. Look ${compass(next.firstSeen.azimuth)}, ${Math.round(next.firstSeen.elevation)}° up.`
    : `No bright satellite can be seen from here in the next ${DAYS_AHEAD} days.`;
  return sightings.length > 0
    ? sightings.map(({ name, azimuth, elevation }) => `Look up! ${name} is in the sky now: ${compass(azimuth)}, ${Math.round(elevation)}° up.`).join(' ')
    : `${isSkyDark(observer.lat, observer.lon, now) ? '' : 'It is too light to see satellites now. '}${nextText}`;
}

export function Passes({ observer }: { observer: ObserverLocation }) {
  const slot = timeSlot(PASSES_REFRESH_MS);
  const orbits = brightOrbits();
  const passes = useMemo(() => upcomingPasses(observer, getSimDate(), HOURS_AHEAD).slice(0, MAX_ROWS), [observer, slot, orbits]);

  return (
    <>
      <h3 className="text-muted-foreground mt-3 mb-1.5"><span className="caps">Next passes</span> <span className="text-micro">(your device&apos;s time)</span></h3>
      <PassAlerts />
      {passes.length === 0 && (
        <p className="text-muted-foreground mt-2">
          {orbits ? `None above ${MIN_VIEWING_ELEVATION}° in the next ${HOURS_AHEAD} hours.` : 'Waiting for the orbits…'}
        </p>
      )}
      <ul className="space-y-1 mt-2">
        {passes.map(pass => (
          <li key={`${pass.name}-${pass.start.getTime()}`}>
            <button
              onClick={() => { seekClock(pass.start); revealView(); }}
              title="Jump to the start of this pass"
              className="w-full text-left px-1.5 py-1 phone:py-2.5 rounded hover:bg-[rgba(0,255,65,0.08)]"
            >
              <span className="flex justify-between">
                <span className="text-foreground">{pass.name}</span>
                <span className="text-[#00D4FF]">{formatTime(pass.start)}</span>
              </span>
              <span className="flex justify-between text-micro text-muted-foreground">
                <span>{compass(pass.startAzimuth)} → {compass(pass.endAzimuth)}, up to {Math.round(pass.maxElevation)}°</span>
                <span className={pass.firstSeen ? 'text-[#FFB300]' : ''}>
                  {pass.firstSeen ? '★ visible' : 'not visible'}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="text-micro text-muted-foreground mt-2 leading-snug">
        ★ The satellite is sunlit while your sky is dark, so you can see it without a telescope if it is clear.
        A fist at arm&apos;s length covers about 10°. Tap a pass to jump to it.
      </p>
      <a href="/iss" className="inline-block mt-2 py-1 phone:py-2.5 text-[#5fe0ff] underline underline-offset-2">The space station over your city: 10 days ahead</a>
    </>
  );
}
