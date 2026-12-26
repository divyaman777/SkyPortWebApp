'use client';

/**
 * Meteors in the "My Sky" view. Each one is made up, but moves as a real one
 * of tonight's showers would: from the shower's radiant, at its speed, burning
 * up at the height where meteors do. They come far more often than in nature,
 * which the page says next to them (components/meteor-showers.tsx).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { eciToSceneAxes, j2000ToEci } from '@/lib/frames';
import { activeShowers, radiantOn, type MeteorShower } from '@/lib/meteor-showers';
import { getFrameDate } from '@/lib/sim-clock';
import { EARTH_RADIUS, UNITS_PER_KM } from '@/lib/space-scale';
import { useView } from '@/lib/view-store';
import { frameState } from './frame-state';
import { SceneLabel } from './scene-label';

const POOL = 10; // more than ever burn at once
const SECONDS_BETWEEN = { shortest: 1.2, longest: 5.5 };
const DARK_ENOUGH = 0.45; // share of the starlight that is left

/** Most meteors light up and burn out between about 120 and 80 km (American Meteor Society). */
const [BEGIN_KM, END_KM] = [108, 88];
const LONGEST_SECONDS = 2.4; // one that only grazes the air would cross the whole sky
const LOWEST_CLIMB = 0.08; // sine of the radiant's height below which hardly any are seen

/** Those of no shower: about a third of what one sees. Speeds between a gentle catch-up and a head-on hit. */
const SPORADIC_SHARE = 0.3;
const SPORADIC = { populationIndex: 3, slowestKmS: 12, fastestKmS: 70 };
const [BRIGHTEST, FAINTEST] = [-4, 4.5]; // magnitudes

const LABEL_DISTANCE = 900;
const REFRESH_MS = 5 * 60 * 1000;

const VERTEX = /* glsl */ `
  attribute vec3 aStart;
  attribute vec3 aPath;    // from where it lights up to where it goes out
  attribute vec4 aLook;    // birth, seconds alive, brightness, length of its trail as a share of the path
  uniform float uTime;
  uniform vec2 uScreen;    // pixels
  uniform float uPixelRatio;
  varying vec2 vAt;        // along the streak from tail to head, across it
  varying float vLight;
  void main() {
    float age = (uTime - aLook.x) / aLook.y;
    float head = clamp(age, 0.0, 1.0);
    float tail = clamp(age - aLook.w, 0.0, 1.0);
    vec4 from = projectionMatrix * viewMatrix * vec4(aStart + aPath * tail, 1.0);
    vec4 to = projectionMatrix * viewMatrix * vec4(aStart + aPath * head, 1.0);
    vAt = position.xy;
    // Brightens steadily, then goes out fast
    vLight = aLook.z * smoothstep(0.0, 0.55, age) * (1.0 - smoothstep(0.82, 1.0 + aLook.w, age));
    if (age <= 0.0 || tail >= 1.0 || from.w <= 0.0 || to.w <= 0.0) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    vec2 along = (to.xy / to.w - from.xy / from.w) * uScreen;
    along = length(along) > 0.01 ? normalize(along) : vec2(1.0, 0.0);
    float halfWidth = (1.6 + min(aLook.z, 4.0) * 0.55) * uPixelRatio;
    vec4 at = position.x > 0.5 ? to : from;
    vec2 offset = vec2(-along.y, along.x) * position.y * halfWidth + along * (position.x > 0.5 ? halfWidth : 0.0);
    at.xy += offset / uScreen * 2.0 * at.w;
    gl_Position = at;
  }
`;

