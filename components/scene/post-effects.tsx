'use client';

/** Bloom: lets the Sun, its glint and the brightest lights spill over. */

import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/** The knee eases bloom in above the threshold; three's default draws a visible edge. */
const BLOOM = { strength: 0.35, radius: 0.6, threshold: 0.9, knee: 2 };
const MSAA_SAMPLES = 4;

export function PostEffects() {
  const { gl, scene, camera, size } = useThree();
  const pixelRatio = useThree(state => state.viewport.dpr);

  const composer = useMemo(() => {
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: MSAA_SAMPLES });
    const effects = new EffectComposer(gl, target);
    effects.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), BLOOM.strength, BLOOM.radius, BLOOM.threshold);
    (bloom.highPassUniforms as Record<string, THREE.IUniform>).smoothWidth.value = BLOOM.knee;
    effects.addPass(bloom);
    effects.addPass(new OutputPass());
    return effects;
  }, [gl, scene, camera]);
  useEffect(() => () => {
    composer.passes.forEach(pass => pass.dispose());
    composer.dispose();
  }, [composer]);

  useEffect(() => {
    composer.setPixelRatio(pixelRatio);
    composer.setSize(size.width, size.height);
  }, [composer, size, pixelRatio]);

  // A positive priority makes this the renderer instead of R3F's own
  useFrame(() => composer.render(), 1);
  return null;
}
