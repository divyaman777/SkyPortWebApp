'use client';

/** The flight in 3D: near the ground its launch site, higher up the globe, and the same rocket in both. */

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Canvas, createPortal, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { sharpestPicture } from '@/lib/sharpest-picture';
import { smoothSteps } from '@/lib/ride/curves';
import { cloudPhotos, type Clouds } from '@/lib/ride/cloud-photos';
import { EARTH_RADIUS_KM } from '@/lib/space-scale';
import { Director, type CameraChoice, type Look, type Shot } from '@/lib/starship/director';
import { FILM_SECONDS, TAKES } from '@/lib/starship/film';
import type { Flight } from '@/lib/starship/flight';
import { plasmaAt } from '@/lib/starship/motions';
import type { FlightPlayer } from '@/lib/starship/player';
import { VR_SCENES, VrDirector } from '@/lib/starship/vr-cut';
import { useView } from '@/lib/view-store';
import { earthExposure } from '../ride/exposure';
import type { GroundPainter } from '../ride/ground-painter';
import { groundView, NearEarth, showsGround, useGroundPainter } from '../ride/near-earth';
import { earthCamera, rideFrame, spaceCamera } from '../ride/ride-frame';
import type { StudioSize } from '../share/use-studio';
import { MILKY_WAY_BRIGHTNESS, MilkyWay, STAR_BRIGHTNESS, useStars } from '../scene/sky';
import { SKY_TURN } from '../solar/solar-frame';
import { SunDisc, SunGlare } from '../solar/sun';
import { Eyes } from '../vr/eyes';
import { Actors, FINE, PLAIN } from './actors';
import { CloudVolumes } from './cloud-volume';
import { FilmCamera, type Finish } from './film-camera';
import { Site, type SiteParts } from './site';
import type { SiteLight } from './site-light';
import { SpaceLight } from './space-light';
import { applyShot, asRideShot, landSoftnessOf, leaveStage, lookWithEye, seesNight, stageCamera, stageFrame } from './stage-frame';
import type { VrLens, VrSession } from './vr-session';

// ─── Layers ──────────────────────────────────────────────────

type LayerName = 'sky' | 'earth' | 'space' | 'site' | 'glare';
const CAMERAS: Record<LayerName, THREE.PerspectiveCamera> = { sky: spaceCamera, earth: earthCamera, space: stageCamera, site: stageCamera, glare: spaceCamera };
type Layers = Record<LayerName, THREE.Scene>;
const createLayers = (): Layers => ({ sky: new THREE.Scene(), earth: new THREE.Scene(), space: new THREE.Scene(), site: new THREE.Scene(), glare: new THREE.Scene() });

function Layer({ layers, name, children }: { layers: Layers; name: LayerName; children: ReactNode }) {
  return <>{createPortal(children, layers[name], { camera: CAMERAS[name] })}</>;
}

/** Beside something in full sunlight a camera sees no stars. */
function starlight(): number {
  const { shot, altitudeKm } = rideFrame;
  if (!shot) return 0;
  const sunHeight = shot.eye.dot(shot.sun) / shot.eye.length();
  return smoothSteps(altitudeKm, 60, 200) * (0.06 + 0.8 * (1 - smoothSteps(sunHeight, -0.32, -0.12)));
}

/** @param isForEyes a picture that is seen through a lens has fewer, larger pixels */
function Stars({ isForEyes }: { isForEyes: boolean }) {
  const pixelRatio = useThree(state => state.viewport.dpr);
  const { stars, material } = useStars(isForEyes ? 1 : pixelRatio);
  const milkyWay = useMemo(() => ({ value: 0 }), []);
  useFrame(() => {
    const light = starlight();
    milkyWay.value = MILKY_WAY_BRIGHTNESS * light;
    material.uniforms.uBrightness.value = STAR_BRIGHTNESS * light;
  });
  return (
    <group quaternion={SKY_TURN}>
      <MilkyWay brightness={milkyWay} />
      {stars && <points geometry={stars} material={material} renderOrder={-10} frustumCulled={false} raycast={() => null} />}
    </group>
  );
}

