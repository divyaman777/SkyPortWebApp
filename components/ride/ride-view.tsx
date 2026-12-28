'use client';

/** "Take me to space": the ride with everything around it, from the choice of the city to the way home. */

import { useEffect, useMemo, useRef, useState } from 'react';
import { preconnect } from 'react-dom';
import { Share2, X } from 'lucide-react';
import { CitySearch } from '@/components/share/city-search';
import { useStudio } from '@/components/share/use-studio';
import { stationAt, useRidePlan } from '@/hooks/use-ride-plan';
import { trackRide } from '@/lib/analytics';
import { formatDistance, KM_PER_LIGHT_YEAR } from '@/lib/distance-words';
import { stillAt, writeCaptions, type RideFacts } from '@/lib/ride/captions';
import { NEBULA_ID, type Director } from '@/lib/ride/director';
import { cloudDay, PHOTO_HOST } from '@/lib/ride/ground-loader';
import { RidePlayer, usePlayer } from '@/lib/ride/ride-player';
import { allowSound, followRide, prepareMusic, rememberSound, stopSound, wantsSound } from '@/lib/ride/ride-sound';
import { wantsToStart } from '@/lib/ride/ride-store';
import { getDeepSkyObject } from '@/lib/solar/deep-sky';
import { setTonightOpen } from '@/lib/tonight/tonight-store';
import { useView } from '@/lib/view-store';
import { openWorld } from '@/lib/world-store';
import { Captions, Controls, DistanceFromHome, useEachFrame } from './ride-overlay';
import { RideScene, type RideStage } from './ride-scene';
import { RideShare } from './ride-share';

const SKIP_SECONDS = 5;

const leave = (): void => openWorld('earth');

function factsOf({ plan, stage }: Director): RideFacts {
  return {
    plan,
    stationSpeedKmh: (stationAt(plan.meeting.at)?.velocity ?? 7.66) * 3600,
    moonKm: stage.moon.length(),
    saturnKm: stage.saturn.length(),
    nebulaLightYears: getDeepSkyObject(NEBULA_ID)!.distance,
    cloudDay: cloudDay(),
  };
}

function useSound(player: RidePlayer) {
  const [hasSound, setHasSound] = useState(wantsSound);
  useEachFrame(() => {
    const { isPlaying, isWaiting } = player.getState();
    followRide(player.time, hasSound && isPlaying && !isWaiting);
  });
  useEffect(() => {
    prepareMusic();
    // Nothing is drawn behind another tab, so the ride stands still there
    const onHide = () => { if (document.hidden) followRide(player.time, false); };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      stopSound();
    };
  }, [player]);
  const toggle = () => {
    rememberSound(!hasSound);
    if (!hasSound) allowSound();
    setHasSound(!hasSound);
  };
  return { hasSound, toggle };
}

