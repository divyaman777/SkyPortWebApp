'use client';

/** Radio links that NASA's Deep Space Network has open at this moment, from Earth to the spacecraft. */

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getSolarClock, useSolarClock } from '@/lib/solar/solar-clock';
import { useDeepSpaceLinks } from '@/lib/solar/deep-space-links';
import { shownPosition, solarFrame, toScene } from './solar-frame';

const VERTEX = /* glsl */ `
  attribute float share;
  uniform vec3 uFrom;
  uniform vec3 uTo;
  varying float vShare;
  #include <common>
  #include <logdepthbuf_pars_vertex>
  void main() {
    vShare = share;
    gl_Position = projectionMatrix * viewMatrix * vec4(mix(uFrom, uTo, share), 1.0);
    #include <logdepthbuf_vertex>
  }
`;
const FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uDirection; // 1 from Earth, -1 to Earth
  varying float vShare;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  void main() {
    #include <logdepthbuf_fragment>
    float wave = fract(vShare * 14.0 - uTime * 0.7 * uDirection);
    float pulse = smoothstep(0.0, 0.5, wave) * (1.0 - smoothstep(0.5, 1.0, wave));
    gl_FragColor = vec4(vec3(0.35, 1.0, 0.6), 0.14 + 0.6 * pulse);
    #include <colorspace_fragment>
  }
`;
const SEGMENTS = 96;

function Beam({ id, isUplink }: { id: string; isUplink: boolean }) {
  const line = useRef<THREE.Line>(null);
  const object = useMemo(() => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('share', new THREE.BufferAttribute(Float32Array.from({ length: SEGMENTS + 1 }, (_, k) => k / SEGMENTS), 1));
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SEGMENTS + 1) * 3), 3));
    const created = new THREE.Line(geometry, new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: { uFrom: { value: new THREE.Vector3() }, uTo: { value: new THREE.Vector3() }, uTime: { value: 0 }, uDirection: { value: isUplink ? 1 : -1 } },
      transparent: true,
      depthWrite: false,
    }));
    created.frustumCulled = false;
    created.renderOrder = 2;
    return created;
  }, [isUplink]);
  useEffect(() => () => {
    object.geometry.dispose();
    (object.material as THREE.Material).dispose();
  }, [object]);

  useFrame(({ clock }) => {
    const [from, to] = [shownPosition('earth', solarFrame.days), shownPosition(id, solarFrame.days)];
    object.visible = !!from && !!to && getSolarClock().live;
    if (!from || !to) return;
    const { uniforms } = object.material as THREE.ShaderMaterial;
    toScene(from, uniforms.uFrom.value);
    toScene(to, uniforms.uTo.value);
    uniforms.uTime.value = clock.elapsedTime;
  });
  return <primitive ref={line} object={object} />;
}

export function SignalBeams() {
  const { live } = useSolarClock();
  const links = useDeepSpaceLinks();
  if (!live) return null;
  return [...links.entries()].map(([id, link]) => <Beam key={id} id={id} isUplink={link.direction === 'up'} />);
}
