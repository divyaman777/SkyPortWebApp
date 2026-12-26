'use client';

/** The real space sites on the globe: launch pads, telescopes and antennas. Lives inside the rotating Earth group. */

import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { isAtWork, PLACES, SITE_KINDS, type Place } from '@/lib/sites/places';
import { getWelcomeShare } from '@/lib/start/start-store';
import { isOverview, useView } from '@/lib/view-store';
import { latLonToVector3 } from './frame-state';
import { isBehindEarth, SceneLabel } from './scene-label';

export interface SitePicker {
  /** The visible site marker nearest to a point in client pixels. */
  pick: (clientX: number, clientY: number, radiusPx: number) => Place | null;
  /** Show the name of a place, or of none. */
  hover: (place: Place | null) => void;
}

const MARKER_RADIUS = 2.013; // just above the borders
const MARKER_PIXELS = 13;
const IDLE_BRIGHTNESS = 0.45;

const VERTEX = /* glsl */ `
  uniform float uSize;
  attribute vec3 tint;
  varying vec3 vTint;
  varying float vFacing;
  void main() {
    vTint = tint;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vFacing = smoothstep(0.02, 0.25, dot(normalize(world.xyz), normalize(cameraPosition - world.xyz)));
    gl_Position = projectionMatrix * viewMatrix * world;
    gl_PointSize = uSize;
  }`;
/** A diamond with a dark rim, so that nobody takes it for a satellite. */
const FRAGMENT = /* glsl */ `
  uniform float uOpacity;
  varying vec3 vTint;
  varying float vFacing;
  void main() {
    vec2 p = abs(gl_PointCoord * 2.0 - 1.0);
    float d = p.x + p.y;
    float edge = fwidth(d);
    float shape = 1.0 - smoothstep(0.95 - edge, 0.95, d);
    float fill = 1.0 - smoothstep(0.6 - edge, 0.6, d);
    gl_FragColor = vec4(mix(vec3(0.0), vTint, fill), shape * mix(0.7, 1.0, fill) * vFacing * uOpacity);
  }`;

const POSITIONS = PLACES.map(({ lat, lon }) => latLonToVector3(lat, lon, MARKER_RADIUS));

function markerGeometry(): THREE.BufferGeometry {
  const tints = PLACES.flatMap(({ sites }) => {
    const main = sites.find(isAtWork) ?? sites[0];
    return new THREE.Color(SITE_KINDS[main.kind].color).multiplyScalar(isAtWork(main) ? 1 : IDLE_BRIGHTNESS).toArray();
  });
  const geometry = new THREE.BufferGeometry().setFromPoints(POSITIONS);
  geometry.setAttribute('tint', new THREE.Float32BufferAttribute(tints, 3));
  return geometry;
}

export function SiteMarkers({ picker }: { picker: { current: SitePicker | null } }) {
  const { camera, gl } = useThree();
  const pixelRatio = useThree(state => state.viewport.dpr);
  const { cameraMode, showSites } = useView();
  const isShown = showSites && isOverview(cameraMode);
  const points = useRef<THREE.Points>(null);
  const [hovered, setHovered] = useState<Place | null>(null);

  const geometry = useMemo(markerGeometry, []);
  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false,
    uniforms: { uSize: { value: MARKER_PIXELS }, uOpacity: { value: 0 } },
  }), []);
  useEffect(() => { material.uniforms.uSize.value = MARKER_PIXELS * pixelRatio; }, [material, pixelRatio]);
  useFrame(() => { material.uniforms.uOpacity.value = 1 - getWelcomeShare(); }); // not on the start page
  useEffect(() => () => {
    geometry.dispose();
    material.dispose();
  }, [geometry, material]);

  useEffect(() => {
    if (!isShown) return;
    const world = new THREE.Vector3();
    picker.current = {
      hover: setHovered,
      pick(clientX, clientY, radiusPx) {
        if (!points.current) return null;
        const rect = gl.domElement.getBoundingClientRect();
        let [best, nearest]: [Place | null, number] = [null, radiusPx];
        POSITIONS.forEach((position, k) => {
          world.copy(position).applyMatrix4(points.current!.matrixWorld);
          if (isBehindEarth(camera.position, world)) return;
          world.project(camera);
          const distance = Math.hypot(rect.left + ((world.x + 1) / 2) * rect.width - clientX, rect.top + ((1 - world.y) / 2) * rect.height - clientY);
          if (distance < nearest) [best, nearest] = [PLACES[k], distance];
        });
        return best;
      },
    };
    return () => {
      picker.current = null;
      setHovered(null);
    };
  }, [isShown, picker, camera, gl]);

  if (!isShown) return null;
  return (
    <>
      <points ref={points} geometry={geometry} material={material} renderOrder={3} raycast={() => null} />
      {hovered && (
        <SceneLabel key={hovered.id} position={POSITIONS[PLACES.indexOf(hovered)].toArray()}>
          <div className="-translate-y-7 bg-black/85 border border-white/25 px-2 py-1 rounded text-[11px] font-mono whitespace-nowrap">
            <span style={{ color: SITE_KINDS[hovered.sites[0].kind].color }}>{hovered.sites[0].name}</span>
            {hovered.sites.length > 1 && <span className="text-muted-foreground"> and {hovered.sites.length - 1} more</span>}
          </div>
        </SceneLabel>
      )}
    </>
  );
}
