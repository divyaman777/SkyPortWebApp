/**
 * eyes.ts
 *
 * Shows two pictures side by side, one behind each lens of a viewer. They are
 * drawn as they should be seen, and then bent the way the lens bends them back.
 */

import * as THREE from 'three';
import type { EyeView, TwoEyes, Viewer } from '@/lib/vr/optics';

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D uLeft, uRight;
  uniform vec2 uLensLeft, uLensRight;   // on the screen
  uniform vec4 uReachLeft, uReachRight; // slopes: left, down, right, up
  uniform vec2 uScreen;                 // slopes across the screen
  uniform vec2 uBend;
  varying vec2 vUv;
  void main() {
    bool isLeft = vUv.x < 0.5;
    vec2 slope = (vUv - (isLeft ? uLensLeft : uLensRight)) * uScreen;
    float r2 = dot(slope, slope);
    slope *= 1.0 + r2 * (uBend.x + r2 * uBend.y);
    vec4 reach = isLeft ? uReachLeft : uReachRight;
    vec2 at = (slope + reach.xy) / (reach.xy + reach.zw);
    // The rim is soft, or it would draw the eye to it
    vec2 rim = min(at, 1.0 - at);
    float light = smoothstep(0.0, 0.035, min(rim.x, rim.y));
    vec3 seen = isLeft ? texture2D(uLeft, at).rgb : texture2D(uRight, at).rgb;
    gl_FragColor = vec4(seen * light, 1.0);
  }`;

/** Holds a finished picture, in the colours of the screen. */
function eyePicture(): THREE.WebGLRenderTarget {
  const target = new THREE.WebGLRenderTarget(4, 4, { colorSpace: THREE.SRGBColorSpace, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  target.texture.internalFormat = 'RGBA8'; // or the graphics card would turn the colours of a screen into those of a screen once more
  // Three.js finishes a picture (exposure, colours) only for the screen and for targets with this mark
  return Object.assign(target, { isXRRenderTarget: true });
}

/** Everything about the two pictures but what is on them. `width` and `height`: pixels of each. */
export interface EyesPlan { eyes: TwoEyes; viewer: Viewer; width: number; height: number }

const whole = new THREE.Vector4();
/** So that rounding never takes the last row of pixels away. */
const A_LITTLE = 0.01;

export class Eyes {
  private readonly pictures = [eyePicture(), eyePicture()] as const;
  private readonly camera = new THREE.Camera();
  private readonly scene = new THREE.Scene();
  private readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

  constructor(private readonly gl: THREE.WebGLRenderer) {
    const triangle = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.mesh = new THREE.Mesh(triangle, new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: {
        uLeft: { value: this.pictures[0].texture }, uRight: { value: this.pictures[1].texture }, uLensLeft: { value: new THREE.Vector2() }, uLensRight: { value: new THREE.Vector2() },
        uReachLeft: { value: new THREE.Vector4() }, uReachRight: { value: new THREE.Vector4() }, uScreen: { value: new THREE.Vector2() }, uBend: { value: new THREE.Vector2() },
      },
    }));
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
  }

  /**
   * @param drawEye makes the picture that this eye sees. On its way there it may use the canvas, where a corner of the
   * right size is set up: that is antialiased, and a phone draws there much faster than anywhere else.
   */
  show({ eyes, viewer, width, height }: EyesPlan, drawEye: (eye: EyeView, out: THREE.WebGLRenderTarget) => void): void {
    const { gl, pictures, mesh: { material: { uniforms } } } = this;
    const ratio = gl.getPixelRatio();
    gl.getViewport(whole);
    gl.setViewport(0, 0, (width + A_LITTLE) / ratio, (height + A_LITTLE) / ratio);
    [eyes.left, eyes.right].forEach((eye, k) => {
      pictures[k].setSize(width, height);
      drawEye(eye, pictures[k]);
      gl.shadowMap.autoUpdate = false; // the other eye sees the same shadows
    });
    gl.shadowMap.autoUpdate = true;
    for (const [name, { lens, reach }] of [['Left', eyes.left], ['Right', eyes.right]] as const) {
      uniforms[`uLens${name}`].value.set(lens.x, lens.y);
      uniforms[`uReach${name}`].value.set(reach.left, reach.down, reach.right, reach.up);
    }
    uniforms.uScreen.value.set(eyes.screen.width, eyes.screen.height);
    uniforms.uBend.value.set(...viewer.bend);
    gl.setViewport(whole);
    gl.setRenderTarget(null);
    gl.clear(true, true, true);
    gl.render(this.scene, this.camera);
  }

  dispose(): void {
    this.pictures.forEach(picture => picture.dispose());
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
