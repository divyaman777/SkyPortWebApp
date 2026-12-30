'use client';

/** Hold up the phone and see what is in that part of the sky. On a computer the sky is turned by hand. */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, Crosshair, Moon, Satellite as SatelliteIcon, X } from 'lucide-react';
import { CitySearch } from '@/components/share/city-search';
import { trackPoint } from '@/lib/analytics';
import { loadCatalog } from '@/lib/catalog';
import { chooseObserver, locateDevice, useIsLocating, useObserver } from '@/lib/observer-location';
import { askForSensors, canPoint, keepAwake } from '@/lib/point/sensors';
import { resetClockToNow } from '@/lib/sim-clock';
import { visitBody } from '@/lib/solar/solar-store';
import { openWorld } from '@/lib/world-store';
import { Finder, loadPointParts, NO_NEWS, type FinderNews, type PointParts } from './finder';
import { AimCard, Compass, GoalChips, Heading, LineUp } from './point-cards';
import { useSkyTouch } from './use-sky-touch';

const leave = (): void => openWorld('earth');

/** The stars, their names and the pictures. */
function useParts() {
  const [parts, setParts] = useState<PointParts | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let isGone = false;
    setHasFailed(false);
    loadPointParts().then(
      loaded => { if (!isGone) setParts(loaded); },
      error => {
        console.warn('[SKYPORT] The sky finder did not load:', error);
        if (!isGone) setHasFailed(true);
      },
    );
    return () => { isGone = true; };
  }, [attempt]);
  return { parts, hasFailed, retry: () => setAttempt(count => count + 1) };
}

/** The picture of the camera on the back, behind the drawn sky. */
function useCamera(video: { current: HTMLVideoElement | null }) {
  const [state, setState] = useState<'off' | 'on' | 'refused'>('off');
  const stream = useRef<MediaStream | null>(null);
  const stop = useCallback(() => {
    stream.current?.getTracks().forEach(track => track.stop());
    stream.current = null;
    setState('off');
  }, []);
  useEffect(() => stop, [stop]);
  const start = async () => {
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
      if (!video.current) return stop(); // closed in the meantime
      video.current.srcObject = stream.current;
      await video.current.play();
      setState('on');
      trackPoint('camera');
    } catch {
      stop();
      setState('refused');
    }
  };
  return { state, toggle: () => (state === 'on' ? stop() : void start()), forgive: () => setState('off') };
}

const TURN_KEYS: Record<string, [number, number]> = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, 6], ArrowDown: [0, -6] };
const ZOOM_KEYS: Record<string, number> = { '+': 1.25, '=': 1.25, '-': 0.8 };

interface PointViewProps {
  /** Opens a satellite on the globe. */
  onShowSatellite: (noradId: number) => void;
}

