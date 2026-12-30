'use client';

/**
 * What people see first: the real Earth, what this site is and two ways in.
 * The app loads behind it. Someone who has been here before, or who follows a
 * link, sees only the Earth until the globe is ready.
 */

import { useEffect, useState, type MouseEvent } from 'react';
import { useLingering } from '@/hooks/use-lingering';
import { trackStart } from '@/lib/analytics';
import { START_PAGE_HASH, VISITED_KEY } from '@/lib/start/arrival';
import { allowSound } from '@/lib/ride/ride-sound';
import { getStart, leaveStart, LOADING_STEPS, useStart, type LoadingStep, type StartChoice, type StartState } from '@/lib/start/start-store';
import { useView } from '@/lib/view-store';
import { useWorld } from '@/lib/world-store';
import { StartPicture } from './start-picture';

const FADE_MS = 600; // as .start-fade in globals.css
/** Also what a button does if someone is quicker than the code: then it is a plain link. */
const GLOBE_HASH = '#globe';

function rememberVisit(): void {
  try {
    localStorage.setItem(VISITED_KEY, '1');
  } catch {
    // private browsing: they will see the start page again
  }
}

function clearHash(): void {
  const { pathname, search, hash } = window.location;
  if (hash !== GLOBE_HASH && hash !== START_PAGE_HASH) return;
  // Straight from the prototype, or Google Analytics counts another page view
  History.prototype.replaceState.call(window.history, window.history.state, '', pathname + search);
}

function choose(choice: StartChoice): void {
  if (!getStart().isWelcoming) return;
  leaveStart(choice);
  trackStart(choice);
  clearHash();
}

const STEP_NAMES: Record<LoadingStep, string> = {
  picture: 'Loading the Earth',
  globe: 'Loading the 3D globe',
  satellites: 'Loading the satellites',
};

function statusOf({ loaded, satelliteCount, isWelcoming, arrival, destination }: StartState): string {
  if (!isWelcoming && arrival === 'link') return destination ? `Opening ${destination}` : 'Opening your link';
  const pending = LOADING_STEPS.find(step => !loaded[step]);
  return pending ? STEP_NAMES[pending] : `${satelliteCount?.toLocaleString('en-US')} satellites, live positions`;
}

function UtcClock() {
  const [time, setTime] = useState('');
  useEffect(() => {
    const tick = () => setTime(new Date().toISOString().slice(11, 19));
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, []);
  return <span className="tabular-nums text-sm text-[#b9c6d3]">{time && `${time} UTC`}</span>;
}

function LoadingStatus({ start }: { start: StartState }) {
  const finished = LOADING_STEPS.filter(step => start.loaded[step]).length;
  const isFinished = finished === LOADING_STEPS.length;
  return (
    <>
      <p role="status" className="start-status">
        {isFinished && <span aria-hidden="true" className="inline-block w-2 h-2 mr-2 rounded-full bg-[#00FF41] shadow-[0_0_10px_#00FF41]" />}
        {statusOf(start)}
      </p>
      <div aria-hidden="true" className={`start-bar start-fade ${isFinished ? 'opacity-0' : ''}`}>
        <div style={{ transform: `scaleX(${finished / LOADING_STEPS.length})` }} />
      </div>
    </>
  );
}

function Welcome() {
  const chooseInstead = (choice: StartChoice) => (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return; // they want it in a new tab
    e.preventDefault();
    if (choice === 'ride') allowSound(); // its music starts later, but browsers want a tap
    choose(choice);
  };
  return (
    <div className="start-words">
      <h1>Every satellite above you, live.</h1>
      <p className="start-lead">
        Thousands of active satellites around the real Earth, with day and night as they are this minute.
        Then fly on to the Moon, Mars and beyond.
      </p>
      <div className="start-buttons">
        <a href="?open=ride" onClick={chooseInstead('ride')} className="start-main bg-[#00FF41] text-[#021206] hover:bg-[#5cff85]">Take me to space</a>
        <a href="?view=sky" onClick={chooseInstead('sky')} className="border border-white/30 bg-[#03050a]/40 text-[#e8eef5] hover:bg-white/10">What&rsquo;s above me?</a>
        <a href={GLOBE_HASH} onClick={chooseInstead('globe')} className="border border-white/30 bg-[#03050a]/40 text-[#e8eef5] hover:bg-white/10">Explore Earth</a>
      </div>
      <p className="start-free">Free. No sign-up. <a href="/iss">Space station over your city</a></p>
    </div>
  );
}

export function StartPage() {
  const start = useStart();
  const isOnEarth = useWorld() === 'earth';
  const { earthStyle } = useView();
  const { isWelcoming, loaded } = start;
  const isWaiting = !loaded.globe && isOnEarth;
  const isWelcomeMounted = useLingering(isWelcoming, FADE_MS);
  const isPictureMounted = useLingering(isWaiting, FADE_MS);

  useEffect(() => {
    if (window.location.hash === GLOBE_HASH) choose('globe');
  }, []);
  useEffect(() => {
    if (!isWelcoming && start.arrival !== 'link') rememberVisit();
  }, [isWelcoming, start.arrival]);

  useEffect(() => {
    if (!isWelcoming) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') choose('globe'); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isWelcoming]);

  return (
    <>
      {isPictureMounted && (
        <div className={`start-page fixed inset-0 z-[60] bg-black start-fade ${isWaiting ? '' : 'opacity-0 pointer-events-none'}`} onPointerDown={() => choose('globe')}>
          {earthStyle === 'real' && <StartPicture />}
        </div>
      )}
      {(isWelcomeMounted || isPictureMounted) && (
        <div className={`start-page fixed inset-0 z-[61] pointer-events-none start-fade ${isWelcoming || isWaiting ? '' : 'opacity-0'}`}>
          {isWelcomeMounted && (
            <div inert={!isWelcoming} className={`start-welcome start-fade ${isWelcoming ? '' : 'opacity-0'}`}>
              <Welcome />
            </div>
          )}
          <header className="start-header">
            <span className="text-xl font-extrabold tracking-[0.06em]"><span className="text-[#00FF41]">SKY</span><span className="text-[#00D4FF]">PORT</span></span>
            <UtcClock />
          </header>
          <LoadingStatus start={start} />
        </div>
      )}
    </>
  );
}
