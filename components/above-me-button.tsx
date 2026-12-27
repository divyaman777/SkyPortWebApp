'use client';

/** The first thing to do on the site: see what is overhead. Shown on the plain globe. */

import { useSyncExternalStore } from 'react';
import { Telescope } from 'lucide-react';
import { useObserver } from '@/lib/observer-location';
import { getClockSnapshot, subscribeClock } from '@/lib/sim-clock';
import type { SkySurvey } from '@/lib/sky-watch';

export function AboveMeButton({ survey, onClick }: { survey: SkySurvey | null; onClick: () => void }) {
  const observer = useObserver();
  const clock = useSyncExternalStore(subscribeClock, getClockSnapshot, getClockSnapshot);
  const isCounted = survey?.isComplete && clock.live;

  return (
    <button
      onClick={onClick}
      className="flex items-center gap-3 min-w-0 glass-panel rounded-lg px-4 py-2.5 font-mono text-left !border-[rgba(0,255,65,0.55)] hover:!bg-[rgba(0,60,20,0.9)] transition-colors animate-in"
    >
      <Telescope className="w-5 h-5 text-[#FFB300] flex-shrink-0" />
      <span className="min-w-0">
        <span className="block text-sm font-bold text-[#00FF41] glow-green">What is above me now?</span>
        <span className="block text-[11px] text-muted-foreground truncate [@media(max-height:500px)]:hidden">
          {isCounted
            ? <><span className="text-[#00D4FF]">{survey.total.toLocaleString('en-US')}</span> satellites are over {observer?.city ?? 'you'} right now</>
            : 'Look up from where you are'}
        </span>
      </span>
    </button>
  );
}
