'use client';

/** The clock, and speed, height, engines and tanks of both stages, as on the picture of a launch broadcast; beside it all other data. */

import { useMemo, useRef, type RefObject } from 'react';
import { missionClock } from '@/lib/starship/captions';
import type { Shot } from '@/lib/starship/director';
import type { Flight, Stage } from '@/lib/starship/flight';
import { heightWords, roughWords, speedWords } from '@/lib/starship/readout-words';
import { Readouts, type Tanks } from '@/lib/starship/readouts';
import { STAGE_NAME } from './drawing';
import { Events, FlightData, RINGS } from './flight-data';
import { FITS_EVENTS, useReadings, useScreen, write } from './use-data-display';
import { litEngines, type EngineRing } from './vehicles';

/** Radius of the picture of all engines, metres. */
const HULL = 4.7;
const STANDS_AT = 11.6; // metres: on the mount the display reads zero
const LOOK_BACK = 30; // seconds that the booster stays on the display after its catch

const dotsOf = (rings: EngineRing[]) => rings.flatMap(({ count, radius, start, exit }) =>
  Array.from({ length: count }, (_, k) => {
    const heading = ((start + (360 * k) / count) * Math.PI) / 180;
    return { x: Math.sin(heading) * radius, y: -Math.cos(heading) * radius, r: exit * 0.86 };
  }));
const DOTS: Record<Stage, ReturnType<typeof dotsOf>> = { booster: dotsOf(RINGS.booster), ship: dotsOf(RINGS.ship) };

const TANKS: { key: keyof Tanks; name: string; label: string }[] = [
  { key: 'oxygen', name: 'LOX', label: 'Liquid oxygen' }, { key: 'methane', name: 'CH4', label: 'Liquid methane' },
];

function StageRow({ stage, row }: { stage: Stage; row: RefObject<HTMLDivElement | null> }) {
  return (
    <div ref={row} className="flight-stage" data-stage={stage}>
      <svg viewBox={`${-HULL} ${-HULL} ${2 * HULL} ${2 * HULL}`} role="img">
        <circle r={HULL - 0.1} />
        {DOTS[stage].map(({ x, y, r }, k) => <circle key={k} className="flight-engine" cx={x} cy={y} r={r} />)}
      </svg>
      <p className="flight-name">{STAGE_NAME[stage]}</p>
      <p className="flight-numbers"><b data-value="speed" /> <span>km/h</span></p>
      <p className="flight-numbers"><b data-value="height" /> <span data-value="height-unit" /></p>
      <dl className="flight-tanks">
        {TANKS.map(({ key, name, label }) => <div key={key} data-tank={key}><dt aria-label={label}>{name}</dt><dd aria-hidden><i /></dd><dd /></div>)}
      </dl>
    </div>
  );
}

function fillRow(row: HTMLElement, shot: Shot, stage: Stage, readouts: Readouts): void {
  const { mission, isStacked } = shot;
  const part = (name: string) => row.querySelector(`[data-value="${name}"]`)!;
  const height = heightWords(stage === 'booster' ? shot.boosterHeight - STANDS_AT : shot.shipHeight);
  write(part('speed'), speedWords(readouts.motionOf(stage, mission).speed));
  write(part('height'), height.value);
  write(part('height-unit'), height.unit);
  write(row.querySelector('.flight-name')!, isStacked ? 'Starship' : STAGE_NAME[stage]);
  const { engines } = shot[stage];
  if (row.dataset.engines !== String(engines)) {
    row.dataset.engines = String(engines);
    const lit = litEngines(RINGS[stage], engines);
    row.querySelectorAll('.flight-engine').forEach((dot, k) => dot.classList.toggle('is-lit', lit[k]));
    row.querySelector('svg')!.setAttribute('aria-label', `${engines} of ${lit.length} engines burn`);
  }
  const [left, full] = [readouts.tanksAt(stage, mission), readouts.tanksAt(stage, 0)!];
  for (const { key } of TANKS) {
    const [, bar, words] = row.querySelector(`[data-tank="${key}"]`)!.children;
    write(words, left ? `≈ ${roughWords(left[key])} t` : '—');
    (bar.firstChild as HTMLElement).style.transform = `scaleX(${left ? Math.min(1, left[key] / full[key]) : 0})`;
  }
}

interface TelemetryProps { shot: RefObject<Shot | null>; flight: Flight; isOpen: boolean }

export function Telemetry({ shot, flight, isOpen }: TelemetryProps) {
  const readouts = useMemo(() => new Readouts(flight), [flight]);
  const fitsEvents = useScreen(FITS_EVENTS);
  const clock = useRef<HTMLSpanElement>(null);
  const [booster, ship] = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)];
  useReadings(shot, now => {
    write(clock.current!, missionClock(now.mission));
    booster.current!.hidden = now.mission > flight.data.times.boosterCatch + LOOK_BACK;
    ship.current!.hidden = now.isStacked;
    if (!booster.current!.hidden) fillRow(booster.current!, now, 'booster', readouts);
    if (!ship.current!.hidden) fillRow(ship.current!, now, 'ship', readouts);
  });
  return (
    <div className="flight-display" data-open={isOpen}>
      <div className="flight-telemetry">
        <span ref={clock} className="flight-clock" />
        <small>Simulation with computed values</small>
        <StageRow stage="booster" row={booster} />
        <StageRow stage="ship" row={ship} />
        {isOpen && fitsEvents && <Events shot={shot} readouts={readouts} />}
      </div>
      {isOpen && <FlightData shot={shot} readouts={readouts} />}
    </div>
  );
}