const DAY = 86_400; // seconds
/** Clouds of the day of the launch, and of the next day for the way home. Never both in one scene, or they would jump at midnight. */
function cloudsOf({ date, mission, take }: Shot): Clouds {
  const liftoff = date.getTime() / 1000 - mission;
  const isWayHome = mission > DAY / 2;
  const day = new Date((liftoff + (isWayHome ? DAY : 0)) * 1000).toISOString().slice(0, 10);
  // Each scene has the satellite whose photos have no cut in what it shows
  if (isWayHome) return cloudPhotos(day, 'NOAA20');
  const clouds = cloudPhotos(day, 'NOAA21');
  // This one flies over the cut near 148° east; the other satellite's is near 137°
  return take.id === 'satellites' ? { west: clouds, east: cloudPhotos(day, 'NOAA20'), between: [141, 144] } : clouds;
}

const SPACECRAFT_EXPOSURE = 1.35;
const GLARE_STOPS_DOWN = 0.5;
/** Beside the lamps of the cities the line over the horizon is faint. */
const AIRGLOW = 0.3;
const CLEAR_CLOUDS: Finish = { steps: 84, cloudSharpness: 0.5 };
const PLAIN_CLOUDS: Finish = { steps: 60, cloudSharpness: 0.36 };
/** They are drawn twice, once for each eye. */
const EYES_CLOUDS: Finish = { steps: 40, cloudSharpness: 0.34 };
/** Tangent: in the wide picture of an eye it would otherwise fill half of the sky. */
const GLARE_IN_VR = 0.35;

/** A giant word that stands in the picture, behind the rocket. */
export interface GiantWord {
  /** In front of the globe, before the rocket is drawn. */
  draw: () => void;
  /** On the site: between the rocket and what lies behind it. */
  drawOnSite: (solid: THREE.Texture) => void;
}

interface PainterProps { layers: Layers; word: RefObject<GiantWord | null>; actors: Actors; film: FilmCamera; isForKeeps: boolean; vr: VrSession | null; lens: VrLens | null }

function LayerPainter({ layers, word, actors, film, isForKeeps, vr, lens }: PainterProps) {
  const gl = useThree(state => state.gl);
  const eyes = useMemo(() => new Eyes(gl), [gl]);
  useEffect(() => () => eyes.dispose(), [eyes]);

  /** @param out the picture of one eye; null: the screen */
  const draw = (shot: Shot, out: THREE.WebGLRenderTarget | null) => {
    const paint = (name: LayerName, toneMapping: THREE.ToneMapping, exposure: number) => {
      gl.clearDepth();
      gl.toneMapping = toneMapping;
      gl.toneMappingExposure = exposure;
      gl.render(layers[name], CAMERAS[name]);
    };
    if (shot.isOnSite) {
      if (!actors.light) return;
      film.shoot({
        scene: layers.site, camera: CAMERAS.site, mission: shot.mission, origin: stageFrame.origin, light: actors.light, fire: actors.fire, seconds: stageFrame.seconds, isForKeeps,
        drawWord: word.current?.drawOnSite,
      }, out);
      return;
    }
    gl.setRenderTarget(null);
    gl.clear(true, true, true);
    // The camera stops down for the glare around the ship
    const exposure = earthExposure() * (1 - GLARE_STOPS_DOWN * plasmaAt(shot.mission, actors.times));
    paint('sky', THREE.NeutralToneMapping, 1);
    paint('earth', THREE.ACESFilmicToneMapping, exposure);
    word.current?.draw();
    paint('space', THREE.ACESFilmicToneMapping, exposure * SPACECRAFT_EXPOSURE);
    paint('glare', THREE.NoToneMapping, 1);
    if (!isForKeeps) film.finishDrawing(stageFrame.seconds, out);
  };

  useFrame(() => {
    const { shot } = stageFrame;
    if (!shot) return;
    gl.autoClear = false;
    if (!vr?.shot || !lens?.plan) {
      gl.clear(true, true, true);
      draw(shot, null);
      return;
    }
    const { apart } = vr.shot.place;
    eyes.show(lens.plan, (eye, out) => {
      lookWithEye(eye.reach, (eye.side * apart) / 2);
      draw(shot, out);
      vr.guide?.draw(gl, eye, out);
    });
  }, 1);
  return null;
}

