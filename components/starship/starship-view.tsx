'use client';

/** SpaceX's Starship Flight 16 as a film that the visitor can walk around in: start screen, controls and end. */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { preconnect } from 'react-dom';
import { ChartSpline, Share2, X } from 'lucide-react';
import { useStudio } from '@/components/share/use-studio';
import { trackStarship } from '@/lib/analytics';
import { PHOTO_HOST } from '@/lib/ride/ground-loader';
import { usePlayer } from '@/lib/ride/ride-player';
import { rememberSound, wantsSound } from '@/lib/sound-consent';
import { CAPTIONS, stillAt } from '@/lib/starship/captions';
import { newLook, type CameraChoice, type Shot } from '@/lib/starship/director';
import { chapterAt, CHAPTERS, lightAt } from '@/lib/starship/film';
import { loadFlight, type Flight } from '@/lib/starship/flight';
import { FlightSound, SILENCE } from '@/lib/starship/flight-sound';
import { boomReachesPad, loudnessAt } from '@/lib/starship/loudness';
import { plasmaAt } from '@/lib/starship/motions';
import { newFlightPlayer, type FlightPlayer } from '@/lib/starship/player';
import { wantsLaunch } from '@/lib/starship/starship-store';
import { useView } from '@/lib/view-store';
import { openWorld } from '@/lib/world-store';
import { Captions, Controls, useEachFrame, type FilmGuide } from '../ride/ride-overlay';
import { CameraMenu, ChapterMenu, useLookAround } from './flight-controls';
import { FlightShare, type Snapshot } from './flight-share';
import { loadSiteParts, type SiteParts } from './site';
import { StarshipScene, type Pilot, type StarshipStage } from './starship-scene';
import { Telemetry } from './telemetry';
import { useDataDisplay } from './use-data-display';

const SKIP_SECONDS = 5;
const GUIDE: FilmGuide = { label: 'Place in the flight', marks: CHAPTERS.slice(1).map(({ from }) => from), nameAt: time => chapterAt(time).name };
const PARTS = 3; // that are loaded before anything can be drawn; the scene itself is the last step

const leave = (): void => openWorld('earth');

interface Loaded { flight: Flight; site: SiteParts }

/** The path, the land and the pad. */
function useParts() {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [share, setShare] = useState(0);
  const [hasFailed, setHasFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let isGone = false;
    const step = () => { if (!isGone) setShare(now => now + 1 / (PARTS + 1)); };
    setShare(0);
    setHasFailed(false);
    Promise.all([loadFlight().finally(step), loadSiteParts(step)])
      .then(([flight, site]) => { if (!isGone) setLoaded({ flight, site }); })
      .catch(error => {
        console.warn('[SKYPORT] Starship did not load:', error);
        if (!isGone) setHasFailed(true);
      });
    return () => { isGone = true; };
  }, [attempt]);
  useEffect(() => () => loaded?.site.pad.dispose(), [loaded]);
  return { loaded, share, hasFailed, retry: () => setAttempt(now => now + 1) };
}

/** The roar follows the picture; the two bangs come once, when the booster is slower than sound again. */
function useFlightSound(player: FlightPlayer, flight: Flight | null, latest: { current: Shot | null }) {
  const [hasSound, setHasSound] = useState(wantsSound);
  const sound = useMemo(() => new FlightSound(), []);
  const loudness = useMemo(() => ({ ...SILENCE }), []);
  const boomAt = useMemo(() => flight && boomReachesPad(flight, 'booster', flight.data.times.boosterLandingBurn - 60, flight.data.times.boosterCatch), [flight]);
  const lastMission = useRef(0);
  useEachFrame(() => {
    const { isPlaying, isWaiting, isOver } = player.getState();
    const shot = latest.current;
    if (!flight || !shot) return;
    const isHeard = hasSound && isPlaying && !isWaiting && !isOver && !document.hidden;
    sound.follow(loudnessAt(shot, flight, plasmaAt(shot.mission, flight.data.times), loudness), isHeard);
    const [before, now] = [lastMission.current, shot.mission];
    if (isHeard && boomAt && before < boomAt && now >= boomAt && now - before < 1 && shot.isOnSite) sound.boom(0.9);
    lastMission.current = now;
  });
  useEffect(() => {
    const onHide = () => { if (document.hidden) sound.follow(SILENCE, false); };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      sound.close();
    };
  }, [sound]);
  const toggle = () => {
    rememberSound(!hasSound);
    if (!hasSound) sound.allow();
    setHasSound(!hasSound);
  };
  return { hasSound, toggle, allow: () => sound.allow() };
}

