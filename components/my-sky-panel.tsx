'use client';

/** Companion to the "My Sky" view: where you are, and what passes over next. */

import { useEffect, useMemo, useState } from 'react';
import { LocateFixed, X } from 'lucide-react';
import { chooseObserver, isValidLocation, locateDevice, useObserver, type ObserverLocation } from '@/lib/observer-location';
import { predictPasses, type PassPrediction } from '@/lib/satellite-engine';
import { getSimDate, seekClock } from '@/lib/sim-clock';
import { setView } from '@/lib/view-store';

const TRACKED = [
  { name: 'ISS', noradId: 25544 },
  { name: 'TIANGONG', noradId: 48274 },
  { name: 'HUBBLE', noradId: 20580 },
];
const HOURS_AHEAD = 36;
const MIN_ELEVATION = 10; // lower passes hide behind buildings and haze
const MAX_ROWS = 8;
const TICK_MS = 1000;
const REFRESH_MS = 10 * 60 * 1000; // of simulated time
const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const compass = (azimuth: number) => COMPASS[Math.round(azimuth / 45) % 8];

interface NamedPass extends PassPrediction {
  name: string;
}

function upcomingPasses(observer: ObserverLocation, from: Date): NamedPass[] {
  return TRACKED
    .flatMap(({ name, noradId }) =>
      predictPasses(noradId, observer.lat, observer.lon, { from, hours: HOURS_AHEAD, minElevation: MIN_ELEVATION })
        .map(pass => ({ ...pass, name })))
    .sort((a, b) => a.start.getTime() - b.start.getTime())
    .slice(0, MAX_ROWS);
}

const formatTime = (date: Date) =>
  date.toLocaleString(undefined, { weekday: 'short', hour: '2-digit', minute: '2-digit' });

const currentSlot = () => Math.floor(getSimDate().getTime() / REFRESH_MS);

export function MySkyPanel() {
  const observer = useObserver();
  const [timeSlot, setTimeSlot] = useState(currentSlot);
  useEffect(() => {
    const interval = setInterval(() => setTimeSlot(currentSlot()), TICK_MS);
    return () => clearInterval(interval);
  }, []);
  const passes = useMemo(() => (observer ? upcomingPasses(observer, getSimDate()) : []), [observer, timeSlot]);

  return (
    <section
      aria-label="My sky"
      className="absolute top-14 left-3 z-30 w-72 max-w-[calc(100%-1.5rem)] max-h-[calc(100%-9rem)] max-md:max-h-[42%] overflow-y-auto glass-panel rounded p-3 font-mono text-[11px] scan-reveal"
    >
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-[#00D4FF]">MY_SKY</h2>
        <button onClick={() => setView({ cameraMode: 'globe' })} aria-label="Leave my sky" className="text-muted-foreground hover:text-foreground">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <LocationPicker observer={observer} />

      {observer && (
        <>
          <h3 className="text-muted-foreground mt-3 mb-1.5">NEXT PASSES <span className="text-[10px]">(your local time)</span></h3>
          {passes.length === 0 && <p className="text-muted-foreground">None above {MIN_ELEVATION}° in the next {HOURS_AHEAD} hours.</p>}
          <ul className="space-y-1">
            {passes.map(pass => (
              <li key={`${pass.name}-${pass.start.getTime()}`}>
                <button
                  onClick={() => seekClock(pass.start)}
                  title="Jump to the start of this pass"
                  className="w-full text-left px-1.5 py-1 rounded hover:bg-[rgba(0,255,65,0.08)]"
                >
                  <span className="flex justify-between">
                    <span className="text-foreground">{pass.name}</span>
                    <span className="text-[#00D4FF]">{formatTime(pass.start)}</span>
                  </span>
                  <span className="flex justify-between text-[10px] text-muted-foreground">
                    <span>{compass(pass.startAzimuth)} → {compass(pass.endAzimuth)}, up to {Math.round(pass.maxElevation)}°</span>
                    <span className={pass.visible ? 'text-[#FFB300]' : ''}>
                      {pass.visible ? '★ visible' : 'not visible'}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <p className="text-[10px] text-muted-foreground mt-2 leading-snug">
            ★ The satellite is sunlit while your sky is dark, so you can see it without a telescope if it is clear.
            Tap a pass to jump to it.
          </p>
        </>
      )}
    </section>
  );
}

function LocationPicker({ observer }: { observer: ObserverLocation | null }) {
  const [text, setText] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  const applyText = () => {
    const [lat, lon] = text.split(/[,\s]+/).map(Number);
    if (!isValidLocation(lat, lon)) {
      setMessage('Enter latitude, longitude. For example: 51.5, -0.1');
      return;
    }
    setMessage(null);
    chooseObserver({ lat, lon });
  };
  const askDevice = () => {
    setMessage('Waiting for your device…');
    locateDevice().then(
      () => setMessage(null),
      () => setMessage('Your device did not share its location. You can type it instead.'),
    );
  };

  return (
    <div className="space-y-1.5">
      <p className="text-foreground">
        {observer
          ? <>{observer.city ? `${observer.city} · ` : ''}{Math.abs(observer.lat).toFixed(2)}°{observer.lat >= 0 ? 'N' : 'S'} {Math.abs(observer.lon).toFixed(2)}°{observer.lon >= 0 ? 'E' : 'W'}</>
          : 'Where are you? Your sky needs a location.'}
      </p>
      <div className="flex gap-1.5">
        <form onSubmit={e => { e.preventDefault(); applyText(); }} className="flex-1 min-w-0">
          <input
            value={text}
            onChange={e => setText(e.target.value)}
            aria-label="Latitude, longitude"
            placeholder="lat, lon"
            className="w-full bg-[rgba(0,0,0,0.4)] border border-[rgba(0,255,65,0.2)] rounded px-2 py-1 text-[#00D4FF] placeholder:text-muted-foreground"
          />
        </form>
        <button
          onClick={askDevice}
          className="flex items-center gap-1 px-2 py-1 rounded border border-[rgba(0,255,65,0.3)] text-[#00FF41] hover:bg-[rgba(0,255,65,0.1)]"
        >
          <LocateFixed className="w-3 h-3" /> GPS
        </button>
      </div>
      {message && <p role="status" className="text-[#FFB300] text-[10px]">{message}</p>}
      <p className="text-[10px] text-muted-foreground">A location you set here stays on this device.</p>
    </div>
  );
}
