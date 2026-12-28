'use client';

/** All the numbers of the flight: a table, the events, the curve and the map. */

import { useRef, useState, type FunctionComponent, type RefObject } from 'react';
import { missionClock } from '@/lib/starship/captions';
import type { Shot } from '@/lib/starship/director';
import type { Stage } from '@/lib/starship/flight';
import { boardAt, countdownWords, eventsAround, ROW_COUNT } from '@/lib/starship/readout-words';
import type { Readouts } from '@/lib/starship/readouts';
import { STAGE_NAME } from './drawing';
import { FlightCurve } from './flight-curve';
import { FlightMap } from './flight-map';
import { FITS_ALL, FITS_EVENTS, useReadings, useScreen, write } from './use-data-display';
import { BOOSTER_ENGINES, litEngines, SHIP_ENGINES, type EngineRing } from './vehicles';

export const RINGS: Record<Stage, EngineRing[]> = { booster: BOOSTER_ENGINES, ship: SHIP_ENGINES };

interface PartProps { shot: RefObject<Shot | null>; readouts: Readouts }

/** The stage that the film is about at this moment. */
const stageInView = ({ take }: Shot): Stage => (['orbit', 're-entry', 'ship-catch'].includes(take.chapter) ? 'ship' : 'booster');

function burningByRing(stage: Stage, engines: number): number[] {
  const lit = litEngines(RINGS[stage], engines);
  let first = 0;
  return RINGS[stage].map(({ count }) => lit.slice(first, first += count).filter(Boolean).length);
}

function Numbers({ shot, readouts }: PartProps) {
  const title = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLDListElement>(null);
  const note = useRef<HTMLParagraphElement>(null);
  useReadings(shot, now => {
    const stage = stageInView(now);
    const board = boardAt(readouts, stage, now.mission, burningByRing(stage, now[stage].engines));
    write(title.current!, now.isStacked ? 'Starship' : STAGE_NAME[stage]);
    write(note.current!, board.note);
    board.rows.forEach(({ label, value, unit }, k) => {
      const [name, number, measure] = list.current!.children[k].children;
      write(name, label);
      write(number, value);
      write(measure, unit ?? '');
      (measure as HTMLElement).hidden = unit === null;
    });
  });
  return (
    <section className="flight-part flight-table">
      <h2 ref={title} />
      <dl ref={list}>{Array.from({ length: ROW_COUNT }, (_, k) => <div key={k}><dt /><dd /><dd /></div>)}</dl>
      <p ref={note} />
    </section>
  );
}

const EVENTS_SHOWN = 5;

/** The last event, and those that come, with a countdown to the next. */
export function Events({ shot, readouts }: PartProps) {
  const list = useRef<HTMLOListElement>(null);
  useReadings(shot, ({ mission }) => {
    eventsAround(mission, readouts.flight.data.times, EVENTS_SHOWN).forEach(({ name, at, state }, k) => {
      const row = list.current!.children[k] as HTMLElement;
      if (row.dataset.state !== state) row.dataset.state = state;
      write(row.children[0], name);
      write(row.children[1], state === 'next' ? `in ${countdownWords(at - mission)}` : missionClock(at));
    });
  });
  return (
    <section className="flight-part flight-events" aria-label="Events of the flight">
      <ol ref={list}>{Array.from({ length: EVENTS_SHOWN }, (_, k) => <li key={k}><span /> <span /></li>)}</ol>
    </section>
  );
}

interface Page { name: string; Content: FunctionComponent<PartProps> }
const PAGES: Page[] = [{ name: 'Numbers', Content: Numbers }, { name: 'Curve', Content: FlightCurve }, { name: 'Map', Content: FlightMap }];
const EVENTS_PAGE: Page = { name: 'Events', Content: Events };

/** One part at a time, where there is no room for all of them. */
function Pages(props: PartProps) {
  const pages = useScreen(FITS_EVENTS) ? PAGES : [...PAGES, EVENTS_PAGE];
  const [chosen, setChosen] = useState(PAGES[0]);
  const { name: open, Content } = pages.includes(chosen) ? chosen : pages[0];
  return (
    <>
      <div className="flight-pages" role="group" aria-label="Choose what to see">
        {pages.map(page => <button key={page.name} aria-pressed={page.name === open} onClick={() => setChosen(page)}>{page.name}</button>)}
      </div>
      <Content {...props} />
    </>
  );
}

export function FlightData(props: PartProps) {
  const fitsAll = useScreen(FITS_ALL);
  return (
    <div className="flight-data" role="region" aria-label="Flight data">
      {fitsAll ? PAGES.map(({ name, Content }) => <Content key={name} {...props} />) : <Pages {...props} />}
    </div>
  );
}