export default function PointView({ onShowSatellite }: PointViewProps) {
  const observer = useObserver();
  const { parts, hasFailed, retry } = useParts();
  const [news, setNews] = useState<FinderNews>(NO_NEWS);
  const [hasStarted, setHasStarted] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [hasNoGraphics, setHasNoGraphics] = useState(false);
  const [hasSensors, setHasSensors] = useState(false);
  const [isLiningUp, setIsLiningUp] = useState(false);
  const [isRed, setIsRed] = useState(false);
  const [showsSatellites, setShowsSatellites] = useState(true);
  const [canBePointed] = useState(canPoint);
  const frame = useRef<HTMLDivElement>(null);
  const skyCanvas = useRef<HTMLCanvasElement>(null);
  const inkCanvas = useRef<HTMLCanvasElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const finder = useRef<Finder | null>(null);
  const camera = useCamera(video);
  const touch = useSkyTouch(finder);
  const place = useRef(observer);
  place.current = observer;
  const hasPlace = observer !== null;

  // ── The finder lives as long as this page ──
  useEffect(() => {
    if (!parts || !hasPlace) return;
    let created: Finder;
    try {
      created = new Finder(skyCanvas.current!, inkCanvas.current!, parts, place.current!, setNews);
    } catch (error) {
      console.warn('[SKYPORT] The sky could not be drawn:', error);
      setHasNoGraphics(true);
      return;
    }
    finder.current = created;
    const watch = new ResizeObserver(([{ contentRect: { width, height } }]) => created.resize(width, height));
    watch.observe(frame.current!);
    setIsReady(true);
    void loadCatalog().then(catalog => { if (catalog && finder.current === created) created.setCatalog(catalog); });
    return () => {
      watch.disconnect();
      created.close();
      finder.current = null;
    };
  }, [parts, hasPlace]);
  useEffect(() => { if (observer) finder.current?.setPlace(observer); }, [observer]);
  useEffect(() => { if (finder.current) finder.current.hasCamera = camera.state === 'on'; }, [camera.state]);
  useEffect(() => { if (finder.current) finder.current.isLiningUp = isLiningUp; }, [isLiningUp]);
  useEffect(() => { if (finder.current) finder.current.isRed = isRed; }, [isRed]);
  useEffect(() => { if (finder.current) finder.current.showsSatellites = showsSatellites; }, [showsSatellites]);
  useEffect(() => trackPoint('open'), []);
  useEffect(() => (hasStarted ? keepAwake() : undefined), [hasStarted]);

  // ── A little knock when it is found, on phones that can ──
  const isFound = hasStarted && !!news.goal?.isFound;
  useEffect(() => {
    if (!isFound || news.isFree) return;
    navigator.vibrate?.(35);
    trackPoint('found');
  }, [isFound, news.isFree]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') leave();
      if (!hasStarted || (e.target instanceof HTMLElement && e.target.closest('input'))) return;
      if (TURN_KEYS[e.key]) finder.current?.turnBy(...TURN_KEYS[e.key]);
      if (ZOOM_KEYS[e.key]) finder.current?.zoomBy(ZOOM_KEYS[e.key]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hasStarted]);

  /** From a tap, because an iPhone only asks for its sensors then. */
  const start = async () => {
    const isAllowed = canBePointed && (await askForSensors());
    trackPoint('start');
    setHasSensors(isAllowed);
    setHasStarted(true);
    finder.current?.begin();
    if (isAllowed) finder.current?.followPhone();
  };

  const showSatellite = (noradId: number) => {
    resetClockToNow();
    onShowSatellite(noradId);
  };
  const visit = (planet: string) => {
    resetClockToNow();
    visitBody(planet.toLowerCase());
    openWorld('solar');
  };

  const isLost = news.compass === 'lost';
  const isPointing = hasSensors && news.compass !== 'none';
  return (
    <div className={`ride point ${isRed ? 'is-red' : ''}`} ref={frame}>
      <video ref={video} className="point-video" playsInline muted aria-hidden hidden={camera.state !== 'on'} />
      <div className={`ride-picture point-picture ${isReady ? 'is-ready' : ''}`} {...(hasStarted ? touch : {})}>
        <canvas ref={skyCanvas} aria-hidden />
        <canvas ref={inkCanvas} role="img" aria-label="The sky in the direction you are looking" />
      </div>

      {hasStarted && isReady && (
        <>
          <Heading news={news} />
          <div className="point-tools">
            <button className="ride-round" onClick={leave} aria-label="Back to the globe"><X aria-hidden /></button>
            {canBePointed && <button className="ride-round" onClick={camera.toggle} aria-pressed={camera.state === 'on'} aria-label="Camera picture behind the sky">{camera.state === 'on' ? <CameraOff aria-hidden /> : <Camera aria-hidden />}</button>}
            {isPointing && <button className="ride-round" onClick={() => setIsLiningUp(now => !now)} aria-pressed={isLiningUp} aria-label="Line up with the real sky"><Crosshair aria-hidden /></button>}
            <button className="ride-round" onClick={() => setShowsSatellites(now => !now)} aria-pressed={showsSatellites} aria-label="Satellites"><SatelliteIcon aria-hidden /></button>
            <button className="ride-round" onClick={() => setIsRed(now => !now)} aria-pressed={isRed} aria-label="Red light, for eyes used to the dark"><Moon aria-hidden /></button>
          </div>
          {!isLiningUp && news.goal?.text && !news.goal.isFound && !isLost && <p className="point-guide"><b>{news.goal.name}</b> {news.goal.text}</p>}
          <Compass news={news} hasSensors={hasSensors} canBePointed={canBePointed} isCameraRefused={camera.state === 'refused'} onCameraForgiven={camera.forgive} onFollow={() => finder.current?.followPhone()} />
          {!isLost && <div className="point-foot">
            {isLiningUp
              ? <LineUp name={news.lineUp} hasCamera={camera.state === 'on'} onReset={() => finder.current?.forgetCorrection()} onDone={() => setIsLiningUp(false)} />
              : (
                <>
                  <AimCard news={news} onShowSatellite={showSatellite} onVisit={visit} />
                  <GoalChips news={news} onLookFor={id => finder.current?.lookFor(id)} />
                </>
              )}
          </div>}
        </>
      )}

      {!hasStarted && (
        <section className="ride-boarding point-boarding" aria-label="Point your phone at the sky">
          <h1>Point your phone at the sky</h1>
          <p>{canBePointed
            ? 'Hold it up and see what is there: stars, planets, the Moon and every working satellite, as they are at this moment. An arrow leads you to the space station.'
            : 'Hold it up and see what is there: stars, planets and every working satellite. Scan the code with your phone, or look around right here.'}</p>
          {hasFailed && <p className="ride-problem" role="alert">The stars did not load. Check your connection. <button onClick={retry}>Try again</button></p>}
          {hasNoGraphics && <p className="ride-problem" role="alert">This browser cannot draw the sky. Try another one.</p>}
          <YourPlace />
          <div className="point-ways">
            {!hasFailed && !hasNoGraphics && <button className="ride-start" onClick={() => void start()} disabled={!isReady}>{canBePointed ? 'Start' : 'Look around here'}</button>}
            {!canBePointed && <img src="/point-code.svg" alt="Code for your phone’s camera: skyport.space/point" width={132} height={132} />}
          </div>
          <button className="ride-round ride-close" onClick={leave} aria-label="Back to the globe"><X aria-hidden /></button>
          <p className="ride-credits">Satellites: CelesTrak. Stars: Yale Bright Star Catalogue and Hipparcos. Compass: World Magnetic Model 2025 by NOAA and the British Geological Survey. What your phone’s sensors and camera say never leaves it.</p>
        </section>
      )}
      <div className="point-red" aria-hidden />
    </div>
  );
}