const FRAGMENT = /* glsl */ `
  varying vec2 vAt;
  varying float vLight;
  void main() {
    float across = exp(-3.5 * vAt.y * vAt.y);
    float along = pow(clamp(vAt.x, 0.0, 1.0), 2.2) * (1.0 - smoothstep(0.985, 1.0, vAt.x));
    vec3 color = mix(vec3(0.72, 0.86, 1.0), vec3(1.0, 0.98, 0.94), smoothstep(0.75, 1.0, vAt.x));
    gl_FragColor = vec4(color * across * along * vLight, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

interface Source { direction: THREE.Vector3; speedKmS: number; populationIndex: number; weight: number }

const randomBetween = (from: number, to: number): number => from + Math.random() * (to - from);

/** A direction from which meteors of no shower come, above the horizon. */
function sporadicSource(up: THREE.Vector3): Source {
  const direction = new THREE.Vector3().randomDirection();
  if (direction.dot(up) < 0) direction.negate();
  return { direction, speedKmS: randomBetween(SPORADIC.slowestKmS, SPORADIC.fastestKmS), populationIndex: SPORADIC.populationIndex, weight: 1 };
}

function pickSource(showers: readonly Source[], up: THREE.Vector3): Source {
  // A radiant low in the sky gives fewer
  const risen = showers.map(source => ({ source, chance: source.weight * source.direction.dot(up) })).filter(({ source }) => source.direction.dot(up) > LOWEST_CLIMB);
  if (risen.length === 0 || Math.random() < SPORADIC_SHARE) return sporadicSource(up);
  let left = Math.random() * risen.reduce((sum, { chance }) => sum + chance, 0);
  return (risen.find(({ chance }) => (left -= chance) <= 0) ?? risen[0]).source;
}

const RATE_WHEN_VARIABLE = 1;
/** Without this the great showers would leave nothing to see of a weak one. */
const weightOf = ({ hourlyRate }: MeteorShower): number => Math.sqrt(hourlyRate ?? RATE_WHEN_VARIABLE);

const sceneDirection = (shower: MeteorShower, date: Date): THREE.Vector3 =>
  new THREE.Vector3(...eciToSceneAxes(j2000ToEci(radiantOn(shower, date), date)));

/** Fainter ones are more numerous, by the population index for each magnitude. */
function randomMagnitude(populationIndex: number): number {
  return Math.max(BRIGHTEST, FAINTEST + Math.log(1 - Math.random()) / Math.log(populationIndex));
}

/** The same compressed response of the eye as for the stars (sky.tsx). */
const brightnessOf = (magnitude: number): number => Math.min(6, Math.max(0.35, 10 ** (-0.22 * (magnitude - 2.6))));

interface Meteor { start: THREE.Vector3; path: THREE.Vector3; seconds: number; brightness: number; trail: number }

/** Somewhere in the part of the sky that is in view; null if this try leads nowhere. */
function createMeteor(camera: THREE.Camera, up: THREE.Vector3, showers: readonly Source[]): Meteor | null {
  const gaze = camera.getWorldDirection(new THREE.Vector3());
  const toMiddle = gaze.addScaledVector(new THREE.Vector3().randomDirection(), 0.75).normalize();
  const climb = toMiddle.dot(up);
  if (climb < 0.12) return null; // behind the haze and the horizon
  const middleKm = (BEGIN_KM + END_KM) / 2;
  const earthKm = EARTH_RADIUS / UNITS_PER_KM;
  const reachKm = Math.sqrt((earthKm * climb) ** 2 + 2 * earthKm * middleKm + middleKm ** 2) - earthKm * climb;
  const middle = camera.position.clone().addScaledVector(toMiddle, reachKm * UNITS_PER_KM);

  const { direction, speedKmS, populationIndex } = pickSource(showers, up);
  const fall = Math.max(LOWEST_CLIMB, direction.dot(up));
  const seconds = Math.min(LONGEST_SECONDS, (BEGIN_KM - END_KM) / fall / speedKmS);
  const path = direction.clone().multiplyScalar(-speedKmS * seconds * UNITS_PER_KM);
  const glowSeconds = 0.12 + 0.18 * Math.random();
  return {
    start: middle.addScaledVector(path, -0.5), path, seconds,
    brightness: brightnessOf(randomMagnitude(populationIndex)), trail: Math.min(0.8, glowSeconds / seconds),
  };
}

function createPool(): THREE.InstancedBufferGeometry {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute('aStart', new THREE.InstancedBufferAttribute(new Float32Array(POOL * 3), 3));
  geometry.setAttribute('aPath', new THREE.InstancedBufferAttribute(new Float32Array(POOL * 3), 3));
  geometry.setAttribute('aLook', new THREE.InstancedBufferAttribute(new Float32Array(POOL * 4).fill(-1), 4));
  geometry.instanceCount = POOL;
  return geometry;
}

function Streaks({ sources }: { sources: readonly Source[] }) {
  const geometry = useMemo(createPool, []);
  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT,
    uniforms: { uTime: { value: 0 }, uScreen: { value: new THREE.Vector2(1, 1) }, uPixelRatio: { value: 1 } },
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  }), []);
  const next = useRef({ at: 0, slot: 0 });
  useEffect(() => () => {
    geometry.dispose();
    material.dispose();
  }, [geometry, material]);

  useFrame(({ camera, clock, gl }) => {
    const now = clock.elapsedTime;
    material.uniforms.uTime.value = now;
    material.uniforms.uPixelRatio.value = gl.getPixelRatio();
    gl.getDrawingBufferSize(material.uniforms.uScreen.value);
    if (now < next.current.at || frameState.skyDarkness < DARK_ENOUGH) return;
    const meteor = createMeteor(camera, camera.position.clone().normalize(), sources);
    if (!meteor) return;
    const { slot } = next.current;
    next.current = { at: now + randomBetween(SECONDS_BETWEEN.shortest, SECONDS_BETWEEN.longest), slot: (slot + 1) % POOL };
    const { aStart, aPath, aLook } = geometry.attributes as Record<string, THREE.InstancedBufferAttribute>;
    aStart.setXYZ(slot, ...meteor.start.toArray());
    aPath.setXYZ(slot, ...meteor.path.toArray());
    aLook.setXYZW(slot, now, meteor.seconds, meteor.brightness * frameState.skyDarkness, meteor.trail);
    for (const attribute of [aStart, aPath, aLook]) attribute.needsUpdate = true;
  });

  return <mesh geometry={geometry} material={material} renderOrder={40} frustumCulled={false} raycast={() => null} />;
}

/** Names the points the showers come from. */
function Radiants({ showers, date }: { showers: readonly MeteorShower[]; date: Date }) {
  const group = useRef<THREE.Group>(null);
  useFrame(({ camera }) => { group.current?.position.copy(camera.position); });
  return (
    <group ref={group}>
      {showers.map(shower => (
        <SceneLabel key={shower.id} position={sceneDirection(shower, date).multiplyScalar(LABEL_DISTANCE).toArray()}>
          <div className="flex flex-col items-center font-mono text-[10px] text-[#a9d2ff] whitespace-nowrap">
            <span className="text-sm leading-none" aria-hidden>✶</span>
            <span className="opacity-80">{shower.name} come from here</span>
          </div>
        </SceneLabel>
      ))}
    </group>
  );
}

export function Meteors() {
  const { cameraMode, showMeteors, reducedMotion } = useView();
  const isShown = cameraMode === 'sky' && showMeteors;
  const [date, setDate] = useState(() => getFrameDate());
  useFrame(() => {
    const now = getFrameDate();
    if (isShown && Math.abs(now.getTime() - date.getTime()) > REFRESH_MS) setDate(now);
  });
  const showers = useMemo(() => (isShown ? activeShowers(date) : []), [isShown, date]);
  const sources = useMemo(() => showers.map((shower): Source => ({
    direction: sceneDirection(shower, date), speedKmS: shower.speedKmS, populationIndex: shower.populationIndex, weight: weightOf(shower),
  })), [showers, date]);
  if (!isShown) return null;
  return (
    <>
      {!reducedMotion && <Streaks sources={sources} />}
      <Radiants showers={showers} date={date} />
    </>
  );
}
