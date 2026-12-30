'use client';

/** The ride in 3D: puts its layers on top of each other, the farthest first. */

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Canvas, createPortal, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { sharpestPicture } from '@/lib/sharpest-picture';
import { smoothSteps } from '@/lib/ride/curves';
import { Director, type StationAt } from '@/lib/ride/director';
import { FILM_SECONDS, startOf } from '@/lib/ride/film';
import { cloudPhotos } from '@/lib/ride/cloud-photos';
import { cloudDate } from '@/lib/ride/ground-loader';
import type { RidePlan } from '@/lib/ride/plan';
import type { RidePlayer } from '@/lib/ride/ride-player';
import type { InsideDepth } from '@/lib/ride/souvenir';
import { heardTime } from '@/lib/ride/ride-sound';
import { useView } from '@/lib/view-store';
import type { StudioSize } from '../share/use-studio';
import { Cupola, sunShareInCupola } from './cupola';
import { flight } from '../solar/deep-sky-3d/flight';
import { SunGlare } from '../solar/sun';
import { telescope } from '../solar/telescope';
import { earthExposure } from './exposure';
import type { GroundPainter } from './ground-painter';
import { groundView, NearEarth, showsClouds, showsGround, useGroundPainter } from './near-earth';
import { applyShot, cupolaCamera, earthCamera, releaseFrame, rideFrame, spaceCamera, stationCamera } from './ride-frame';
import { FarWorlds, Sky } from './space';
import { Station } from './station';

// ─── Layers ──────────────────────────────────────────────────

type LayerName = 'sky' | 'worlds' | 'earth' | 'station' | 'cupola' | 'glare';
const CAMERAS: Record<LayerName, THREE.PerspectiveCamera> = {
  sky: spaceCamera, worlds: spaceCamera, earth: earthCamera, station: stationCamera, cupola: cupolaCamera, glare: spaceCamera,
};
type Layers = Record<LayerName, THREE.Scene>;

const createLayers = (): Layers => ({
  sky: new THREE.Scene(), worlds: new THREE.Scene(), earth: new THREE.Scene(), station: new THREE.Scene(), cupola: new THREE.Scene(), glare: new THREE.Scene(),
});

function Layer({ layers, name, children }: { layers: Layers; name: LayerName; children: ReactNode }) {
  return <>{createPortal(children, layers[name], { camera: CAMERAS[name] })}</>;
}

/** The Moon is as dark as an old road; next to the bright Earth a camera shows it grey, not white. */
const moonExposure = (): number => THREE.MathUtils.lerp(0.85, 1, smoothSteps(rideFrame.moonDistanceKm, 8_000, 300_000));

/** A word that stands inside the scene. */
export interface Lettering { depth: InsideDepth; draw: () => void }
/** Of the picture that is being made to be shared, if there is one. */
let lettering: Lettering | null = null;

function LayerPainter({ layers }: { layers: Layers }) {
  useFrame(({ gl }) => {
    const { shot } = rideFrame;
    if (!shot) return;
    gl.autoClear = false;
    const paint = (name: LayerName, toneMapping: THREE.ToneMapping, exposure: number) => {
      gl.clearDepth();
      gl.toneMapping = toneMapping;
      gl.toneMappingExposure = exposure;
      gl.render(layers[name], CAMERAS[name]);
    };
    const letter = (depth: InsideDepth) => { if (lettering?.depth === depth) lettering.draw(); };
    const paintWorlds = () => paint('worlds', THREE.NeutralToneMapping, moonExposure());
    const exposure = earthExposure();

    gl.clear(true, true, true);
    paint('sky', THREE.NeutralToneMapping, 1);
    letter('far');
    if (!rideFrame.isMoonInFront) paintWorlds();
    if (rideFrame.isEarthNear && telescope.away < 0.6) paint('earth', THREE.ACESFilmicToneMapping, exposure);
    if (rideFrame.isMoonInFront) paintWorlds();
    letter('behind-station');
    if (shot.station) paint('station', THREE.ACESFilmicToneMapping, exposure * 1.5);
    if (shot.cupola) paint('cupola', THREE.ACESFilmicToneMapping, 0.62);
    if (telescope.away < 0.5) paint('glare', THREE.NoToneMapping, 1);
  }, 1);
  return null;
}

