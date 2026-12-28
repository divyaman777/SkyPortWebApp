'use client';

/**
 * The photoreal Earth: NASA day and night maps, today's clouds, Sun glint on
 * water and a scattering atmosphere, all lit from the Sun's true direction.
 */

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { loadEarthMaps, loadLiveClouds } from '@/lib/earth-textures';
import { getGMST } from '@/lib/satellite-engine';
import { getFrameDate } from '@/lib/sim-clock';
import { reportLoaded, isStartPictureUp } from '@/lib/start/start-store';
import { setLiveCloudDate, useView } from '@/lib/view-store';
import {
  ATMOSPHERE_FRAGMENT, DETAIL_OCTAVES, LIMB_EXTRA_STEPS, SCATTER_STEPS, SHELL_HEIGHT, SURFACE_FRAGMENT, WORLD_VERTEX,
} from './earth-glsl';
import { frameState } from './frame-state';

const POLE = new THREE.Vector3(0, 1, 0);
const CLOUD_FADE_SECONDS = 1.5;
/** By the third frame, two with the maps have been drawn: shaders compiled, maps on the graphics chip. */
const FRAMES_TO_BE_SURE = 3;

const lightUniforms = () => ({
  uSunDirection: { value: frameState.sunDirection },
  uThickness: { value: 1 },
  uNightVision: { value: 1 },
});

const DARK_ADAPTED = 3;

/** How sensitive the eye is: 1 far away, more when low over the night side. */
function nightVision(camera: THREE.Camera): number {
  const distance = camera.position.length();
  const isClose = 1 - THREE.MathUtils.smoothstep(distance, 2.3, 4);
  const isNight = 1 - THREE.MathUtils.smoothstep(camera.position.dot(frameState.sunDirection) / distance, -0.35, 0);
  return THREE.MathUtils.lerp(1, DARK_ADAPTED, isClose * isNight);
}

function emptyTexture(): THREE.DataTexture {
  const texture = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  texture.needsUpdate = true;
  return texture;
}

/** Lives inside the rotating Earth group. */
export function EarthSurface() {
  const { quality } = useView();
  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: WORLD_VERTEX,
    fragmentShader: SURFACE_FRAGMENT,
    defines: { SCATTER_STEPS: SCATTER_STEPS[quality], DETAIL_OCTAVES: DETAIL_OCTAVES[quality] },
    uniforms: {
      ...lightUniforms(),
      uDay: { value: emptyTexture() },
      uMasks: { value: emptyTexture() },
      uLiveClouds: { value: emptyTexture() },
      uLiveCloudBlend: { value: 0 },
      uReady: { value: 0 },
      uMoonlight: { value: frameState.moonlight },
      uSunOnGround: { value: new THREE.Vector3() },
    },
  }), [quality]);

  const cloudsLoaded = useRef(false);
  const framesWithMaps = useRef(0);

  useEffect(() => {
    let cancelled = false;
    const owned: THREE.Texture[] = [];
    const { uniforms } = material;
    const replace = (name: string, texture: THREE.Texture) => {
      owned.push(texture);
      uniforms[name].value = texture;
    };

    loadEarthMaps(quality, maps => {
      if (cancelled) return;
      replace('uDay', maps.day);
      replace('uMasks', maps.masks);
    }).catch(err => {
      console.warn('[SKYPORT] Earth maps failed to load:', err);
      reportLoaded('globe'); // nothing better will come, so open the site all the same
    });

    loadLiveClouds().then(clouds => {
      if (cancelled || !clouds) return;
      replace('uLiveClouds', clouds.texture);
      cloudsLoaded.current = true;
      setLiveCloudDate(clouds.date);
    });

    return () => {
      cancelled = true;
      cloudsLoaded.current = false;
      owned.forEach(texture => texture.dispose());
      material.dispose();
    };
  }, [material, quality]);

  useFrame(({ camera }, delta) => {
    const { uniforms } = material;
    uniforms.uThickness.value = frameState.atmosphereThickness;
    uniforms.uNightVision.value = nightVision(camera);
    uniforms.uSunOnGround.value.copy(frameState.sunDirection).applyAxisAngle(POLE, -getGMST(getFrameDate()));
    const mapsReady = uniforms.uDay.value.image.width > 1;
    if (mapsReady) {
      // Behind the start picture there is nobody to fade in for
      uniforms.uReady.value = isStartPictureUp() ? 1 : Math.min(1, uniforms.uReady.value + delta);
      framesWithMaps.current++;
      if (framesWithMaps.current === FRAMES_TO_BE_SURE) reportLoaded('globe');
    }
    if (cloudsLoaded.current) {
      uniforms.uLiveCloudBlend.value = Math.min(1, uniforms.uLiveCloudBlend.value + delta / CLOUD_FADE_SECONDS);
    }
  });

  const [columns, rows] = quality === 'high' ? [360, 180] : [180, 90];
  return (
    <mesh material={material}>
      <sphereGeometry args={[2, columns, rows]} />
    </mesh>
  );
}

/** The glowing limb. Sits outside the rotating group: air has no features. */
export function Atmosphere({ airglow = 1 }: { airglow?: number }) {
  const { quality } = useView();
  const mesh = useRef<THREE.Mesh>(null);
  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: WORLD_VERTEX,
    fragmentShader: ATMOSPHERE_FRAGMENT,
    defines: { SCATTER_STEPS: SCATTER_STEPS[quality] + LIMB_EXTRA_STEPS },
    uniforms: lightUniforms(),
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  }), [quality]);
  useEffect(() => () => material.dispose(), [material]);

  useFrame(({ camera }) => {
    const thickness = frameState.atmosphereThickness;
    material.uniforms.uThickness.value = thickness;
    material.uniforms.uNightVision.value = nightVision(camera) * airglow;
    mesh.current?.scale.setScalar(2 + SHELL_HEIGHT * thickness);
  });

  return (
    <mesh ref={mesh} material={material} renderOrder={1} raycast={() => null}>
      <sphereGeometry args={[1, 192, 96]} />
    </mesh>
  );
}
