'use client';

/**
 * What only shows from behind Saturn: its air lit up along the edge by the Sun
 * behind it, and the Earth as a small blue dot, with a fine ring to find it by.
 */

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { smoothSteps } from '@/lib/ride/curves';
import { startOf } from '@/lib/ride/film';
import { getBody } from '@/lib/solar/bodies';
import { positionOf } from '@/lib/solar/ephemeris';
import { axesOf } from '@/lib/solar/orientation';
import type { Vec3 } from '@/lib/frames';
import { solarFrame, toScene, toSceneAxes } from '../solar/solar-frame';
import { rideFrame } from './ride-frame';

const SATURN = getBody('saturn')!;
const AIR = 1.014; // top of the air that is drawn, in Saturn's radii

const AIR_VERTEX = /* glsl */ `
  uniform mat3 uToBall;   // scene axes -> axes in which Saturn is a ball of radius 1
  varying vec3 vDirection;
  varying vec3 vSeen;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vSeen = world.xyz; // the camera sits at the origin
    vDirection = uToBall * world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;
const AIR_FRAGMENT = /* glsl */ `
  uniform vec3 uEye;      // the camera, on the ball's axes
  uniform vec3 uSun;
  uniform float uBacklight;
  varying vec3 vDirection;
  varying vec3 vSeen;
  void main() {
    vec3 dir = normalize(vDirection);
    float nearest = length(uEye - dot(uEye, dir) * dir); // of the line of sight to Saturn's middle
    float height = (nearest - 1.0) / ${(AIR - 1).toFixed(4)};
    float light = exp(-max(height, 0.0) * 5.5) * smoothstep(-0.1, 0.02, height) * smoothstep(1.0, 0.7, height);
    // Brightest where the Sun is hiding
    float fromSun = distance(normalize(vSeen), uSun) * length(uEye);
    light *= 0.22 + 2.6 * exp(-fromSun * fromSun * 2.2);
    gl_FragColor = vec4(vec3(1.0, 0.86, 0.62) * light * uBacklight, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const [position, north, prime, side, toSun, toEye] = Array.from({ length: 6 }, () => new THREE.Vector3());
const turn = new THREE.Matrix4();
const shape = new THREE.Matrix4();

function SaturnAir() {
  const mesh = useRef<THREE.Mesh>(null);
  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: AIR_VERTEX, fragmentShader: AIR_FRAGMENT, side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
    uniforms: { uToBall: { value: new THREE.Matrix3() }, uEye: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3() }, uBacklight: { value: 0 } },
  }), []);
  useEffect(() => () => material.dispose(), [material]);

  useFrame(() => {
    const { shot } = rideFrame;
    const saturn = positionOf('saturn', solarFrame.days);
    if (!mesh.current || !saturn || !shot) return;
    toScene(saturn, position);
    toSceneAxes(saturn.map(x => -x) as Vec3, toSun).normalize();
    // Towards the Sun or away from it: only seen against the light
    const backlight = smoothSteps(-toEye.copy(position).normalize().negate().dot(toSun), 0.55, 0.98);
    mesh.current.visible = shot.act === 'saturn' && backlight > 0;
    if (!mesh.current.visible) return;
    const axes = axesOf(SATURN, solarFrame.days);
    toSceneAxes(axes.north, north);
    toSceneAxes(axes.prime, prime);
    turn.makeBasis(prime, north, side.crossVectors(prime, north));
    const [a, b, c] = SATURN.facts.radiiKm ?? [58232, 58232, 58232];
    const size = new THREE.Vector3(a, c, b).multiplyScalar(solarFrame.unitsPerKm);
    mesh.current.position.copy(position);
    mesh.current.quaternion.setFromRotationMatrix(turn);
    mesh.current.scale.copy(size).multiplyScalar(AIR);
    shape.copy(turn).scale(size).invert();
    material.uniforms.uToBall.value.setFromMatrix4(shape);
    material.uniforms.uEye.value.copy(position).negate().applyMatrix3(material.uniforms.uToBall.value);
    material.uniforms.uSun.value.copy(toSun);
    material.uniforms.uBacklight.value = backlight * 1.6;
  });

  return <mesh ref={mesh} material={material} frustumCulled={false} renderOrder={6} visible={false}><sphereGeometry args={[1, 128, 96]} /></mesh>;
}

const DOT_PIXELS = 90;
const DOT_VERTEX = /* glsl */ `
  uniform float uSize;
  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = uSize;
  }
`;
const DOT_FRAGMENT = /* glsl */ `
  uniform float uLight;
  uniform float uRing;
  void main() {
    float r = length(gl_PointCoord - 0.5) * ${DOT_PIXELS.toFixed(1)}; // CSS pixels
    vec3 dot = vec3(0.62, 0.8, 1.0) * (exp(-r * r * 0.32) * 1.5 + 0.16 * exp(-r * 0.42));
    float ring = smoothstep(1.0, 0.0, abs(r - 21.0)) * 0.75;
    gl_FragColor = vec4(dot * uLight + vec3(0.75, 0.88, 1.0) * ring * uRing, 1.0);
    #include <colorspace_fragment>
  }
`;

function PaleBlueDot() {
  const points = useRef<THREE.Points>(null);
  const pixelRatio = useThree(state => state.viewport.dpr);
  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: DOT_VERTEX, fragmentShader: DOT_FRAGMENT, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
    uniforms: { uSize: { value: 1 }, uLight: { value: 0 }, uRing: { value: 0 } },
  }), []);
  const geometry = useMemo(() => new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3)), []);
  useEffect(() => () => { material.dispose(); geometry.dispose(); }, [material, geometry]);

  useFrame(({ size }) => {
    const { shot } = rideFrame;
    const earth = positionOf('earth', solarFrame.days);
    if (!points.current || !shot || !earth) return;
    const since = shot.time - startOf('saturn');
    points.current.visible = shot.act === 'saturn' && since > 7;
    toScene(earth, points.current.position);
    // At its real distance it would be cut off behind the far end of the view
    points.current.position.setLength(Math.min(points.current.position.length(), 5e6));
    material.uniforms.uLight.value = smoothSteps(since, 7, 9);
    material.uniforms.uRing.value = smoothSteps(since, 10.4, 11.4);
    material.uniforms.uSize.value = DOT_PIXELS * pixelRatio * Math.max(1, Math.min(size.width, size.height) / 700);
  });
  return <points ref={points} geometry={geometry} material={material} frustumCulled={false} renderOrder={7} visible={false} />;
}

export function BehindSaturn() {
  return <><SaturnAir /><PaleBlueDot /></>;
}
