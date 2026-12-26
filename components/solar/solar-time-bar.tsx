'use client';

/** Time in the solar system: from real time to a month per second, and any date from 1950 to 2079. */

import { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import {
  EARLIEST, getSolarTime, LATEST, resetSolarToNow, seekSolar, setSolarPaused, setSolarRate, SOLAR_RATES, useSolarClock,
} from '@/lib/solar/solar-clock';

const REFRESH_MS = 100;
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function SolarTimeBar() {
  const clock = useSolarClock();
  const [now, setNow] = useState(getSolarTime);
  useEffect(() => {
    const interval = setInterval(() => setNow(getSolarTime()), REFRESH_MS);
    return () => clearInterval(interval);
  }, []);
  const change = (action: () => void) => () => {
    action();
    setNow(getSolarTime());
  };

  return (
    <div
      role="group"
      aria-label="Time controls"
      className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 glass-panel rounded px-2.5 py-1.5 font-mono text-xs w-max max-w-[calc(100%-1rem)] flex flex-wrap justify-center items-center gap-x-3 gap-y-1.5"
    >
      <button
        onClick={change(() => setSolarPaused(!clock.paused))}
        aria-label={clock.paused ? 'Resume time' : 'Pause time'}
        className="p-1 text-[#00FF41] hover:text-white transition-colors"
      >
        {clock.paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
      </button>
      <input
        type="date"
        aria-label="Go to a date"
        value={isoDay(now)}
        min={isoDay(EARLIEST)}
        max={isoDay(LATEST)}
        onChange={e => {
          const ms = Date.parse(`${e.target.value}T12:00:00Z`);
          if (ms >= EARLIEST && ms <= LATEST) change(() => { seekSolar(ms); setSolarPaused(true); })();
        }}
        className="bg-transparent font-vt323 text-base text-[#00D4FF] [color-scheme:dark] w-[8.6rem]"
      />
      <div className="flex items-center rounded border border-[rgba(0,255,65,0.2)] overflow-hidden" role="group" aria-label="Speed">
        {SOLAR_RATES.map(({ rate, label, name }) => {
          const isActive = clock.rate === rate && !clock.paused;
          return (
            <button
              key={rate}
              onClick={change(() => setSolarRate(rate))}
              aria-pressed={isActive}
              title={name}
              className={`px-1.5 sm:px-2 py-1 transition-colors ${isActive ? 'bg-[rgba(0,255,65,0.2)] text-[#00FF41]' : 'text-muted-foreground hover:text-foreground'}`}
            >
              {label}
            </button>
          );
        })}
      </div>
      <button
        onClick={change(resetSolarToNow)}
        disabled={clock.live}
        aria-label="Back to the current time"
        className={`flex items-center gap-1 whitespace-nowrap transition-colors ${clock.live ? 'text-[#00FF41]' : 'text-[#FFB300] hover:text-white'}`}
      >
        {clock.live ? <span className="w-1.5 h-1.5 rounded-full bg-[#00FF41] animate-pulse" /> : <RotateCcw className="w-3 h-3" />}
        {clock.live ? 'LIVE' : 'NOW'}
      </button>
    </div>
  );
}