export default function StarshipView() {
  preconnect(PHOTO_HOST, { crossOrigin: 'anonymous' });
  const { loaded, share, hasFailed, retry } = useParts();
  const player = useMemo(newFlightPlayer, []);
  const { isPlaying, isOver } = usePlayer(player);
  const { reducedMotion } = useView();
  const [hasStarted, setHasStarted] = useState(wantsLaunch);
  const [isReady, setIsReady] = useState(false);
  const [camera, setCamera] = useState<CameraChoice>('director');
  const pilot = useMemo<Pilot>(() => ({ camera: 'director', look: newLook() }), []);
  const lookAround = useLookAround(pilot);
  const latest = useRef<Shot | null>(null);
  const curtain = useRef<HTMLDivElement>(null);
  const sound = useFlightSound(player, loaded?.flight ?? null, latest);
  const isFlying = hasStarted && isReady;
  const { studio, onStage, openStage, closeStage } = useStudio<StarshipStage>();
  const [sharing, setSharing] = useState<{ snapshot: Snapshot | null } | null>(null);
  const isSharing = sharing !== null;
  const data = useDataDisplay();

  useEffect(() => { player.viewAt = reducedMotion ? stillAt : null; }, [player, reducedMotion]);
  useEffect(() => trackStarship('open'), []);
  useEffect(() => { if (isOver) trackStarship('home'); }, [isOver]);

  // Lifts off as soon as someone has asked for it and everything is there
  const hasLaunched = useRef(false);
  useEffect(() => {
    if (!isFlying || hasLaunched.current) return;
    hasLaunched.current = true;
    trackStarship('launch');
    player.play();
  }, [isFlying, player]);

  const start = () => {
    sound.allow();
    setHasStarted(true);
  };
  const chooseCamera = (next: CameraChoice) => {
    Object.assign(pilot, { camera: next });
    Object.assign(pilot.look, newLook());
    // It may look at land that nobody has asked for yet
    player.readyUntil = player.time;
    setCamera(next);
  };
  const pausedAt = useRef(0);
  const openSharing = (snapshot: Snapshot | null) => {
    pausedAt.current = player.time;
    player.pause();
    setSharing({ snapshot });
  };
  const endSharing = () => {
    closeStage();
    player.time = pausedAt.current;
    setSharing(null);
  };
  const onShot = useCallback((shot: Shot) => {
    // Every take has its own view: what the visitor turned belongs to the last one
    if (pilot.camera === 'director' && latest.current && latest.current.take !== shot.take) Object.assign(pilot.look, newLook());
    latest.current = shot;
  }, [pilot]);
  // Nobody has to see how the land at the other end of a jump comes together
  useEachFrame(() => { if (curtain.current) curtain.current.style.opacity = !isFlying || isOver ? '0' : player.isLanding ? '1' : String(1 - lightAt(player.shownTime)); });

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
    <div className="ride starship" data-playing={isPlaying}>
      {loaded && (
        <div className={`ride-picture ${isReady ? 'is-ready' : ''}`} {...(isFlying ? lookAround : {})}>
          <StarshipScene flight={loaded.flight} site={loaded.site} player={player} pilot={pilot} onReady={() => setIsReady(true)} onShot={onShot} studio={studio} onStage={onStage} />
        </div>
      )}
      <div ref={curtain} className="flight-curtain" />
      {isFlying && !isOver && (
        <>
          <Telemetry shot={latest} flight={loaded!.flight} isOpen={data.isOpen} />
          <Captions captions={CAPTIONS} player={player} />
          <Controls player={player} guide={GUIDE} hasSound={sound.hasSound} onSoundToggle={sound.toggle} onPhoto={() => openSharing({ time: player.shownTime, pose: { camera: pilot.camera, look: { ...pilot.look }, rise: 0 } })} onClose={leave}>
            <CameraMenu camera={camera} onChoose={chooseCamera} />
            <ChapterMenu player={player} />
            <button className="ride-round" onClick={data.toggle} aria-label="All flight data" aria-pressed={data.isOpen}><ChartSpline /></button>
          </Controls>
        </>
      )}
      {!isFlying && (
        <section className="ride-boarding" aria-label="Starship Flight 16">
          <picture className="ride-poster">
            <source media="(max-aspect-ratio: 1/1)" srcSet="/textures/starship/launch-tall.webp" />
            <img src="/textures/starship/launch-wide.webp" alt="" />
          </picture>
          <h1>Starship</h1>
          <p>Fly along with SpaceX’s Flight 16: from the launch pad in Texas to orbit, and back into the arms of the tower. Five minutes, with the real times, the real land and a computed flight. Drag to look around.</p>
          {hasFailed && <p className="ride-problem" role="alert">The flight did not load. Check your connection. <button onClick={retry}>Try again</button></p>}
          {!hasStarted && !hasFailed && <button className="ride-start" onClick={start}>Launch</button>}
          {hasStarted && !hasFailed && (
            <div className="ride-loading" role="status">
              <div><div style={{ transform: `scaleX(${0.04 + 0.96 * share})` }} /></div>
              <span>{loaded ? 'Filling the tanks' : 'Rolling the rocket to the pad'}</span>
            </div>
          )}
          <button className="ride-round ride-close" onClick={leave} aria-label="Back to the globe"><X aria-hidden /></button>
          <FlightCredits />
        </section>
      )}
      {isOver && (
        <section className="ride-boarding ride-end" aria-label="The flight is over">
          <h1>Both came home</h1>
          <p>The booster after six and a half minutes, the ship after 22 and a half hours and 14 trips around the Earth.</p>
          <div className="ride-next">
            <button className="ride-start" onClick={() => openSharing(null)}><Share2 aria-hidden /> Share the flight</button>
            <button onClick={() => player.play()}>Fly again</button>
            <button onClick={leave}>Explore the Earth</button>
          </div>
          <button className="ride-round ride-close" onClick={leave} aria-label="Back to the globe"><X aria-hidden /></button>
          <FlightCredits />
        </section>
      )}
      {sharing && <FlightShare openStage={openStage} snapshot={sharing.snapshot} onClose={endSharing} />}
    </div>
  );
}

const FlightCredits = () => (
  <p className="ride-credits">
    A simulation by SkyPort, not connected with SpaceX. Times: <a href="https://www.spacex.com/launches/starship-flight-16" target="_blank" rel="noopener noreferrer">SpaceX</a>, approximate. Path, speeds and heights: computed from the laws of motion, the published engines, tanks and orbit; weights, arms and flaps are partly assumed.
    {' '}Launch pad: starship-blender, © 2026 CBL17 and contributors, MIT licence. Land: USDA NAIP, <a href="https://cloudless.eox.at" target="_blank" rel="noopener noreferrer">EOxCloudless</a>{' by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016, 2017 & 2026). Clouds of the two days and city lights: NASA GIBS.'}
  </p>
);