export default function RideView() {
  preconnect(PHOTO_HOST, { crossOrigin: 'anonymous' });
  const { city, plan, hasFailed, setCity, retry } = useRidePlan();
  const player = useMemo(() => new RidePlayer(), []);
  const { isPlaying, isOver } = usePlayer(player);
  const { reducedMotion } = useView();
  const [hasStarted, setHasStarted] = useState(wantsToStart);
  const [isPicking, setIsPicking] = useState(false);
  const [progress, setProgress] = useState(0);
  const [director, setDirector] = useState<Director | null>(null);
  const [sharing, setSharing] = useState<{ snappedAt: number | null } | null>(null);
  const { studio, onStage, openStage, closeStage } = useStudio<RideStage>();
  const sound = useSound(player);
  const isReady = director !== null && director.plan === plan;
  const facts = useMemo(() => director && factsOf(director), [director]);
  const captions = useMemo(() => (facts ? writeCaptions(facts) : []), [facts]);
  const isFlying = hasStarted && isReady;
  const isSharing = sharing !== null;

  useEffect(() => {
    // The camera rests on one view for each caption
    player.viewAt = reducedMotion && captions.length > 0 ? time => stillAt(captions, time) : null;
  }, [player, reducedMotion, captions]);

  // Departs as soon as someone has asked for it and everything is there
  const hasDeparted = useRef(false);
  useEffect(() => {
    if (!isFlying || hasDeparted.current || isPicking) return;
    hasDeparted.current = true;
    trackRide('depart');
    player.play();
  }, [isFlying, isPicking, player]);
  useEffect(() => { if (isOver) trackRide('arrive'); }, [isOver]);

  const start = () => {
    allowSound();
    setHasStarted(true);
  };
  const pickCity = (picked: Parameters<typeof setCity>[0]) => {
    hasDeparted.current = false;
    player.pause();
    player.seek(0);
    player.readyUntil = 0;
    setDirector(null);
    setProgress(0);
    setCity(picked);
    setIsPicking(false);
  };

  // ── Sharing ──
  const pausedAt = useRef({ time: 0, isOver: false });
  const share = (snappedAt: number | null) => {
    pausedAt.current = { time: player.time, isOver };
    player.pause();
    setSharing({ snappedAt });
  };
  const endSharing = () => {
    closeStage();
    player.time = pausedAt.current.time;
    setSharing(null);
  };

  useEffect(() => {
    if (isSharing) return; // the studio has its own keys
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') leave();
      if (!isFlying || (e.target instanceof HTMLElement && e.target.closest('button, input'))) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (player.getState().isPlaying) player.pause();
        else player.play();
      }
      if (e.key === 'ArrowRight') player.seek(player.time + SKIP_SECONDS);
      if (e.key === 'ArrowLeft') player.seek(player.time - SKIP_SECONDS);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFlying, isSharing, player]);

  return (
    <div className="ride" data-playing={isPlaying}>
      {plan && (
        <div className={`ride-picture ${isReady ? 'is-ready' : ''}`}>
          <RideScene
            key={`${plan.city.lat},${plan.city.lon}`}
            plan={plan}
            stationAt={stationAt}
            player={player}
            onProgress={setProgress}
            onReady={setDirector}
            studio={studio}
            onStage={onStage}
          />
        </div>
      )}
      {isFlying && !isOver && !isPicking && (
        <>
          <DistanceFromHome director={director} player={player} />
          <Captions captions={captions} player={player} />
          <Controls player={player} hasSound={sound.hasSound} onSoundToggle={sound.toggle} onPhoto={() => share(player.shownTime)} onClose={leave} />
        </>
      )}
      {(!isFlying || isPicking) && (
        <section className="ride-boarding" aria-label="Take me to space">
          <picture className="ride-poster">
            <source media="(max-aspect-ratio: 1/1)" srcSet="/textures/ride/boarding-tall.webp" />
            <img src="/textures/ride/boarding-wide.webp" alt="" />
          </picture>
          <h1>Take me to space</h1>
          <p>From your city past the space station, the Moon and Saturn into a nebula, and home again. 100 seconds, with the real land, the real sky and the real station.</p>
          {isPicking ? <CitySearch label="Start from another city" onPick={pickCity} onCancel={() => setIsPicking(false)} /> : (
            <p className="ride-from">
              {city ? <>Starting from <strong>{city.name}</strong>, {city.place} <button onClick={() => setIsPicking(true)}>Change</button></> : 'Finding a city near you…'}
            </p>
          )}
          {hasFailed && !isPicking && (
            <p className="ride-problem" role="alert">The orbit of the space station did not load. Check your connection. <button onClick={retry}>Try again</button></p>
          )}
          {!hasStarted && !hasFailed && !isPicking && <button className="ride-start" onClick={start}>Start the ride</button>}
          {hasStarted && !hasFailed && !isPicking && (
            <div className="ride-loading" role="status">
              <div><div style={{ transform: `scaleX(${plan ? 0.08 + 0.92 * progress : 0.03})` }} /></div>
              <span>{plan ? `Loading the land around ${plan.city.name}` : 'Waiting for the space station’s orbit'}</span>
            </div>
          )}
          <button className="ride-round ride-close" onClick={leave} aria-label="Back to the globe"><X aria-hidden /></button>
          <RideCredits />
        </section>
      )}
      {isOver && facts && (
        <section className="ride-boarding ride-end" aria-label="The ride is over">
          <h1>Welcome home</h1>
          <p>You went {formatDistance(facts.nebulaLightYears * KM_PER_LIGHT_YEAR)} from {facts.plan.city.name} and back in 100 seconds. Light needs {(facts.nebulaLightYears * 2).toLocaleString('en-US')} years for that.</p>
          <div className="ride-next">
            <button className="ride-start" onClick={() => share(null)}><Share2 aria-hidden /> Share your ride</button>
            <button onClick={() => { leave(); setTonightOpen(true); }}>My sky tonight</button>
            <button onClick={() => player.play()}>Ride again</button>
            <button onClick={leave}>Explore the Earth</button>
          </div>
          <button className="ride-round ride-close" onClick={leave} aria-label="Back to the globe"><X aria-hidden /></button>
          <RideCredits />
        </section>
      )}
      {sharing && facts && <RideShare facts={facts} openStage={openStage} snappedAt={sharing.snappedAt} onClose={endSharing} />}
    </div>
  );
}

const RideCredits = () => (
  <p className="ride-credits">
    Land: <a href="https://cloudless.eox.at" target="_blank" rel="noopener noreferrer">EOxCloudless</a>{' by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016 & 2017).'}
    {' '}Heights: Terrain Tiles. Clouds: NASA GIBS. Moon: NASA LRO, JAXA Kaguya. Saturn’s radio sound: University of Iowa.
  </p>
);
