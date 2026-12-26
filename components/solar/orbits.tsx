'use client';

/**
 * Orbit lines. Closed orbits are drawn from the ellipse a body follows now, as
 * offsets from the body itself, so the line runs through it however close the
 * camera gets. Comets passing once and spacecraft get their recorded path.
 */

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BODIES, type SolarBody } from '@/lib/solar/bodies';
import { arrivalDay, AU_KM, hostOf, offsetFromHost, positionOf, recordedSpan, useSolarData, velocityOf } from '@/lib/solar/ephemeris';
import { anomalyAt, orbitShape, type OrbitShape } from '@/lib/solar/orbit-shape';
import { samplePath } from '@/lib/solar/path-samples';
import { useSolarView } from '@/lib/solar/solar-store';
import { solarFrame, toScene, toSceneAxes } from './solar-frame';

const VERTEX = /* glsl */ `
  attribute float turn;  // -pi .. pi around the ellipse, 0 = at the body
  uniform float uStart;  // eccentric anomaly of the body
  uniform vec3 uLong;    // half axes, scene units
  uniform vec3 uShort;
  varying float vBehind;
  #include <common>
  #include <logdepthbuf_pars_vertex>
  void main() {
    // cos(E + turn) - cos(E) and sin(E + turn) - sin(E), without losing digits near the body
    float half_ = 0.5 * turn;
    float chord = 2.0 * sin(half_);
    vec3 offset = uLong * (-sin(uStart + half_) * chord) + uShort * (cos(uStart + half_) * chord);
    vBehind = turn < 0.0 ? 1.0 + turn / 3.14159265 : 0.0;
    gl_Position = projectionMatrix * viewMatrix * vec4(modelMatrix[3].xyz + offset, 1.0);
    #include <logdepthbuf_vertex>
  }
`;

const FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vBehind;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  void main() {
    #include <logdepthbuf_fragment>
    // Brighter where the body has just been
    gl_FragColor = vec4(uColor, uOpacity * (0.32 + 0.68 * vBehind * vBehind));
    #include <colorspace_fragment>
  }