/** The rockets go wherever the camera is. */
function Company({ actors, layers, isResting }: { actors: Actors; layers: Layers; isResting: boolean }) {
  useFrame(({ clock }) => {
    const { shot } = stageFrame;
    if (!shot) return;
    stageFrame.seconds = isResting ? 0 : clock.elapsedTime; // not even flames flicker
    const home = shot.isOnSite ? layers.site : layers.space;
    if (actors.root.parent !== home) home.add(actors.root);
    actors.update(shot);
  }, -50);
  return null;
}

// ─── Loading ahead ───────────────────────────────────────────

const LOOK_AHEAD = 4; // seconds
/** Downloads run farther ahead than the making of squares: they need little memory, and the scenes on the pad leave the network idle. */
const DOWNLOAD_AHEAD = 25;
const DOWNLOAD_STEPS = 8; // at once
const FETCH_PATIENCE_MS = 1500;
const LOOK_STEP = 0.25;
const SIMPLE_STEP = 1; // between two views whose simple files are downloaded: neighbours share nearly all of them
const STEPS_AT_ONCE = 3;
/** Every part is drawn once behind the curtain, because the first time takes long. */
const REHEARSAL: readonly number[] = ['ignition', 'max-q', 'hot-staging', 'satellites', 'plasma', 'home', 'stack'].map(id => {
  const { start, seconds } = TAKES.find(take => take.id === id)!;
  return start + seconds * 0.75;
});

const VR_REHEARSAL: readonly number[] = VR_SCENES.map(({ start, seconds }) => start + seconds * 0.6);

interface Ahead { director: Director; painter: GroundPainter; clouds: CloudVolumes; aspect: number; pixelHeight: number }

/** Loads the land, or on the site the clouds, as they will be seen from a shot. @param how to make all or nearly all of its squares, or only to download all their files or the simple ones */
async function loadLand({ director, painter, clouds, aspect, pixelHeight }: Ahead, shot: Shot, how: 'prepare' | 'prepareNearly' | 'fetch' | 'fetchSimple', softness = 1): Promise<void> {
  if (shot.isOnSite) {
    // A picture without its clouds is better than none
    if (how === 'prepare' || how === 'prepareNearly') await clouds.prepare(shot.mission).catch(error => console.warn('[SKYPORT] No clouds:', error));
    return;
  }
  const outside = asRideShot(shot, director.globe, softness);
  const altitude = outside.eye.length() - EARTH_RADIUS_KM;
  if (!showsGround(altitude)) return;
  await painter[how](groundView(outside, aspect, pixelHeight), { clouds: cloudsOf(shot), lights: seesNight(outside) });
}

/** A camera, chosen and turned by hand. */
export interface Pose extends Pilot {
  /** See `stageFrame.rise`. */
  rise: number;
}

const headTurn = new THREE.Quaternion();

/** Hands out finished pictures of single moments. */
export interface StarshipStage {
  gl: THREE.WebGLRenderer;
  width: number;
  height: number;
  /** @param clock seconds that grow from picture to picture, for the flicker of flames */
  draw: (time: number, clock: number, options?: { pose?: Pose; word?: GiantWord }) => Promise<Shot>;
  /** Loads what a later moment will show. */
  prepare: (time: number, pose?: Pose) => Promise<void>;
}

/** What the visitor has chosen and turned; changed in place, many times a second. */
export interface Pilot { camera: CameraChoice; look: Look }

export interface StarshipSceneProps {
  flight: Flight;
  site: SiteParts;
  player: FlightPlayer;
  pilot: Pilot;
  onReady: () => void;
  studio?: StudioSize | null;
  /** Renewed whenever the size changes. */
  onStage?: (stage: StarshipStage) => void;
  /** For the bar with speeds and heights. */
  onShot?: (shot: Shot) => void;
  /** The flight is seen in VR, with a clock and an order of its own. */
  vr?: VrSession | null;
}

interface FlyingProps extends StarshipSceneProps {
  /** Pixels per point that the land is loaded for. */
  sharpest: number;
  /** For both eyes together. */
  eyePixels: number;
}

