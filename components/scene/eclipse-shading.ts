/**
 * Lets a model sit in Earth's shadow while the rest of the scene is lit: its
 * materials share one uniform that scales direct sunlight only.
 */

import * as THREE from 'three';

export interface SunlitUniform {
  /** 0 = in full shadow, 1 = in full sunlight. */
  value: number;
}

export function followSunlight(root: THREE.Object3D, sunlit: SunlitUniform): void {
  root.traverse(object => {
    const material = (object as THREE.Mesh).material;
    if (!(material instanceof THREE.MeshStandardMaterial)) return;
    material.onBeforeCompile = shader => {
      shader.uniforms.uSunlit = sunlit;
      shader.fragmentShader = `uniform float uSunlit;\n${shader.fragmentShader}`.replace(
        '#include <lights_fragment_begin>',
        `#include <lights_fragment_begin>
        reflectedLight.directDiffuse *= uSunlit;
        reflectedLight.directSpecular *= uSunlit;`,
      );
    };
    material.customProgramCacheKey = () => 'follows-sunlight';
    material.needsUpdate = true;
  });
}
