'use client';

/** Height and speed over time: the whole curve, the part already flown, and where it is now. */

import { useMemo, type RefObject } from 'react';
import type { Shot } from '@/lib/starship/director';
import type { FlightEvent, Stage } from '@/lib/starship/flight';
import { legAt, type Leg } from '@/lib/starship/readout-words';
import type { Readouts } from '@/lib/starship/readouts';
import { AHEAD, Drawing, drawDot, INK, STAGE_INK, STAGE_NAME, type Paper } from './drawing';

interface Stretch { stage: Stage; from: FlightEvent | number; to: FlightEvent }
interface Plan {
  from: number;
  to: number;
  stretches: Stretch[];
  /** Kilometres and km/h: the top of each strip, and its lines. */
  height: { top: number; lines: number[] };
  speed: { top: number; lines: number[] };
  events: [FlightEvent, string][];
  /** Where the names of the lines stand: seconds and kilometres. */
  names: [Stage, seconds: number, km: number][];
  clock: [seconds: number, words: string][];
}

const [MINUTE, HOUR] = [60, 3600];
const SPEED = { top: 30_000, lines: [10_000, 20_000] };
const PLANS: Record<Leg, Plan> = {
  ascent: {
    from: 0, to: 510,
    stretches: [{ stage: 'booster', from: 0, to: 'boosterCatch' }, { stage: 'ship', from: 'hotStaging', to: 'seco' }],
    height: { top: 190, lines: [75, 150] }, speed: SPEED,
    events: [['maxQ', 'Max Q'], ['hotStaging', 'Staging'], ['boosterCatch', 'Catch'], ['seco', 'Cutoff']],
    names: [['booster', 232, 46], ['ship', 262, 160]],
    clock: [[0, '0'], [2 * MINUTE, '2'], [4 * MINUTE, '4'], [6 * MINUTE, '6'], [8 * MINUTE, '8 min']],
  },
  orbit: {
    from: 0, to: 81_600,
    stretches: [{ stage: 'ship', from: 0, to: 'shipCatch' }],
    height: { top: 320, lines: [150, 300] }, speed: SPEED,
    events: [['deployStart', 'Satellites out'], ['deorbitStart', 'Deorbit burn']], names: [],
    clock: [[0, '0'], [6 * HOUR, '6'], [12 * HOUR, '12'], [18 * HOUR, '18 h']],
  },
  entry: {
    from: 79_500, to: 81_190,
    stretches: [{ stage: 'ship', from: 79_500, to: 'shipCatch' }],
    height: { top: 120, lines: [50, 100] }, speed: SPEED,
    events: [['entry', 'Entry'], ['shipCatch', 'Catch']], names: [],
    clock: [[22 * HOUR + 10 * MINUTE, '22:10'], [22 * HOUR + 20 * MINUTE, '22:20'], [22 * HOUR + 30 * MINUTE, '22:30']],
  },
};

const POINTS = 260;
interface Curve { stage: Stage; time: number[]; height: number[]; speed: number[] }

function curvesOf(readouts: Readouts, { stretches }: Plan): Curve[] {
  const { times } = readouts.flight.data;
  return stretches.map(({ stage, from, to }) => {
    const [start, end] = [typeof from === 'number' ? from : times[from], times[to]];
    const time = Array.from({ length: POINTS }, (_, k) => start + ((end - start) * k) / (POINTS - 1));
    const motions = time.map(moment => readouts.motionOf(stage, moment));
    return { stage, time, height: motions.map(({ height }) => height / 1000), speed: motions.map(({ speed }) => speed * 3.6) };
  });
}

const EVENTS_ROW = 14;
const CLOCK_ROW = 15;
const TITLE_ROW = 18;
const NEAR_THE_EDGE = 34;
const SCALE_COLUMN = 38; // room for the numbers beside the strips

interface Strip { key: 'height' | 'speed'; title: string; top: number; bottom: number }