// ─── Loading ahead ───────────────────────────────────────────

const PATIENCE_MS = 10_000;
/** Goes on regardless after a while: a picture without the finest Moon is better than none. */
async function untilTrue(isTrue: () => boolean): Promise<void> {
  const end = performance.now() + PATIENCE_MS;
  while (!isTrue() && performance.now() < end) await new Promise(resolve => setTimeout(resolve, 50));
}

const LOOK_AHEAD = 4; // seconds
const LOOK_STEP = 0.2;
const SIMPLE_STEP = 1; // between two views whose simple files are downloaded: neighbours share nearly all of them
const STEPS_AT_ONCE = 3;
const FETCHERS = 6; // stretches that are downloaded side by side
/** One slow file is in the view of all fetchers: after this time they go on without it. */
const FETCH_PATIENCE_MS = 1500;
const FIRST_STRETCH = 7; // must be there before the start
/** Every part is drawn once behind the curtain, because the first time takes long. */
const REHEARSAL = [0, startOf('station') + 6, startOf('station') + 18, startOf('moon') + 11, startOf('saturn') + 9, startOf('nebula') + 8, FILM_SECONDS - 1];

interface Ahead { director: Director; painter: GroundPainter; aspect: number; pixelHeight: number }

/** Loads the ground as it will be seen at a film time. @param how to make all or nearly all of its squares, or only to download all their files or the simple ones */
async function loadGround({ director, painter, aspect, pixelHeight }: Ahead, time: number, how: 'prepare' | 'prepareNearly' | 'fetch' | 'fetchSimple'): Promise<void> {
  const shot = director.at(time);
  const altitude = shot.eye.length() - 6371;
  if (showsGround(altitude)) await painter[how](groundView(shot, aspect, pixelHeight), { clouds: showsClouds(altitude) ? cloudPhotos(cloudDate()) : null });
}

/** Hands out finished pictures of single moments, at the size that the scene has just then. */
export interface RideStage {
  gl: THREE.WebGLRenderer;
  width: number;
  height: number;
  director: Director;
  /** @param clock seconds that grow from picture to picture, for whatever moves by itself; a smaller value starts again */
  draw: (time: number, clock: number, title?: Lettering) => Promise<void>;
  /** Downloads the land for these moments, so that drawing them need not wait for it. */
  fetch: (times: number[]) => Promise<void>;
  /** Builds the land for a moment that will be drawn soon. */
  prepare: (time: number) => Promise<void>;
}

/** Size of a picture that is made to be shared, in place of the size of the screen. */

export interface RideSceneProps {
  plan: RidePlan;
  stationAt: StationAt;
  player: RidePlayer;
  /** Share of what is needed for the start, 0 to 1. */
  onProgress: (share: number) => void;
  onReady: (director: Director) => void;
  studio: StudioSize | null;
  /** Renewed whenever the size changes. */
  onStage: (stage: RideStage) => void;
}

