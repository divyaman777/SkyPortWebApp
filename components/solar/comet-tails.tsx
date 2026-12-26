'use client';

/**
 * Comet tails near the Sun: a straight blue one of gas and a wider, curved one
 * of dust. Their directions are right; size and glow are an illustration, which
 * the comet's panel says.
 */

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Vec3 } from '@/lib/frames';
import { BODIES, type SolarBody } from '@/lib/solar/bodies';
import { AU_KM, positionOf, velocityOf } from '@/lib/solar/ephemeris';
import { solarFrame, toScene, toSceneAxes } from './solar-frame';

const VERTEX = /* glsl */ `
  uniform vec3 uAxis;    // away from the Sun
  uniform vec3 uBend;    // back along the path
  uniform float uLength;
  uniform float uWidth;
  uniform float uCurve;
  varying vec2 vPlace;   // along 0..1, across -1..1
  #include <common>
  #include <logdepthbuf_pars_vertex>
  void main() {
    vPlace = vec2(uv.x, uv.y * 2.0 - 1.0);
    float along = uv.x;
    vec3 spine = modelMatrix[3].xyz + (uAxis * along + uBend * uCurve * along * along) * uLength;
    vec3 across = normalize(cross(uAxis, normalize(spine)));
    float width = uWidth * (0.05 + pow(along, 0.8));
    gl_Position = projectionMatrix * viewMatrix * vec4(spine + across * vPlace.y * width * uLength, 1.0);
    #include <logdepthbuf_vertex>
  }
`;
const FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uStrength;
  varying vec2 vPlace;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  void main() {
    #include <logdepthbuf_fragment>
    float edge = 1.0 - vPlace.y * vPlace.y;
    float across = exp(-4.5 * vPlace.y * vPlace.y) * edge;
    // Faint rays that run the length of the tail
    across *= 0.82 + 0.18 * sin(vPlace.y * 23.0 + sin(vPlace.y * 9.0) * 3.0);
    float along = pow(1.0 - vPlace.x, 1.8) * (0.3 + 0.7 * exp(-vPlace.x * 9.0));
    gl_FragColor = vec4(uColor * across * along * uStrength, 1.0);
    #include <colorspace_fragment>
  }
`;

const ACTIVE_AU = 3.5;
const LONGEST_AU = 0.32;

/** 0 far from the Sun, where a comet is bare ice, to 1 at the Sun. */
export const cometActivity = (position: Vec3): number => Math.max(0, 1 - Math.hypot(...position) / AU_KM / ACTIVE_AU) ** 1.5;
export const tailLengthKm = (position: Vec3): number => LONGEST_AU * AU_KM * cometActivity(position);

const TAILS = [
  { color: '#7fb2ff', width: 0.035, curve: 0.02, reach: 1, glow: 1 },
  { color: '#ffe2b0', width: 0.13, curve: 0.3, reach: 0.6, glow: 0.6 },
];
const [axis, bend] = [new THREE.Vector3(), new THREE.Vector3()];

function CometTail({ body }: { body: SolarBody }) {
  const group = useRef<THREE.Group>(null);
  const materials = useMemo(() => TAILS.map(({ color, width, curve }) => new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: {
      uAxis: { value: new THREE.Vector3() }, uBend: { value: new THREE.Vector3() }, uLength: { value: 1 },
      uWidth: { value: width }, uCurve: { value: curve }, uColor: { value: new THREE.Color(color) }, uStrength: { value: 0 },
    },
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
  })), []);
  useEffect(() => () => materials.forEach(material => material.dispose()), [materials]);

  useFrame(() => {
    if (!group.current) return;
    group.current.visible = false;
    const position = positionOf(body.id, solarFrame.days);
    if (!position) return;
    const activity = cometActivity(position);
    if (activity === 0) return;
    const velocity = velocityOf(body.id, solarFrame.days);
    if (!velocity) return;
    toSceneAxes(position, axis).normalize();
    toSceneAxes(velocity.map(x => -x) as Vec3, bend).normalize();
    toScene(position, group.current.position);
    const length = tailLengthKm(position) * solarFrame.unitsPerKm;
    // From inside, a tail is as thin as it is in reality: next to nothing
    const strength = 0.55 * activity ** 0.6 * THREE.MathUtils.smoothstep(group.current.position.length() / length, 0.02, 0.35);
    materials.forEach((material, k) => {
      const { uniforms } = material;
      uniforms.uAxis.value.copy(axis);
      uniforms.uBend.value.copy(bend);
      uniforms.uLength.value = length * TAILS[k].reach;
      uniforms.uStrength.value = strength * TAILS[k].glow;
    });
    group.current.visible = true;
  });

  return (
    <group ref={group} visible={false}>
      {materials.map((material, k) => (
        <mesh key={k} material={material} frustumCulled={false} renderOrder={3} raycast={() => null}>
          <planeGeometry args={[1, 1, 40, 1]} />
        </mesh>
      ))}
    </group>
  );
}

const TAILED = BODIES.filter(({ id, kind }) => kind === 'comet' || id === 'borisov' || id === 'atlas-interstellar');
export const CometTails = () => TAILED.map(body => <CometTail key={body.id} body={body} />);
