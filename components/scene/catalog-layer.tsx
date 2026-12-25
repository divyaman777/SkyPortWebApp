'use client';

/**
 * Draws the full satellite catalogue in one batch. A worker supplies exact
 * SGP4 positions and velocities for two moments around "now"; the GPU
 * interpolates between them with a cubic, which stays within ~300 m even at
 * 1000x speed. Starlink mode highlights those satellites and their estimated
 * laser links.
 */

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { isCatalogUsable, type Catalog, type CatalogEntry } from '@/lib/catalog';
import type { CatalogKeyframe, CatalogRequest } from '@/lib/catalog.worker';
import { categoryColors, type SatelliteCategory } from '@/lib/satellite-data';
import { getClockSnapshot, getFrameDate } from '@/lib/sim-clock';
import { EARTH_RADIUS, getScaleBlend, SCALE_GLSL, sceneRadius } from '@/lib/space-scale';
import { FIRST_LASER_NORAD_ID, isStarlink } from '@/lib/starlink-links';
import { isOverview, useView } from '@/lib/view-store';
import { frameState } from './frame-state';
import { isBehindEarth } from './scene-label';

const TEXTURE_WIDTH = 128;
const LINK_REFRESH_MS = 2 * 60000; // simulated time
const LINK_OPACITY = 0.13;
/** Below this apparent Earth radius the dots would merge into a white shell. */
const CROWDED_BELOW_PX = 130;
const CATEGORIES = Object.keys(categoryColors) as SatelliteCategory[];

/** Simulated seconds between keyframes: wider when time runs faster. */
const keyframeStepMs = (rate: number): number => (rate >= 1000 ? 300 : rate >= 10 ? 120 : 30) * 1000;

// ─── Shaders ─────────────────────────────────────────────────

const POSITION_GLSL = /* glsl */ `
  uniform sampler2D uPositionA;
  uniform sampler2D uVelocityA;
  uniform sampler2D uPositionB;
  uniform sampler2D uVelocityB;
  uniform float uPhase;       // 0 at keyframe A, 1 at keyframe B
  uniform float uSpanSeconds;
  uniform float uScaleBlend;
  ${SCALE_GLSL}

  /** Inertial km; w = 0 if there is no valid position. */
  vec4 satelliteKm(float index) {
    int i = int(index);
    ivec2 cell = ivec2(i % ${TEXTURE_WIDTH}, i / ${TEXTURE_WIDTH});
    vec4 a = texelFetch(uPositionA, cell, 0);
    vec4 b = texelFetch(uPositionB, cell, 0);
    vec3 va = texelFetch(uVelocityA, cell, 0).xyz * uSpanSeconds;
    vec3 vb = texelFetch(uVelocityB, cell, 0).xyz * uSpanSeconds;
    float t = uPhase, t2 = t * t, t3 = t2 * t;
    return vec4(
      (2.0 * t3 - 3.0 * t2 + 1.0) * a.xyz + (t3 - 2.0 * t2 + t) * va +
      (3.0 * t2 - 2.0 * t3) * b.xyz + (t3 - t2) * vb,
      a.w * b.w);
  }

  vec3 toScene(vec3 km) {
    float d = length(km);
    return vec3(km.x, km.z, -km.y) * (sceneRadius(d, uScaleBlend) / d);
  }
`;

const POINTS_VERTEX = /* glsl */ `
  attribute float satIndex;
  attribute float category;
  attribute float starlink;
  uniform vec3 uColors[${CATEGORIES.length}];
  uniform float uShown[${CATEGORIES.length}];
  uniform vec3 uSunDirection;
  uniform float uStarlinkMode;
  uniform float uPixelRatio;
  uniform float uOpacity;
  varying vec4 vColor;
  ${POSITION_GLSL}

  void main() {
    int c = int(category);
    vec4 km = satelliteKm(satIndex);
    float featured = uStarlinkMode * starlink;
    if (km.w == 0.0 || max(uShown[c], featured) == 0.0) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0); // off screen
      return;
    }
    vec3 position = toScene(km.xyz);
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * view;

    // Dim in Earth's shadow, where satellites really are invisible
    float towardsSun = dot(vec3(km.x, km.z, -km.y), uSunDirection);
    float offAxis = length(vec3(km.x, km.z, -km.y) - towardsSun * uSunDirection);
    float lit = (towardsSun < 0.0 && offAxis < 6371.0) ? 0.35 : 1.0;

    float nearness = clamp(0.35 / -view.z, 0.0, 2.5);
    gl_PointSize = (1.7 + featured * 1.3 + nearness) * uPixelRatio;
    float emphasis = mix(1.0, mix(0.18, 1.6, starlink), uStarlinkMode);
    vec3 color = mix(uColors[c], vec3(0.72, 0.86, 1.0), featured);
    vColor = vec4(color, uOpacity * lit * emphasis);
  }
`;