function Ride({ plan, stationAt, player, onProgress, onReady, studio, onStage, sharpest }: RideSceneProps & { sharpest: number }) {
  const layers = useMemo(createLayers, []);
  const { size } = useThree();
  const aspect = size.width / size.height;
  // Not of the sharpness that is left when a device cannot keep up: other land would have to be loaded in mid-flight
  const pixelHeight = size.height * (studio?.pixelRatio ?? sharpest);
  const painter = useGroundPainter(pixelHeight);
  const [groundKm, setGroundKm] = useState<number | null>(null);
  const director = useMemo(
    () => (groundKm === null ? null : new Director(plan, stationAt, aspect, groundKm)), [plan, stationAt, aspect, groundKm],
  );
  const rehearsal = useRef<number[] | null>(null);
  const [isStationReady, setStationReady] = useState(false);
  const stationReady = useCallback(() => setStationReady(true), []);
  const { quality } = useView();
  const isMoonReady = useRef(false);
  const moonReady = useCallback(() => { isMoonReady.current = true; }, []);
  const moonSide = director && (director.stage.moonSide === 1 ? 'east' : 'west');

  useEffect(() => {
    let isCurrent = true;
    painter.groundHeight(plan.city.lat, plan.city.lon).then(km => { if (isCurrent) setGroundKm(km ?? 0); });
    return () => { isCurrent = false; };
  }, [painter, plan]);

  // The first stretch of ground, then the rest of it while the ride is under way
  const [isGroundReady, setGroundReady] = useState(false);
  useEffect(() => {
    if (!director || studio) return; // pictures ask for their own ground
    let isCurrent = true;
    const ahead = { director, painter, aspect, pixelHeight };
    void (async () => {
      const steps = Array.from({ length: Math.round(FIRST_STRETCH / LOOK_STEP) }, (_, k) => k * LOOK_STEP);
      let done = 0;
      await Promise.all(steps.map(async time => {
        await loadGround(ahead, time, 'prepare');
        if (isCurrent) onProgress(++done / steps.length);
      }));
      if (!isCurrent) return;
      setGroundReady(true);
      const end = startOf('moon') + 2;
      // First the few files that leave no holes, for the whole way: somebody may jump ahead
      for (let time = 0; time < end; time += SIMPLE_STEP) void loadGround(ahead, time, 'fetchSimple');
      // Only the files, long before they are needed; the squares are made from them later
      let next = FIRST_STRETCH;
      const fetchOn = async () => {
        for (let time = next; isCurrent && time < end; time = next) {
          next += LOOK_STEP;
          await Promise.race([loadGround(ahead, time, 'fetch'), new Promise(resolve => setTimeout(resolve, FETCH_PATIENCE_MS))]);
        }
      };
      for (let k = 0; k < FETCHERS; k++) void fetchOn();
    })();
    return () => { isCurrent = false; };
  }, [director, painter, aspect, pixelHeight, studio, onProgress]);

  useEffect(() => {
    if (isGroundReady && isStationReady) rehearsal.current ??= [...REHEARSAL];
  }, [isGroundReady, isStationReady]);

  const getRoot = useThree(state => state.get);
  useEffect(() => {
    if (!director) return;
    const ahead = { director, painter, aspect, pixelHeight };
    onStage({
      gl: getRoot().gl,
      width: size.width,
      height: size.height,
      director,
      fetch: async times => { await Promise.all(times.map(time => loadGround(ahead, time, 'fetch'))); },
      prepare: time => loadGround(ahead, time, 'prepare'),
      draw: async (time, clock, title) => {
        await loadGround(ahead, time, 'prepare');
        await untilTrue(() => (time < startOf('moon') || time >= startOf('saturn') || isMoonReady.current) && (time < startOf('nebula') || flight.isReady));
        const { viewAt } = player;
        player.viewAt = () => time;
        const { advance, clock: sceneClock } = getRoot();
        // It may be ahead from an earlier picture. A step backwards would undo every fade in the scene
        sceneClock.elapsedTime = Math.min(sceneClock.elapsedTime, clock);
        lettering = title ?? null;
        advance(clock);
        lettering = null;
        player.viewAt = viewAt;
      },
    });
  }, [director, painter, aspect, pixelHeight, size, player, getRoot, onStage]);

  const looking = useRef(false);
  const lookAhead = async (ahead: Ahead) => {
    if (looking.current) return;
    looking.current = true;
    const { readyUntil } = player;
    const from = Math.max(player.time, Math.min(readyUntil, player.time + LOOK_AHEAD));
    const steps = Array.from({ length: STEPS_AT_ONCE }, (_, k) => from + (k + 1) * LOOK_STEP);
    if (readyUntil <= player.time) steps.unshift(player.time); // after a jump: whoever stops there would look into a hole
    await Promise.all(steps.map(time => loadGround(ahead, player.viewAt?.(time) ?? time, 'prepareNearly')));
    if (player.readyUntil === readyUntil) player.readyUntil = steps.at(-1)!; // unless somebody has jumped elsewhere
    looking.current = false;
  };

  useFrame((_, delta) => {
    if (!director) return;
    const next = rehearsal.current?.shift();
    if (next !== undefined) {
      applyShot(director.at(next), director, aspect, size.height);
      if (rehearsal.current!.length === 0) onReady(director);
      return;
    }
    player.advance(delta, heardTime());
    if (player.readyUntil < player.time + LOOK_AHEAD) void lookAhead({ director, painter, aspect, pixelHeight });
    if (player.time >= startOf('moon') - 1 && player.time < startOf('saturn') && !isMoonReady.current) player.readyUntil = Math.min(player.readyUntil, startOf('moon') + 5);
    if (player.time >= startOf('nebula') - 2 && !flight.isReady) player.readyUntil = Math.min(player.readyUntil, startOf('nebula'));
    applyShot(director.at(player.shownTime), director, aspect, size.height);
  }, -100);
  useEffect(() => releaseFrame, []);

  return (
    <>
      <Layer layers={layers} name="sky"><Sky /></Layer>
      <Layer layers={layers} name="worlds"><FarWorlds moonSide={moonSide} isSharp={quality === 'high'} onMoonReady={moonReady} /></Layer>
      <Layer layers={layers} name="earth"><NearEarth painter={painter} /></Layer>
      <Layer layers={layers} name="station"><Station onReady={stationReady} /></Layer>
      <Layer layers={layers} name="cupola"><Cupola /></Layer>
      <Layer layers={layers} name="glare"><SunGlare shareSeen={sunShareInCupola} /></Layer>
      <LayerPainter layers={layers} />
    </>
  );
}