function Flying({ flight, site, player: filmPlayer, pilot, onReady, studio, onStage, onShot, vr = null, sharpest, eyePixels }: FlyingProps) {
  const layers = useMemo(createLayers, []);
  const { size, viewport: { dpr } } = useThree();
  const { quality, reducedMotion } = useView();
  const player = vr?.player ?? filmPlayer;
  const lens = useMemo(() => vr && vr.lensFor(size, dpr, eyePixels), [vr, size, dpr, eyePixels]);
  const isForEyes = Boolean(lens?.plan);
  const aspect = lens?.aspect ?? size.width / size.height;
  const pixelHeight = lens?.pixelHeight ?? size.height * (studio?.pixelRatio ?? sharpest);
  const height = isForEyes ? pixelHeight / dpr : size.height;
  const painter = useGroundPainter(pixelHeight, aspect);
  const director = useMemo(() => new Director(flight), [flight]);
  const vrDirector = useMemo(() => new VrDirector(director), [director]);
  const actors = useMemo(() => new Actors(flight.data, quality === 'high' ? FINE : PLAIN), [flight, quality]);
  useEffect(() => () => {
    actors.root.removeFromParent();
    actors.dispose();
  }, [actors]);
  const setLight = useCallback((light: SiteLight) => actors.setLight(light), [actors]);
  const { gl } = useThree();
  const film = useMemo(() => new FilmCamera(gl, new CloudVolumes(gl), quality === 'high' ? CLEAR_CLOUDS : PLAIN_CLOUDS), [gl, quality]);
  useEffect(() => {
    // One after the other: the launch comes first
    void film.clouds.fetchAll('launch').then(() => film.clouds.fetchAll('booster')).then(() => film.clouds.fetchAll('ship'));
    return () => {
      film.clouds.dispose();
      film.dispose();
    };
  }, [film]);

  useEffect(() => {
    if (!isForEyes) return;
    film.setFinish(EYES_CLOUDS);
    return () => film.setFinish(quality === 'high' ? CLEAR_CLOUDS : PLAIN_CLOUDS);
  }, [film, isForEyes, quality]);

  // ── Before the start ──
  const [isSiteReady, setSiteReady] = useState(false);
  const siteReady = useCallback(() => {
    const first = TAKES.find(({ id }) => id === 'ignition')!;
    film.clouds.prepare(first.from + first.seconds * 0.75).catch(error => console.warn('[SKYPORT] No clouds:', error)).finally(() => setSiteReady(true));
  }, [film]);
  const rehearsal = useRef<number[] | null>(null);
  useEffect(() => { if (isSiteReady) rehearsal.current ??= [...(vr ? VR_REHEARSAL : REHEARSAL)]; }, [isSiteReady, vr]);

  /** Null while the visitor holds the camera. */
  const pose = useRef<Pose | null>(null);
  const word = useRef<GiantWord | null>(null);
  const filmShotAt = useCallback((time: number, { camera, look }: Pilot = pose.current ?? pilot) => director.at(time, aspect, camera, look), [director, aspect, pilot]);
  const vrShotAt = useCallback((time: number) => vrDirector.at(time, vr!.head(headTurn), lens!.fov), [vrDirector, vr, lens]);
  const shotAt: (time: number, pilot?: Pilot) => Shot = vr ? vrShotAt : filmShotAt;
  // The few files that leave no holes, for the whole flight: somebody may jump ahead
  const hasSimpleLandFor = useRef(new Set<string>());
  const cut = vr ? 'vr' : 'film';
  useEffect(() => {
    if (!isSiteReady || hasSimpleLandFor.current.has(cut)) return;
    hasSimpleLandFor.current.add(cut);
    const ahead = { director, painter, clouds: film.clouds, aspect, pixelHeight };
    for (let time = 0; time < player.length; time += SIMPLE_STEP) {
      const shot = shotAt(time);
      void loadLand(ahead, shot, 'fetchSimple', landSoftnessOf(shot));
    }
  }, [isSiteReady, cut, player, director, painter, film, aspect, pixelHeight, shotAt]);

  const getRoot = useThree(state => state.get);
  useEffect(() => {
    if (!onStage) return;
    onStage({
      gl: getRoot().gl, width: size.width, height: size.height,
      prepare: (time, posed) => loadLand({ director, painter, clouds: film.clouds, aspect, pixelHeight }, shotAt(time, posed), 'prepare'),
      draw: async (time, clock, { pose: posed, word: written } = {}) => {
        await loadLand({ director, painter, clouds: film.clouds, aspect, pixelHeight }, shotAt(time, posed), 'prepare');
        pose.current = posed ?? null;
        word.current = written ?? null;
        stageFrame.rise = posed?.rise ?? 0;
        const { viewAt } = player;
        player.viewAt = () => time;
        const { advance, clock: sceneClock } = getRoot();
        // It may be ahead from an earlier picture. A step backwards would undo every fade in the scene
        sceneClock.elapsedTime = Math.min(sceneClock.elapsedTime, clock);
        advance(clock);
        player.viewAt = viewAt;
        pose.current = word.current = null;
        stageFrame.rise = 0;
        return shotAt(time, posed);
      },
    });
  }, [director, painter, film, aspect, pixelHeight, size, player, getRoot, onStage, shotAt]);

  const isLooking = useRef(false);
  const lookAhead = async (ahead: Ahead) => {
    if (isLooking.current) return;
    isLooking.current = true;
    const { readyUntil } = player;
    const from = Math.max(player.time, Math.min(readyUntil, player.time + LOOK_AHEAD));
    const steps = Array.from({ length: STEPS_AT_ONCE }, (_, k) => from + (k + 1) * LOOK_STEP);
    if (readyUntil <= player.time) steps.unshift(player.time); // after a jump: whoever stops there would look into a hole
    await Promise.all(steps.map(time => shotAt(player.viewAt?.(time) ?? time)).map(shot => loadLand(ahead, shot, 'prepareNearly', landSoftnessOf(shot))));
    if (player.readyUntil === readyUntil) player.readyUntil = steps.at(-1)!; // unless somebody has jumped elsewhere
    isLooking.current = false;
  };

  const downloads = useRef({ until: 0, isBusy: false });
  /** Only a little at once, so that what is needed next never waits long behind what is needed later. */
  const downloadAhead = async (ahead: Ahead) => {
    const { current } = downloads;
    if (current.until < player.time || current.until > player.time + DOWNLOAD_AHEAD + DOWNLOAD_STEPS * LOOK_STEP) current.until = player.time; // after a jump
    if (current.isBusy || current.until >= Math.min(player.length, player.time + DOWNLOAD_AHEAD)) return;
    current.isBusy = true;
    const from = current.until;
    const shots = Array.from({ length: DOWNLOAD_STEPS }, (_, k) => from + (k + 1) * LOOK_STEP).map(time => shotAt(player.viewAt?.(time) ?? time));
    // One slow file must not hold up all that comes after it
    await Promise.race([Promise.all(shots.map(shot => loadLand(ahead, shot, 'fetch', landSoftnessOf(shot)))), new Promise(resolve => setTimeout(resolve, FETCH_PATIENCE_MS))]);
    if (current.until === from) current.until += DOWNLOAD_STEPS * LOOK_STEP; // unless somebody has jumped elsewhere
    current.isBusy = false;
  };

  useFrame((_, delta) => {
    const next = rehearsal.current?.shift();
    if (next !== undefined) {
      applyShot(shotAt(next), director.globe, aspect, height);
      if (rehearsal.current!.length === 0) onReady();
      return;
    }
    if (!studio) player.advance(delta);
    const ahead = { director, painter, clouds: film.clouds, aspect, pixelHeight };
    if (player.readyUntil < Math.min(player.length, player.time + LOOK_AHEAD)) void lookAhead(ahead);
    if (!studio) void downloadAhead(ahead);
    if (vr) {
      const shot = vr.shot = vrShotAt(player.shownTime);
      applyShot(shot, director.globe, aspect, height, 1, shot.place.nearest);
      vr.guide?.update(shot, headTurn, delta);
      onShot?.(shot);
      return;
    }
    const shot = shotAt(player.shownTime);
    // Pictures to keep are always sharp
    applyShot(shot, director.globe, aspect, height, studio ? 1 : landSoftnessOf(shot));
    onShot?.(shot);
  }, -100);
  useEffect(() => leaveStage, []);

  return (
    <>
      <Company actors={actors} layers={layers} isResting={reducedMotion && !studio} />
      <Layer layers={layers} name="sky"><Stars isForEyes={isForEyes} /><SunDisc /></Layer>
      <Layer layers={layers} name="earth"><NearEarth painter={painter} airglow={AIRGLOW} /></Layer>
      <Layer layers={layers} name="space"><SpaceLight /></Layer>
      <Layer layers={layers} name="site"><Site parts={site} flight={flight} onReady={siteReady} onLight={setLight} /></Layer>
      <Layer layers={layers} name="glare"><SunGlare widest={vr ? GLARE_IN_VR : undefined} /></Layer>
      <LayerPainter layers={layers} word={word} actors={actors} film={film} isForKeeps={Boolean(studio)} vr={vr} lens={lens} />
    </>
  );
}

