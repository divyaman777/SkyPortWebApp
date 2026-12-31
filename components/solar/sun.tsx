'use client';

/** The Sun: a disc that darkens towards its edge, and the glare around it. */

import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Vec3 } from '@/lib/frames';
import { roomIn } from '@/lib/phone/room';
import { BODIES, radiusKm } from '@/lib/solar/bodies';
import { positionOf } from '@/lib/solar/ephemeris';
import { getSolarView } from '@/lib/solar/solar-store';
import { solarFrame, toScene } from './solar-frame';

const SUN_RADIUS_KM = 695700;

const DISC_VERTEX = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vToEye;
  #include <common>
  #include <logdepthbuf_pars_vertex>
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vNormal = normalize(position);
    vToEye = -world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
    #include <logdepthbuf_vertex>
  }
`;
const DISC_FRAGMENT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vToEye;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  void main() {
    #include <logdepthbuf_fragment>
    float mu = max(0.0, dot(normalize(vNormal), normalize(vToEye)));
    // Measured limb darkening in red, green and blue light: the edge is dimmer and warmer
    vec3 light = vec3(1.0) - vec3(0.50, 0.60, 0.72) * (1.0 - mu);
    gl_FragColor = vec4(light * vec3(1.0, 0.985, 0.94), 1.0);
    #include <colorspace_fragment>
  }
`;

const GLARE_VERTEX = /* glsl */ `
  uniform vec2 uCentre; // clip space
  uniform vec2 uSize;
  varying vec2 vPlace;
  void main() {
    vPlace = position.xy * 2.0;
    gl_Position = vec4(uCentre + position.xy * uSize, 0.0, 1.0);
  }
`;
const GLARE_FRAGMENT = /* glsl */ `
  uniform float uStrength;
  uniform float uDisc; // radius of the Sun's disc, as a share of the glare's
  varying vec2 vPlace;
  void main() {
    float r = length(vPlace);
    float outside = max(0.0, r - uDisc);
    float halo = 0.014 / (0.012 + outside * outside * 6.0) * 0.5 + 0.16 * exp(-outside * 6.0);
    float fade = 1.0 - smoothstep(0.55, 1.0, r);
    gl_FragColor = vec4(vec3(1.0, 0.93, 0.8) * min(halo, 1.0) * fade * uStrength, 1.0);
    #include <colorspace_fragment>
  }
`;

const [position, projected] = [new THREE.Vector3(), new THREE.Vector3()];
const STRETCH_X = 0, STRETCH_Y = 5; // places in a projection matrix

/** Share of the Sun that no world covers, as seen from the camera. */
function uncovered(): number {
  const { eye, days } = solarFrame;
  const toSun = eye.map(x => -x) as Vec3;
  const sunDistance = Math.hypot(...toSun);
  const sunAngle = SUN_RADIUS_KM / sunDistance;
  let share = 1;
  for (const body of BODIES) {
    if (body.kind !== 'planet' && body.kind !== 'moon' && body.kind !== 'dwarf') continue;
    const at = positionOf(body.id, days);
    if (!at) continue;
    const offset = at.map((x, k) => x - eye[k]) as Vec3;
    const distance = Math.hypot(...offset);
    if (distance > sunDistance) continue;
    const angle = (radiusKm(body) ?? 0) / distance;
    if (angle < sunAngle * 0.05) continue;
    const cosine = (offset[0] * toSun[0] + offset[1] * toSun[1] + offset[2] * toSun[2]) / (distance * sunDistance);
    const apart = Math.acos(THREE.MathUtils.clamp(cosine, -1, 1));
    const covered = Math.min(1, (angle / sunAngle) ** 2);
    share = Math.min(share, 1 - covered * (1 - THREE.MathUtils.smoothstep(apart, Math.abs(angle - sunAngle), angle + sunAngle)));
  }
  return share;
}

export function SunDisc() {
  const mesh = useRef<THREE.Mesh>(null);
  const disc = useMemo(() => new THREE.ShaderMaterial({ vertexShader: DISC_VERTEX, fragmentShader: DISC_FRAGMENT }), []);
  useEffect(() => () => disc.dispose(), [disc]);
  useFrame(() => {
    if (!mesh.current) return;
    toScene([0, 0, 0], mesh.current.position);
    mesh.current.scale.setScalar(SUN_RADIUS_KM * solarFrame.unitsPerKm);
  });
  return (
    <mesh ref={mesh} material={disc} frustumCulled={false}>
      <sphereGeometry args={[1, 96, 48]} />
    </mesh>
  );
}

interface GlareProps {
  /** What is left of it behind something that the solar system knows nothing of, 0 to 1. */
  shareSeen?: () => number;
  /** The tangent of its angle; in a very wide picture it would otherwise fill half of the sky. */
  widest?: number;
}

export function SunGlare({ shareSeen = () => 1, widest = Infinity }: GlareProps) {
  const mesh = useRef<THREE.Mesh>(null);
  /** The tangent of its angle. */
  const spread = useRef(0);
  const glare = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: GLARE_VERTEX,
    fragmentShader: GLARE_FRAGMENT,
    uniforms: { uCentre: { value: new THREE.Vector2() }, uSize: { value: new THREE.Vector2() }, uStrength: { value: 1 }, uDisc: { value: 0 } },
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  }), []);
  useEffect(() => () => glare.dispose(), [glare]);

  useFrame(({ camera, size }) => {
    if (!mesh.current) return;
    toScene([0, 0, 0], position);
    const isAhead = position.dot(camera.getWorldDirection(ahead)) > 0;
    mesh.current.visible = isAhead;
    if (!isAhead) return;
    const discPx = (solarFrame.pixelsPerTangent * SUN_RADIUS_KM * solarFrame.unitsPerKm) / position.length();
    // Calmer when the Sun itself is what is being looked at
    const isSubject = getSolarView().focusId === 'sun';
    const reach = Math.max(Math.min(roomIn(size).height * (isSubject ? 0.1 : 0.42), widest * solarFrame.pixelsPerTangent), discPx * 2.2);
    spread.current = reach / solarFrame.pixelsPerTangent;
    glare.uniforms.uDisc.value = discPx / reach;
    glare.uniforms.uStrength.value = uncovered() * shareSeen();
  });

  /** Only now is it known through which lens it is seen: a picture for two eyes has two. */
  const fitLens = useCallback((_: unknown, __: unknown, camera: THREE.Camera) => {
    const { elements } = camera.projectionMatrix;
    projected.copy(position).project(camera);
    glare.uniforms.uCentre.value.set(projected.x, projected.y);
    glare.uniforms.uSize.value.set(elements[STRETCH_X], elements[STRETCH_Y]).multiplyScalar(2 * spread.current);
  }, [glare]);

  return (
    <mesh ref={mesh} material={glare} frustumCulled={false} renderOrder={20} raycast={() => null} onBeforeRender={fitLens}>
      <planeGeometry />
    </mesh>
  );
}

export const Sun = () => <><SunDisc /><SunGlare /></>;

const ahead = new THREE.Vector3();