/** Whose sky this is. A satellite stands elsewhere in the sky of the next city, so it is worth getting right. */
function YourPlace() {
  const observer = useObserver();
  const isLocating = useIsLocating();
  const [isChoosing, setIsChoosing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const locate = () => {
    setMessage('Waiting for your device…');
    locateDevice().then(() => setMessage(null), () => setMessage('Your device did not share its place. Choose your city instead.'));
  };
  if (isChoosing || (!observer && !isLocating)) {
    return (
      <div className="point-place">
        {!observer && <p>Where are you?</p>}
        <CitySearch label="Your city" onPick={({ name, lat, lon }) => { chooseObserver({ lat, lon, city: name }); setIsChoosing(false); }} onCancel={() => setIsChoosing(false)} />
        {!observer && <button onClick={locate}>Use my exact place</button>}
        {message && <p role="status">{message}</p>}
      </div>
    );
  }
  return (
    <div className="point-place">
      <p>{observer ? <>Your sky over <strong>{observer.city ?? 'your place'}</strong></> : 'Finding roughly where you are…'}</p>
      {observer && <button onClick={() => setIsChoosing(true)}>Other city</button>}
      {observer && <button onClick={locate}>Use my exact place</button>}
      {message && <p role="status">{message}</p>}
    </div>
  );
}