const POINTS_FRAGMENT = /* glsl */ `
  varying vec4 vColor;
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    gl_FragColor = vec4(vColor.rgb, vColor.a * (1.0 - smoothstep(0.45, 1.0, r)));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const LINKS_VERTEX = /* glsl */ `
  attribute float satIndex;
  varying float vAlpha;
  ${POSITION_GLSL}
  void main() {
    vec4 km = satelliteKm(satIndex);
    vAlpha = km.w;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(toScene(km.xyz), 1.0);
  }
`;

const LINKS_FRAGMENT = /* glsl */ `
  uniform float uOpacity;
  varying float vAlpha;
  void main() {
    if (vAlpha < 1.0) discard;
    gl_FragColor = vec4(vec3(0.31, 0.76, 0.97) * uOpacity, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// ─── Keyframe timeline ───────────────────────────────────────

/** Keeps the worker one step ahead of the clock and brackets the current time. */
class KeyframeTimeline {
  private worker: Worker;
  private frames: CatalogKeyframe[] = [];
  private isWaiting = false;
  private linksComputedAt = -Infinity;
  wantsLinks = false;
  onLinks: (links: Uint32Array) => void = () => {};

  constructor(entries: CatalogEntry[], texelCount: number) {
    this.worker = new Worker(new URL('../../lib/catalog.worker.ts', import.meta.url), { type: 'module' });
    const laserSats = Uint32Array.from(
      entries.flatMap((entry, i) => (isStarlink(entry.name) && entry.noradId >= FIRST_LASER_NORAD_ID ? [i] : [])),
    );
    this.send({ type: 'load', lines: entries.map(e => [e.line1, e.line2]), laserSats, texelCount });
    this.worker.onmessage = ({ data }: MessageEvent<CatalogKeyframe>) => {
      this.isWaiting = false;
      this.frames.push(data);
      if (data.links) {
        this.linksComputedAt = data.ms;
        this.onLinks(data.links);
      }
    };
  }

  private send(request: CatalogRequest): void {
    this.worker.postMessage(request);
  }

  /** The keyframes on either side of `ms`, or the closest available pair. */
  at(ms: number, stepMs: number): [CatalogKeyframe, CatalogKeyframe] | null {
    const { frames } = this;
    while (frames.length > 2 && frames[1].ms <= ms) frames.shift();

    const last = frames[frames.length - 1];
    const isLost = !last || ms < frames[0].ms || ms > last.ms + 3 * stepMs;
    if (!this.isWaiting) {
      if (isLost) {
        frames.length = 0;
        this.request(Math.floor(ms / stepMs) * stepMs);
      } else if (last.ms < ms + 1.5 * stepMs) {
        this.request(last.ms + stepMs);
      }
    }
    return frames.length >= 2 ? [frames[0], frames[1]] : null;
  }

  private request(ms: number): void {
    this.isWaiting = true;
    const withLinks = this.wantsLinks && Math.abs(ms - this.linksComputedAt) > LINK_REFRESH_MS;
    this.send({ type: 'keyframe', ms, withLinks });
  }

  dispose(): void {
    this.worker.terminate();
  }
}

// ─── Picking ─────────────────────────────────────────────────

export interface CatalogPicker {
  /** The visible satellite nearest to a point in client pixels. */
  pick: (clientX: number, clientY: number, radiusPx: number) => CatalogEntry | null;
}

const candidate = new THREE.Vector3();
const projected = new THREE.Vector3();

interface PickContext {
  pair: [CatalogKeyframe, CatalogKeyframe];
  phase: number;
  isShown: (index: number) => boolean;
  camera: THREE.Camera;
  canvas: HTMLCanvasElement;
}

function pickNearest(count: number, x: number, y: number, radiusPx: number, context: PickContext): number {
  const { pair: [a, b], phase: t, isShown, camera, canvas } = context;
  const rect = canvas.getBoundingClientRect();
  const span = (b.ms - a.ms) / 1000;
  const [t2, t3] = [t * t, t * t * t];
  const weights = [2 * t3 - 3 * t2 + 1, (t3 - 2 * t2 + t) * span, 3 * t2 - 2 * t3, (t3 - t2) * span];
  let best = -1;
  let bestDistance = radiusPx;

  for (let i = 0; i < count; i++) {
    const o = i * 4;
    if (a.positions[o + 3] * b.positions[o + 3] === 0 || !isShown(i)) continue;
    const axis = (k: number) =>
      weights[0] * a.positions[o + k] + weights[1] * a.velocities[o + k] +
      weights[2] * b.positions[o + k] + weights[3] * b.velocities[o + k];
    const [kx, ky, kz] = [axis(0), axis(1), axis(2)];
    const distance = Math.hypot(kx, ky, kz);
    candidate.set(kx, kz, -ky).multiplyScalar(sceneRadius(distance) / distance);

    projected.copy(candidate).project(camera);
    if (projected.z > 1 || projected.z < -1) continue;
    const px = rect.left + ((projected.x + 1) / 2) * rect.width;
    const py = rect.top + ((1 - projected.y) / 2) * rect.height;
    const offset = Math.hypot(px - x, py - y);
    if (offset < bestDistance && !isBehindEarth(camera.position, candidate)) {
      bestDistance = offset;
      best = i;
    }
  }
  return best;
}

// ─── Component ───────────────────────────────────────────────

const dataTexture = (texels: Float32Array): THREE.DataTexture => {
  const texture = new THREE.DataTexture(
    texels as Float32Array<ArrayBuffer>, TEXTURE_WIDTH, texels.length / 4 / TEXTURE_WIDTH, THREE.RGBAFormat, THREE.FloatType,
  );
  texture.needsUpdate = true;
  return texture;
};

interface CatalogLayerProps {
  catalog: Catalog;
  filters: Record<SatelliteCategory, boolean>;
  isStarlinkMode: boolean;
  /** Indices to keep when searching; null shows everything. */
  matches: Set<number> | null;
  isAnySelected: boolean;
  picker: { current: CatalogPicker | null };
}

export function CatalogLayer({ catalog, filters, isStarlinkMode, matches, isAnySelected, picker }: CatalogLayerProps) {
  const { entries } = catalog;
  const { camera, gl } = useThree();
  const pixelRatio = useThree(state => state.viewport.dpr);
  const { cameraMode, showCatalog } = useView();
  const root = useRef<THREE.Group>(null);

  const texelCount = Math.ceil(entries.length / TEXTURE_WIDTH) * TEXTURE_WIDTH;
  const starlinks = useMemo(() => entries.map(entry => isStarlink(entry.name)), [entries]);

  const shared = useMemo(() => {
    const empty = dataTexture(new Float32Array(texelCount * 4));
    return {
      uPositionA: { value: empty }, uVelocityA: { value: empty },
      uPositionB: { value: empty }, uVelocityB: { value: empty },
      uPhase: { value: 0 }, uSpanSeconds: { value: 1 }, uScaleBlend: { value: 0 },
    };
  }, [texelCount]);

  const points = useMemo(() => {
    const geometry = new THREE.BufferGeometry();
    const count = entries.length;
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3)); // unused, sets the count
    geometry.setAttribute('satIndex', new THREE.BufferAttribute(Float32Array.from({ length: count }, (_, i) => i), 1));
    geometry.setAttribute('category', new THREE.BufferAttribute(Float32Array.from(entries, e => CATEGORIES.indexOf(e.category)), 1));
    geometry.setAttribute('starlink', new THREE.BufferAttribute(Float32Array.from(starlinks, s => (s ? 1 : 0)), 1));
    const material = new THREE.ShaderMaterial({
      vertexShader: POINTS_VERTEX,
      fragmentShader: POINTS_FRAGMENT,
      uniforms: {
        ...shared,
        uColors: { value: CATEGORIES.map(category => new THREE.Color(categoryColors[category])) },
        uShown: { value: CATEGORIES.map(() => 1) },
        uSunDirection: { value: frameState.sunDirection },
        uStarlinkMode: { value: 0 },
        uPixelRatio: { value: 1 },
        uOpacity: { value: 0.6 },
      },
      transparent: true,
      depthWrite: false,
    });
    const object = new THREE.Points(geometry, material);
    object.frustumCulled = false;
    object.raycast = () => {};
    object.renderOrder = 3;
    return object;
  }, [entries, starlinks, shared]);

  const links = useMemo(() => {
    const material = new THREE.ShaderMaterial({
      vertexShader: LINKS_VERTEX,
      fragmentShader: LINKS_FRAGMENT,
      uniforms: { ...shared, uOpacity: { value: LINK_OPACITY } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const object = new THREE.LineSegments(new THREE.BufferGeometry(), material);
    object.frustumCulled = false;
    object.raycast = () => {};
    object.renderOrder = 3;
    return object;
  }, [shared]);

  // A search narrows the drawn points without touching the worker
  useEffect(() => {
    points.geometry.setIndex(matches ? [...matches] : null);
  }, [points, matches]);

  useEffect(() => {
    points.material.uniforms.uShown.value = CATEGORIES.map(category => (filters[category] ? 1 : 0));
    points.material.uniforms.uStarlinkMode.value = isStarlinkMode ? 1 : 0;
    points.material.uniforms.uPixelRatio.value = pixelRatio;
  }, [points, filters, isStarlinkMode, pixelRatio]);

  // Step back while one satellite is being looked at
  const opacity = isAnySelected && isOverview(cameraMode) ? 0.22 : 0.6;

  const timeline = useRef<KeyframeTimeline | null>(null);
  const textures = useRef(new Map<CatalogKeyframe, [THREE.DataTexture, THREE.DataTexture]>());
  const current = useRef<{ pair: [CatalogKeyframe, CatalogKeyframe]; phase: number } | null>(null);

  useEffect(() => {
    const created = new KeyframeTimeline(entries, texelCount);
    created.onLinks = pairs => {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pairs.length * 3), 3));
      geometry.setAttribute('satIndex', new THREE.BufferAttribute(Float32Array.from(pairs), 1));
      links.geometry.dispose();
      links.geometry = geometry;
    };
    timeline.current = created;
    const held = textures.current;
    return () => {
      created.dispose();
      timeline.current = null;
      current.current = null;
      held.forEach(pair => pair.forEach(texture => texture.dispose()));
      held.clear();
    };
  }, [entries, texelCount, links]);

  useEffect(() => () => {
    points.geometry.dispose();
    points.material.dispose();
  }, [points]);
  useEffect(() => () => {
    links.geometry.dispose();
    links.material.dispose();
  }, [links]);

  const isActive = showCatalog || isStarlinkMode;

  useFrame(({ camera, size }) => {
    if (!root.current || !timeline.current) return;
    const ms = getFrameDate().getTime();
    const isCurrent = isCatalogUsable(catalog, ms);
    if (!isActive || !isCurrent) {
      root.current.visible = false;
      current.current = null;
      return;
    }

    timeline.current.wantsLinks = isStarlinkMode;
    const pair = timeline.current.at(ms, keyframeStepMs(getClockSnapshot().rate));
    root.current.visible = pair !== null;
    if (!pair) return;
    // In a daytime sky they are really invisible; leave just a hint of them
    const halfHeight = Math.tan(THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov / 2));
    const earthPx = (EARTH_RADIUS / camera.position.length() / halfHeight) * (size.height / 2);
    const uncrowded = Math.min(1, earthPx / CROWDED_BELOW_PX) ** 1.6;
    points.material.uniforms.uOpacity.value = opacity * THREE.MathUtils.lerp(0.35, 1, frameState.skyDarkness) * uncrowded;

    const texturesFor = (keyframe: CatalogKeyframe) => {
      let made = textures.current.get(keyframe);
      if (!made) {
        made = [dataTexture(keyframe.positions), dataTexture(keyframe.velocities)];
        textures.current.set(keyframe, made);
      }
      return made;
    };
    const [a, b] = pair;
    [shared.uPositionA.value, shared.uVelocityA.value] = texturesFor(a);
    [shared.uPositionB.value, shared.uVelocityB.value] = texturesFor(b);
    for (const [keyframe, made] of textures.current) {
      if (keyframe === a || keyframe === b) continue;
      made.forEach(texture => texture.dispose());
      textures.current.delete(keyframe);
    }

    const phase = THREE.MathUtils.clamp((ms - a.ms) / (b.ms - a.ms), 0, 1);
    shared.uPhase.value = phase;
    shared.uSpanSeconds.value = (b.ms - a.ms) / 1000;
    shared.uScaleBlend.value = getScaleBlend();
    links.visible = isStarlinkMode;
    current.current = { pair, phase };
  });

  useEffect(() => {
    const isShown = (i: number) =>
      (matches === null || matches.has(i)) &&
      ((isStarlinkMode && starlinks[i]) || (showCatalog && filters[entries[i].category]));
    picker.current = {
      pick: (x, y, radiusPx) => {
        if (!current.current) return null;
        const index = pickNearest(entries.length, x, y, radiusPx, { ...current.current, isShown, camera, canvas: gl.domElement });
        return index < 0 ? null : entries[index];
      },
    };
    return () => { picker.current = null; };
  }, [picker, entries, starlinks, matches, filters, isStarlinkMode, showCatalog, camera, gl]);

  return (
    <group ref={root} visible={false}>
      <primitive object={points} />
      <primitive object={links} />
    </group>
  );
}
