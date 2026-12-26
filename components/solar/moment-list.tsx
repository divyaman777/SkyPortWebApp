'use client';

import { getBody } from '@/lib/solar/bodies';
import { MOMENTS, type Moment } from '@/lib/solar/moments';
import { seekSolar, setSolarPaused } from '@/lib/solar/solar-clock';
import { visitBody } from '@/lib/solar/solar-store';

const formatDay = (time: string) =>
  new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/** Stops the clock there; pressing play runs it on. */
function goTo({ time, minutesBefore = 0, bodyId }: Moment): void {
  seekSolar(Date.parse(time) - minutesBefore * 60_000);
  setSolarPaused(true);
  visitBody(bodyId);
}

export function MomentList({ onPicked }: { onPicked: () => void }) {
  return (
    <ul className="overflow-y-auto p-1">
      {MOMENTS.map(moment => (
        <li key={moment.id}>
          <button
            onClick={() => { goTo(moment); onPicked(); }}
            className="w-full flex items-start gap-3 text-left text-xs px-2 py-2 rounded hover:bg-white/10 transition-colors"
          >
            <span className="w-[5.6rem] flex-shrink-0 text-[#00D4FF] tabular-nums">{formatDay(moment.time)}</span>
            <span style={{ color: getBody(moment.bodyId)?.color }}>{moment.title}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