const FRAMES_TO_JUDGE = 45;
const BLURRIER = 0.82;
interface Pace {
  /** Seconds for one picture that are too long. */
  frame: number;
  /** How few pixels per point it may come down to for that, and how few for both eyes in VR. */
  lowest: number;
  lowestForEyes: number;
}
const TOO_SLOW: Pace[] = [{ frame: 1 / 34, lowest: 0.75, lowestForEyes: 3.4e5 }, { frame: 1 / 50, lowest: 1.25, lowestForEyes: 6e5 }];
/** More of them cost time and cannot be told apart behind film grain. */
const MOST_PIXELS = 2.8e6;
/** For both eyes. The lenses spread them so far that even this many can be told apart; more would cost the smoothness that VR needs. */
const EYE_PIXELS = 1.1e6;
/** What the two pictures are joined on may be as sharp as the screen. */
const SCREEN_PIXELS = 3.4e6;

/** Notices when a device cannot keep up. */
/** @param isAlways also while the film stands still: in VR nothing may ever be slow */
function PaceKeeper({ player, isAlways, onSlow }: { player: FlightPlayer; isAlways: boolean; onSlow: (pace: Pace) => void }) {
  const frames = useRef<number[]>([]);
  useFrame((_, delta) => {
    const { isPlaying, isWaiting } = player.getState();
    if (!(isPlaying || isAlways) || isWaiting) return;
    if (frames.current.push(delta) < FRAMES_TO_JUDGE) return;
    const typical = frames.current.sort((a, b) => a - b)[FRAMES_TO_JUDGE >> 1];
    frames.current = [];
    const slow = TOO_SLOW.find(({ frame }) => typical > frame);
    if (slow) onSlow(slow);
  }, -200);
  return null;
}