const SLOW_FRAME = 1 / 38; // seconds
const FRAMES_TO_JUDGE = 45;

/** Notices when a device cannot keep up with the ride. */
function PaceKeeper({ player, onSlow }: { player: RidePlayer; onSlow: () => void }) {
  const frames = useRef<number[]>([]);
  useFrame((_, delta) => {
    const { isPlaying, isWaiting } = player.getState();
    if (!isPlaying || isWaiting) return;
    if (frames.current.push(delta) < FRAMES_TO_JUDGE) return;
    const typical = frames.current.sort((a, b) => a - b)[FRAMES_TO_JUDGE >> 1];
    frames.current = [];
    if (typical > SLOW_FRAME) onSlow();
  }, -200);
  return null;
}

const BLURRIER = 0.8;
const LOWEST_SHARPNESS = 0.75; // pixels per point
/** Measured: an Apple M4 draws only 22 pictures per second with the 12 million of a window on a 5K screen. An 11-inch iPad has 4 million. */
const MOST_PIXELS = 4e6;

export function RideScene(props: RideSceneProps) {
  const { quality } = useView();
  const { studio, player } = props;
  const sharpest = sharpestPicture(quality, MOST_PIXELS);
  const [sharpness, setSharpness] = useState(sharpest);
  // Fewer pixels, but a smooth flight
  const drawLess = useCallback(() => setSharpness(now => Math.max(Math.min(now, LOWEST_SHARPNESS), now * BLURRIER)), []);
  return (
    <Canvas
      style={studio ? { width: studio.width, height: studio.height } : undefined}
      dpr={studio?.pixelRatio ?? sharpness}
      frameloop={studio ? 'never' : 'always'}
      gl={{ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true }}
      shadows="soft"
      role="img"
      aria-label="A flight from your city to space"
    >
      <Ride {...props} sharpest={sharpest} />
      {!studio && <PaceKeeper player={player} onSlow={drawLess} />}
    </Canvas>
  );
}
