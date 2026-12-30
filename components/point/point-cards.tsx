/** What the sky finder says: what is in the middle, what to look for, and what is wrong with the compass. */

import { Globe2, LocateFixed, Orbit } from 'lucide-react';
import { directionWords } from '@/lib/sky-words';
import { MEANINGS } from '@/lib/point/constellations';
import type { FinderNews } from './finder';

interface AimCardProps { news: FinderNews; onShowSatellite: (noradId: number) => void; onVisit: (planet: string) => void }

export function AimCard({ news: { finding, goal, constellation, isFree }, onShowSatellite, onVisit }: AimCardProps) {
  if (goal?.note && (!finding || goal.isFound && finding.id !== goal.id)) {
    return (
      <section className="point-card" aria-live="polite">
        <h2>{goal.name}</h2>
        <p>{goal.note}.{!isFree && !goal.isFound && ' Follow the arrow.'}</p>
      </section>
    );
  }
  if (!finding) {
    return (
      <section className="point-card is-empty" aria-live="polite">
        {constellation && <p className="point-kind">{MEANINGS[constellation]}</p>}
        <h2>{constellation ?? 'The ground'}</h2>
        <p>{constellation ? 'Put the ring on a star or anything else to see what it is.' : 'Lift your phone up to the sky.'}</p>
      </section>
    );
  }
  const { id, title, kind, facts, eye, noradId } = finding;
  const isWorld = id === 'moon' || id === 'sun' || id.startsWith('planet-');
  return (
    <section className="point-card" aria-live="polite">
      <div className="point-title">
        <div>
          <p className="point-kind">{kind}</p>
          <h2>{title}</h2>
        </div>
        {noradId !== null && <button onClick={() => onShowSatellite(noradId)} aria-label={`See ${title} on the globe`}><Globe2 aria-hidden /> Globe</button>}
        {isWorld && <button onClick={() => onVisit(title)} aria-label={`Fly to ${title}`}><Orbit aria-hidden /> Visit</button>}
      </div>
      <p className="point-facts">{facts.map(fact => <span key={fact.replace(/[\d.,]+/g, '#')}>{fact}</span>)}</p>
      {eye && <p className={`point-eye ${eye.isVisible ? 'is-visible' : ''}`}>{eye.text}</p>}
    </section>
  );
}

/** "Looking north-east, 30° up" */
export const Heading = ({ news: { azimuth, elevation } }: { news: FinderNews }) => (
  <p className="point-heading">{directionWords(azimuth)}<span>{elevation >= 0 ? `${elevation}° up` : `${-elevation}° down`}</span></p>
);

export function GoalChips({ news: { choices, goal }, onLookFor }: { news: FinderNews; onLookFor: (id: string | null) => void }) {
  return (
    <div className="point-chips" role="group" aria-label="Lead me to">
      {choices.map(({ id, name, isUp }) => (
        <button key={id} aria-pressed={goal?.id === id} data-down={!isUp} onClick={() => onLookFor(goal?.id === id ? null : id)}>{name}</button>
      ))}
    </div>
  );
}

interface LineUpProps { name: string | null; hasCamera: boolean; onReset: () => void; onDone: () => void }

/** Phone compasses are often some degrees off: magnets in cases, cars and houses. */
export function LineUp({ name, hasCamera, onReset, onDone }: LineUpProps) {
  return (
    <section className="point-card">
      <h2>Line it up</h2>
      <p>{name
        ? <>Hold your phone in front of the real {name}. Then slide the sky sideways with a finger until the drawn {name} {hasCamera ? 'covers the one in the picture' : 'is in the same place'}.</>
        : 'Nothing bright enough is up right now to line up with. Try again when you can see the Moon or a bright star.'}</p>
      <div className="point-buttons">
        <button onClick={onDone} className="is-main">Done</button>
        <button onClick={onReset}>Start over</button>
      </div>
    </section>
  );
}

interface CompassProps { news: FinderNews; hasSensors: boolean; canBePointed: boolean; isCameraRefused: boolean; onCameraForgiven: () => void; onFollow: () => void }

export function Compass({ news: { compass, isFree }, hasSensors, canBePointed, isCameraRefused, onCameraForgiven, onFollow }: CompassProps) {
  if (isCameraRefused) {
    return <p className="point-notice" role="alert">The camera is not allowed for this page. The drawn sky works without it. <button onClick={onCameraForgiven}>OK</button></p>;
  }
  if (canBePointed && !hasSensors) {
    return <p className="point-notice" role="status">Your phone did not say how it is held. Open this page again and tap Allow, or drag the sky with a finger.</p>;
  }
  if (compass === 'lost') {
    return (
      <div className="point-flat" role="status">
        <i aria-hidden />
        <p>Hold your phone flat for a moment, like a map. It is looking for north.</p>
      </div>
    );
  }
  if (hasSensors && compass !== 'none' && isFree) return <button className="point-follow" onClick={onFollow}><LocateFixed aria-hidden /> Follow my phone</button>;
  if (compass === 'unsure') return <p className="point-notice" role="status">The compass is unsure. Wave your phone in a figure of eight, away from metal.</p>;
  return null;
}