function drawPlan({ pen, width: fullWidth, height }: Paper, { plan, curves }: { plan: Plan; curves: Curve[] }, { mission }: Shot, times: Record<FlightEvent, number>): void {
  const width = fullWidth - SCALE_COLUMN;
  const toX = (time: number) => ((time - plan.from) / (plan.to - plan.from)) * width;
  const room = (height - EVENTS_ROW - CLOCK_ROW - 2 * TITLE_ROW) / 2;
  const strips: Strip[] = [
    { key: 'height', title: 'Height, km', top: EVENTS_ROW + TITLE_ROW, bottom: EVENTS_ROW + TITLE_ROW + room },
    { key: 'speed', title: 'Speed, km/h', top: height - CLOCK_ROW - room, bottom: height - CLOCK_ROW },
  ];
  const now = Math.min(Math.max(mission, plan.from), plan.to);
  pen.fillStyle = INK.text;
  for (const [event, words] of plan.events) {
    const x = toX(times[event]);
    pen.textAlign = x < NEAR_THE_EDGE ? 'left' : x > width * 0.6 ? 'right' : 'center';
    pen.fillText(words, x < NEAR_THE_EDGE ? 0 : x, 6);
    pen.fillStyle = INK.grid;
    pen.fillRect(Math.round(x), EVENTS_ROW, 1, height - EVENTS_ROW - CLOCK_ROW);
    pen.fillStyle = INK.text;
  }
  for (const [time, words] of plan.clock) {
    pen.textAlign = time === plan.from ? 'left' : 'center';
    pen.fillText(words, toX(time), height - 5);
  }
  for (const { key, title, top, bottom } of strips) {
    const toY = (value: number) => bottom - (value / plan[key].top) * (bottom - top);
    pen.fillStyle = INK.grid;
    for (const line of [0, ...plan[key].lines]) pen.fillRect(0, Math.round(toY(line)), width, 1);
    pen.fillStyle = INK.text;
    pen.textAlign = 'right';
    for (const line of plan[key].lines) pen.fillText(line.toLocaleString('en-US'), fullWidth, toY(line));
    pen.textAlign = 'left';
    pen.fillText(title, 0, top - 7);
    pen.textAlign = 'center';
    if (key === 'height') for (const [stage, time, km] of plan.names) pen.fillText(STAGE_NAME[stage], toX(time), toY(km));
    const trace = ({ stage, time, [key]: values }: Curve) => {
      pen.beginPath();
      values.forEach((value, k) => pen.lineTo(toX(time[k]), toY(value)));
      Object.assign(pen, { strokeStyle: STAGE_INK[stage], lineWidth: 1.5 });
      pen.stroke();
    };
    pen.globalAlpha = AHEAD;
    curves.forEach(trace);
    pen.globalAlpha = 1;
    pen.save();
    pen.beginPath();
    pen.rect(0, 0, toX(now), height);
    pen.clip();
    curves.forEach(trace);
    pen.restore();
    for (const { stage, time, [key]: values } of curves) {
      const next = time.findIndex(moment => moment >= now);
      if (next < 0 || now < time[0]) continue;
      const before = Math.max(0, next - 1);
      const share = next === before ? 0 : (now - time[before]) / (time[next] - time[before]);
      drawDot(pen, toX(now), toY(values[before] + (values[next] - values[before]) * share), STAGE_INK[stage]);
    }
  }
}

export function FlightCurve({ shot, readouts }: { shot: RefObject<Shot | null>; readouts: Readouts }) {
  const { times } = readouts.flight.data;
  const plans = useMemo(() => {
    const ready = new Map<Leg, { plan: Plan; curves: Curve[] }>();
    return (leg: Leg) => {
      if (!ready.has(leg)) ready.set(leg, { plan: PLANS[leg], curves: curvesOf(readouts, PLANS[leg]) });
      return ready.get(leg)!;
    };
  }, [readouts]);
  return (
    <Drawing shot={shot} className="flight-curve" name="Curves of height and speed over the time of the flight" draw={(paper, now) => drawPlan(paper, plans(legAt(now.mission, times)), now, times)} />
  );
}
