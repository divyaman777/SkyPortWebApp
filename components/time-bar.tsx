'use client';

/** Controls the shared simulation clock: speed, pause, scrubbing, back to now. */

import { useEffect, useState, useSyncExternalStore } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import {
  CLOCK_RATES, getClockSnapshot, getSimDate, resetClockToNow, seekClock, setClockPaused, setClockRate, subscribeClock,
} from '@/lib/sim-clock';

const REFRESH_MS = 200;
export const SCRUB_HOURS = 24;
const MINUTE_MS = 60000;

export function describeOffset(minutes: number): string {
  const total = Math.abs(Math.round(minutes));
  if (total === 0) return 'NOW';
  const sign = minutes < 0 ? '−' : '+';
  const [days, hours, mins] = [Math.floor(total / 1440), Math.floor((total % 1440) / 60), total % 60];
  if (days > 0) return `${sign}${days}d ${hours}h`;
  return hours > 0 ? `${sign}${hours}h ${mins}m` : `${sign}${mins}m`;
}

export function TimeBar() {
  const clock = useSyncExternalStore(subscribeClock, getClockSnapshot, getClockSnapshot);
  const [date, setDate] = useState(getSimDate);

  useEffect(() => {
    const interval = setInterval(() => setDate(getSimDate()), REFRESH_MS);
    return () => clearInterval(interval);
  }, []);

  const [day, time] = date.toISOString().slice(0, 19).split('T');
  const offsetMinutes = clock.live ? 0 : (date.getTime() - Date.now()) / MINUTE_MS;
  const change = (action: () => void) => () => {
    action();
    setDate(getSimDate());
  };

  return (
    <div
      role="group"
      aria-label="Time controls"
      className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 glass-panel rounded px-2.5 py-1.5 font-mono text-xs w-max max-w-[calc(100%-1rem)]"
    >
      <div className="flex items-center gap-2 sm:gap-3">
        {!clock.replaying && (
          <button
            onClick={change(() => setClockPaused(!clock.paused))}
            aria-label={clock.paused ? 'Resume time' : 'Pause time'}
            title={clock.paused ? 'Resume (space)' : 'Pause (space)'}
            className="p-1 text-[#00FF41] hover:text-white transition-colors"
          >
            {clock.paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          </button>
        )}

        <div className="whitespace-nowrap leading-tight" suppressHydrationWarning>
          <span className="hidden sm:inline text-muted-foreground mr-2">{day}</span>
          <span className="font-vt323 text-base text-[#00D4FF] glow-cyan">{time}</span>
          <span className="text-muted-foreground ml-1">UTC</span>
        </div>

        {clock.replaying ? (
          <span className="text-[#448AFF] whitespace-nowrap">MISSION REPLAY</span>
        ) : (
          <>
            <div className="flex items-center rounded border border-[rgba(0,255,65,0.2)] overflow-hidden" role="group" aria-label="Speed">
              {CLOCK_RATES.map(rate => {
                const isActive = clock.rate === rate && !clock.paused;
                return (
                  <button
                    key={rate}
                    onClick={change(() => setClockRate(rate))}
                    aria-pressed={isActive}
                    className={`px-1.5 sm:px-2 py-1 transition-colors ${
                      isActive ? 'bg-[rgba(0,255,65,0.2)] text-[#00FF41]' : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {rate}×
                  </button>
                );
              })}
            </div>
            <button
              onClick={change(resetClockToNow)}
              disabled={clock.live}
              aria-label="Back to the current time"
              title="Back to now"
              className={`flex items-center gap-1 whitespace-nowrap transition-colors ${
                clock.live ? 'text-[#00FF41]' : 'text-[#FFB300] hover:text-white'
              }`}
            >
              {clock.live
                ? <span className="w-1.5 h-1.5 rounded-full bg-[#00FF41] animate-pulse" />
                : <RotateCcw className="w-3 h-3" />}
              {clock.live ? 'LIVE' : describeOffset(offsetMinutes)}
            </button>
          </>
        )}
      </div>

      {!clock.replaying && (
        <input
          type="range"
          aria-label="Move through time, 24 hours either way"
          aria-valuetext={describeOffset(offsetMinutes)}
          min={-SCRUB_HOURS * 60}
          max={SCRUB_HOURS * 60}
          step={1}
          value={Math.max(-SCRUB_HOURS * 60, Math.min(SCRUB_HOURS * 60, Math.round(offsetMinutes)))}
          onChange={e => {
            seekClock(new Date(Date.now() + Number(e.target.value) * MINUTE_MS));
            setDate(getSimDate());
          }}
          className="time-scrubber block w-full mt-1"
        />
      )}
    </div>
  );
}