export function StarshipScene(props: StarshipSceneProps) {
  const { quality } = useView();
  const { studio, vr } = props;
  const isForEyes = vr?.mode === 'viewer';
  const sharpest = sharpestPicture(quality, MOST_PIXELS);
  const [sharpness, setSharpness] = useState(sharpest);
  // Fewer pixels, but a smooth flight
  const [eyePixels, setEyePixels] = useState(EYE_PIXELS);
  const drawLess = useCallback(({ lowest, lowestForEyes }: Pace) => {
    if (isForEyes) setEyePixels(now => Math.max(Math.min(now, lowestForEyes), now * BLURRIER ** 2));
    else setSharpness(now => Math.max(Math.min(now, lowest), now * BLURRIER));
  }, [isForEyes]);
  return (
    <Canvas
      style={studio ? { width: studio.width, height: studio.height } : undefined}
      dpr={studio?.pixelRatio ?? (isForEyes ? Math.min(window.devicePixelRatio, Math.sqrt(SCREEN_PIXELS / (window.innerWidth * window.innerHeight))) : sharpness)}
      frameloop={studio ? 'never' : 'always'}
      gl={{ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true }}
      shadows={{ type: THREE.PCFSoftShadowMap }}
      role="img"
      aria-label="Starship Flight 16 in 3D"
    >
      <Flying {...props} sharpest={sharpest} eyePixels={eyePixels} />
      {!studio && <PaceKeeper player={vr?.player ?? props.player} isAlways={isForEyes} onSlow={drawLess} />}
    </Canvas>
  );
}