`;

const POINTS = 720;

/** Points crowd together near the body, where the camera may be. */
function ellipseGeometry(): THREE.BufferGeometry {
  const turns = Float32Array.from({ length: POINTS + 1 }, (_, k) => {
    const s = (k / POINTS) * 2 - 1;
    return Math.PI * (0.15 * s + 0.85 * s * s * s);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('turn', new THREE.BufferAttribute(turns, 1));
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array((POINTS + 1) * 3), 3));
  return geometry;
}

const REFRESH_SHARE = 0.002; // of a turn: the ellipse itself changes slowly
const centre = new THREE.Vector3();

function Ellipse({ body, geometry, isSelected }: { body: SolarBody; geometry: THREE.BufferGeometry; isSelected: boolean }) {
  const line = useRef<THREE.Line>(null);
  const shape = useRef<{ value: OrbitShape | null; days: number; validFor: number }>({ value: null, days: NaN, validFor: 0 });
  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: {
      uStart: { value: 0 }, uLong: { value: new THREE.Vector3() }, uShort: { value: new THREE.Vector3() },
      uColor: { value: new THREE.Color(body.color) }, uOpacity: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
  }), [body]);
  useEffect(() => () => material.dispose(), [material]);
  const object = useMemo(() => {
    const created = new THREE.Line(geometry, material);
    created.frustumCulled = false;
    created.renderOrder = 1;
    return created;
  }, [geometry, material]);

  useFrame(() => {
    if (!line.current) return;
    line.current.visible = false;
    const { days, unitsPerKm } = solarFrame;
    const position = positionOf(body.id, days);
    const host = hostOf(body.id, days);
    const offset = host ? offsetFromHost(body.id, days) : position;
    if (!position || !offset || (body.kind === 'craft' && !host)) return;

    if (!(Math.abs(days - shape.current.days) < shape.current.validFor)) {
      const velocity = velocityOf(body.id, days);
      const value = velocity && orbitShape(body.id, host, offset, velocity);
      shape.current = { value, days, validFor: (body.facts.yearDays ?? 1000) * REFRESH_SHARE };
    }
    const ellipse = shape.current.value;
    if (!ellipse) return;
    const size = ellipse.a * unitsPerKm;
    const visibility = host ? moonOrbitVisibility(size) : THREE.MathUtils.smoothstep(size, 0.004, 0.02) * (isSelected ? 1 : planetLineStrength());
    if (visibility <= 0) return;

    const { uniforms } = material;
    uniforms.uStart.value = anomalyAt(ellipse, offset);
    toSceneAxes(ellipse.p, uniforms.uLong.value).multiplyScalar(size);
    toSceneAxes(ellipse.q, uniforms.uShort.value).multiplyScalar(size * Math.sqrt(1 - ellipse.e ** 2));
    uniforms.uOpacity.value = visibility * (isSelected ? 0.95 : body.kind === 'planet' ? 0.6 : 0.34);
    toScene(position, line.current.position);
    line.current.visible = true;
  });

  return <primitive ref={line} object={object} visible={false} />;
}

/** Beside a moon or a spacecraft, the great orbits are only a faint backdrop. */
const planetLineStrength = () => 1 - 0.75 * THREE.MathUtils.smoothstep(Math.log10(solarFrame.unitsPerKm * AU_KM), 1.5, 3);

/** Moon orbits appear when their planet is near and give way when it is far too close. */
const moonOrbitVisibility = (size: number) => THREE.MathUtils.smoothstep(size, 0.02, 0.08);

// ─── Recorded paths ──────────────────────────────────────────

const PATH_POINTS = 2000;

function RecordedPath({ body }: { body: SolarBody }) {
  const line = useRef<THREE.Line>(null);
  const paths = useSolarData();
  const span = recordedSpan(body.id);

  const path = useMemo(
    () => span && samplePath(time => positionOf(body.id, time), span[0], arrivalDay(body.id) ?? span[1], PATH_POINTS),
    [body.id, paths], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const object = useMemo(() => {
    const geometry = new THREE.BufferGeometry();
    const count = path?.points.length ?? 0;
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage));
    const created = new THREE.Line(geometry, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false }));
    created.frustumCulled = false;
    created.renderOrder = 1;
    return created;
  }, [path]);
  useEffect(() => () => {
    object.geometry.dispose();
    (object.material as THREE.Material).dispose();
  }, [object]);

  useFrame(() => {
    if (!path) return;
    const positions = object.geometry.attributes.position as THREE.BufferAttribute;
    const colors = object.geometry.attributes.color as THREE.BufferAttribute;
    const tint = pathTint.set(body.color);
    const strength = planetLineStrength();
    // The line runs through the body itself, however close the camera is
    const here = positionOf(body.id, solarFrame.days);
    const hereIndex = path.times.findLastIndex(time => time <= solarFrame.days);
    path.points.forEach((point, k) => {
      toScene(k === hereIndex && here ? here : point, centre);
      positions.setXYZ(k, centre.x, centre.y, centre.z);
      const isPast = path.times[k] <= solarFrame.days;
      colors.setXYZW(k, tint.r, tint.g, tint.b, (isPast ? 0.9 : 0.28) * strength);
    });
    positions.needsUpdate = colors.needsUpdate = true;
  });

  return path && <primitive ref={line} object={object} />;
}

const pathTint = new THREE.Color();

// ─── Composition ─────────────────────────────────────────────

const ALWAYS_SHOWN = ['planet', 'moon'];
const DWARFS_SHOWN = ['ceres', 'pluto', 'eris', 'haumea', 'makemake'];

export function Orbits() {
  const { showOrbits, selectedId } = useSolarView();
  const geometry = useMemo(ellipseGeometry, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const selected = BODIES.find(({ id }) => id === selectedId);
  const drawsPath = selected && (selected.kind === 'craft' || selected.kind === 'interstellar' || ['neowise', 'c2026-o1', 'c2026-c1', 'c2025-y1', 'tsuchinshan-atlas', 'hale-bopp'].includes(selected.id));
  return (
    <>
      {BODIES
        .filter(body => body.kind !== 'star' && !(drawsPath && body.id === selectedId))
        .filter(body => body.id === selectedId || (showOrbits && (ALWAYS_SHOWN.includes(body.kind) || DWARFS_SHOWN.includes(body.id))))
        .map(body => <Ellipse key={body.id} body={body} geometry={geometry} isSelected={body.id === selectedId} />)}
      {drawsPath && <RecordedPath key={selected.id} body={selected} />}
      {drawsPath && arrivalDay(selected.id) !== null && <Ellipse body={selected} geometry={geometry} isSelected />}
    </>
  );
}
