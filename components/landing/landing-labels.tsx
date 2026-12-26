'use client';

/** Names of what landed at a place, and a compass. */

import { setLandingView, getLandingView, useLandingView } from '@/lib/landing/landing-store';
import { Compass } from '../sites/compass';
import { LabelBoard } from '../sites/label-board';
import type { LandedItem } from './landed-stage';

export const newLandingLabelBoard = (): LabelBoard<LandedItem> => new LabelBoard(({ key }) => (key === getLandingView().craftId ? 0 : 1));

export function LandingLabels({ board, items }: { board: LabelBoard<LandedItem>; items: readonly LandedItem[] }) {
  const { showLabels, flight } = useLandingView();
  return (
    <div className="absolute inset-0 overflow-hidden [contain:strict] pointer-events-none font-mono">
      {showLabels && items.map(({ key, name, file }) => (
        <button
          key={key}
          ref={board.register(key)}
          onClick={() => setLandingView({ craftId: key, isPanelOpen: true, flight: flight + 1 })}
          title={`Look at ${name}`}
          style={{ visibility: 'hidden' }}
          className="absolute left-0 top-0 pointer-events-auto whitespace-nowrap text-[11px] px-1.5 py-0.5 rounded text-[#7dffb0] bg-black/45 hover:bg-black/75 will-change-transform after:absolute after:left-1/2 after:top-full after:h-2.5 after:w-px after:bg-current after:opacity-60"
        >
          {file ? '' : '◦ '}{name}
        </button>
      ))}
      <Compass ref={board.registerCompass} />
    </div>
  );
}
