'use client';

/** Time on a phone: a small clock on the view, and all its controls in a sheet of their own. */

import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { closeOverlay, openOverlay } from '@/lib/phone/phone-store';
import { CLOCK_RATES, getClockSnapshot, getSimDate, resetClockToNow, seekClock, setClockPaused, setClockRate, subscribeClock } from '@/lib/sim-clock';
import {
  EARLIEST, getSolarTime, LATEST, resetSolarToNow, seekSolar, setSolarPaused, setSolarRate, SOLAR_RATES, useSolarClock,
} from '@/lib/solar/solar-clock';
import { describeOffset, SCRUB_HOURS } from '../time-bar';
import { CloseButton, Segments, SheetTitle } from './controls';
import { Sheet } from './sheet';

const MINUTE_MS = 60_000;

const timeOf = (date: Date) => date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
const dayOf = (date: Date, timeZone?: string) => date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric', timeZone });

/** The time of a clock, read this often, and at once after `change`. */
function useTime(read: () => number, everyMs: number): [number, (action: () => void) => () => void] {
  const [ms, setMs] = useState(read);
  useEffect(() => {
    const interval = setInterval(() => setMs(read()), everyMs);
    return () => clearInterval(interval);
  }, [read, everyMs]);
  return [ms, action => () => {
    action();
    setMs(read());
  }];
}
const earthTime = () => getSimDate().getTime();
const useEarthClock = () => useSyncExternalStore(subscribeClock, getClockSnapshot, getClockSnapshot);

// ─── On the view ─────────────────────────────────────────────

function Pill({ state, children }: { state: 'live' | 'elsewhere' | 'paused'; children: ReactNode }) {
  return (
    <button onClick={() => openOverlay('time')} aria-label="Time controls" className="phone-float px-4">
      {state === 'live' && <span className="w-2 h-2 rounded-full bg-[#00FF41] motion-safe:animate-pulse" />}
      {state === 'paused' && <Pause className="w-[15px] h-[15px] text-[#FFB300]" fill="currentColor" />}
      <span className={`phone-digits ${state === 'live' ? '' : 'text-[#FFC94D]'}`}>{children}</span>
    </button>
  );
}

export function EarthClockPill() {
  const clock = useEarthClock();
  const [ms] = useTime(earthTime, 500);
  if (clock.replaying) return null; // the mission has a clock of its own
  const state = clock.live ? 'live' : clock.paused ? 'paused' : 'elsewhere';
  return <Pill state={state}>{clock.live ? timeOf(new Date(ms)) : describeOffset((ms - Date.now()) / MINUTE_MS)}</Pill>;
}

export function SolarClockPill() {
  const clock = useSolarClock();
  const [ms] = useTime(getSolarTime, 200);
  const state = clock.live ? 'live' : clock.paused ? 'paused' : 'elsewhere';
  return <Pill state={state}>{dayOf(new Date(ms), clock.live ? undefined : 'UTC')}</Pill>;
}

// ─── The controls ────────────────────────────────────────────

function ClockSheet({ note, isLive, onNow, children }: { note: string; isLive: boolean; onNow: () => void; children: ReactNode }) {
  return (
    <Sheet
      label="Time controls" rests="content" isModal isAboutView onClose={closeOverlay}
      head={<SheetTitle title="Time" note={note}><CloseButton onClick={closeOverlay} /></SheetTitle>}
    >
      <div className="space-y-4">
        {children}
        <button onClick={onNow} disabled={isLive} className="phone-main-button" data-quiet={isLive}>
          {isLive ? <><span className="w-2 h-2 rounded-full bg-[#00FF41]" /> Live, as it is right now</> : <><RotateCcw className="w-[18px] h-[18px]" /> Back to now</>}
        </button>
      </div>
    </Sheet>
  );
}

function PlayButton({ isPaused, onClick }: { isPaused: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} aria-label={isPaused ? 'Resume time' : 'Pause time'} className="phone-round !w-14 !h-14 !bg-white/[0.14]">
      {isPaused ? <Play className="!w-6 !h-6" fill="currentColor" /> : <Pause className="!w-6 !h-6" fill="currentColor" />}
    </button>
  );
}

function BigTime({ time, day }: { time: string; day: string }) {
  return (
    <div className="flex-1 min-w-0">
      <div className="phone-digits text-[34px] leading-none font-semibold">{time}</div>
      <div className="mt-1.5 text-[14px] text-muted-foreground">{day}</div>
    </div>
  );
}

export function EarthClockSheet() {
  const clock = useEarthClock();
  const [ms, change] = useTime(earthTime, 200);
  const date = new Date(ms);
  const offset = clock.live ? 0 : (ms - Date.now()) / MINUTE_MS;
  const limit = SCRUB_HOURS * 60;
  return (
    <ClockSheet note="Every satellite moves with this clock" isLive={clock.live} onNow={change(resetClockToNow)}>
      <div className="flex items-center gap-4">
        <BigTime time={date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' })} day={`${dayOf(date)} · ${date.toISOString().slice(11, 16)} UTC`} />
        <PlayButton isPaused={clock.paused} onClick={change(() => setClockPaused(!clock.paused))} />
      </div>
      <Segments
        label="Speed" value={clock.paused ? null : clock.rate} onChoose={rate => change(() => setClockRate(rate))()}
        options={CLOCK_RATES.map(rate => ({ value: rate as number, label: `${rate}×` }))}
      />
      <div>
        <input
          type="range" aria-label="Move through time, 24 hours either way" aria-valuetext={describeOffset(offset)}
          min={-limit} max={limit} step={1} value={Math.max(-limit, Math.min(limit, Math.round(offset)))}
          onChange={e => change(() => seekClock(new Date(Date.now() + Number(e.target.value) * MINUTE_MS)))()}
          className="time-scrubber block w-full"
        />
        <div className="flex justify-between text-[13px] text-muted-foreground"><span>−24 h</span><span className="phone-digits text-foreground">{describeOffset(offset)}</span><span>+24 h</span></div>
      </div>
    </ClockSheet>
  );
}

const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function SolarClockSheet() {
  const clock = useSolarClock();
  const [ms, change] = useTime(getSolarTime, 100);
  const date = new Date(ms);
  return (
    <ClockSheet note="Worlds and spacecraft are where they were, or will be" isLive={clock.live} onNow={change(resetSolarToNow)}>
      <div className="flex items-center gap-4">
        <BigTime time={dayOf(date, 'UTC')} day={`${date.toISOString().slice(11, 16)} UTC`} />
        <PlayButton isPaused={clock.paused} onClick={change(() => setSolarPaused(!clock.paused))} />
      </div>
      <Segments
        label="Speed" value={clock.paused ? null : clock.rate} onChoose={rate => change(() => setSolarRate(rate))()}
        options={SOLAR_RATES.map(({ rate, label }) => ({ value: rate as number, label }))}
      />
      <label className="phone-group phone-row justify-between">
        Go to a date
        <input
          type="date" value={isoDay(ms)} min={isoDay(EARLIEST)} max={isoDay(LATEST)}
          onChange={e => {
            const wanted = Date.parse(`${e.target.value}T12:00:00Z`);
            if (wanted >= EARLIEST && wanted <= LATEST) change(() => { seekSolar(wanted); setSolarPaused(true); })();
          }}
          className="phone-digits h-10 bg-transparent text-[16px] text-[#00D4FF] text-right outline-none [color-scheme:dark]"
        />
      </label>
    </ClockSheet>
  );
}
