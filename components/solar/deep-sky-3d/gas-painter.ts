/**
 * Paints the gas and dust of a nebula into a picture that can hold any
 * brightness, so that light adds up as it does in space. Only then is it
 * brought down to what a screen can show.
 */

import * as THREE from 'three';
import { flight } from './flight';
import { createHazeMaterial, createSheetMaterial, createShellMaterial, sharedUniforms, type GasUniforms } from './gas-material';
import { createGasVolume, type GasShape, type GasVolume } from './gas-volume';

export type Quality = 'high' | 'low';
export interface Pictures { gas: THREE.Texture; shape: THREE.Texture }

const HAZE_PIXELS = { high: 600_000, low: 260_000 }; // it is soft, and following every line of sight is work
const PICTURE_PIXELS = { high: 3_000_000, low: 1_000_000 };
const HAZE_STEPS = { high: 72, low: 40 };
const SEGMENTS = { high: 384, low: 224 };
const EDGE_ON = 0.16;
const DISC_EXPOSURE = 0.65;
const DIMMED_ASIDE = 0.72; // looking along the sheets of gas there is more of it in the way

const SCREEN_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
const COPY_FRAGMENT = /* glsl */ `
  uniform sampler2D uPicture;
  varying vec2 vUv;
  void main() { gl_FragColor = texture2D(uPicture, vUv); }
`;
const DEVELOP_FRAGMENT = /* glsl */ `
  uniform sampler2D uPicture;
  uniform float uOpacity;
  uniform float uExposure;
  uniform float uSqueeze; // 0 leaves the light as it is in the photo
  varying vec2 vUv;
  const float KNEE = 0.5;
  void main() {
    vec3 light = texture2D(uPicture, vUv).rgb * uExposure;
    float peak = max(light.r, max(light.g, light.b));
    float shown = peak < KNEE ? peak : KNEE + (1.0 - KNEE) * (1.0 - exp((KNEE - peak) / (1.0 - KNEE) * 0.6));
    light *= mix(1.0, shown / max(peak, 1e-4), uSqueeze);
    gl_FragColor = vec4(light, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor = vec4(gl_FragColor.rgb, 1.0) * uOpacity;
  }
`;

const onScreen = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, isCovering: boolean) => new THREE.ShaderMaterial({
  vertexShader: SCREEN_VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false,
  ...(isCovering ? { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } : { blending: THREE.NoBlending }),
});

const lightPicture = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });

/** The surfaces that carry the detail. */
function createDetail(form: GasShape, shared: GasUniforms, segments: number): THREE.Mesh[] {
  if (form.shells) return form.shells.map(shell => new THREE.Mesh(new THREE.SphereGeometry(1, segments, segments / 2), createShellMaterial(shared, shell)));
  const sheets = form.isDouble ? [false, true] : [false];
  return sheets.map(isBack => new THREE.Mesh(new THREE.PlaneGeometry(2, 2, segments, segments), createSheetMaterial(shared, isBack)));
}

/** A line out of the disc of a galaxy, in the galaxy's photo axes. */
function discAxis({ lean, long, nearSide }: NonNullable<GasShape['disc']>): THREE.Vector3 {
  const [turned, steep] = [THREE.MathUtils.degToRad(long), Math.tan(THREE.MathUtils.degToRad(lean)) * nearSide];
  return new THREE.Vector3(steep * Math.sin(turned), -steep * Math.cos(turned), 1).normalize();
}

const view = new THREE.Vector3();

export class GasPainter {
  /** To be drawn over the whole screen. */
  readonly develop: THREE.ShaderMaterial;
  readonly volume: GasVolume;
  readonly half: THREE.Vector3;
  private readonly hazeScene = new THREE.Scene();
  private readonly detailScene = new THREE.Scene();
  private readonly haze = lightPicture();
  private readonly picture = lightPicture();

  private readonly disc: THREE.Vector3 | null;

  constructor(gl: THREE.WebGLRenderer, pictures: Pictures, form: GasShape, private readonly eye: THREE.Vector3, private readonly quality: Quality) {
    this.disc = form.disc ? discAxis(form.disc) : null;
    this.volume = createGasVolume(gl, pictures.gas, pictures.shape, form, quality);
    const shared = sharedUniforms(pictures.gas, pictures.shape, this.volume, form, eye);
    this.half = shared.uHalf.value;
    this.hazeScene.add(new THREE.Mesh(new THREE.BoxGeometry(this.half.x * 2, this.half.y * 2, this.half.z * 2), createHazeMaterial(shared, HAZE_STEPS[quality])));
    const copy = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), onScreen(COPY_FRAGMENT, { uPicture: { value: this.haze.texture } }, false));
    copy.renderOrder = -1;
    this.detailScene.add(copy, ...createDetail(form, shared, SEGMENTS[quality]));
    this.meshes().forEach(mesh => { mesh.frustumCulled = false; });
    this.develop = onScreen(DEVELOP_FRAGMENT, { uPicture: { value: this.picture.texture }, uOpacity: { value: 0 }, uExposure: { value: 1 }, uSqueeze: { value: 0 } }, true);
  }

  private meshes(): THREE.Mesh[] {
    return [...this.hazeScene.children, ...this.detailScene.children] as THREE.Mesh[];
  }

  /** @param width, height  of the screen, in its own pixels */
  paint(gl: THREE.WebGLRenderer, camera: THREE.Camera, width: number, height: number, opacity: number): void {
    const { uniforms } = this.develop;
    uniforms.uOpacity.value = opacity;
    if (opacity === 0) return;
    uniforms.uSqueeze.value = flight.share;
    uniforms.uExposure.value = THREE.MathUtils.lerp(1, this.exposure(), flight.share);

    for (const scene of [this.hazeScene, this.detailScene]) {
      scene.position.copy(flight.centre);
      scene.quaternion.copy(flight.axes);
    }
    const [target, clear, toneMapping] = [gl.getRenderTarget(), gl.getClearAlpha(), gl.toneMapping];
    gl.setClearAlpha(0);
    gl.toneMapping = THREE.NoToneMapping;
    this.fill(gl, this.haze, this.hazeScene, camera, width, height, HAZE_PIXELS[this.quality]);
    this.fill(gl, this.picture, this.detailScene, camera, width, height, PICTURE_PIXELS[this.quality]);
    gl.setRenderTarget(target);
    gl.setClearAlpha(clear);
    gl.toneMapping = toneMapping;
  }

  /** As a photographer would: longer where there is less light in the way. */
  private exposure(): number {
    view.copy(this.eye).normalize();
    if (!this.disc) return THREE.MathUtils.lerp(DIMMED_ASIDE, 1, Math.abs(view.z));
    const fromAbove = Math.max(Math.abs(view.dot(this.disc)), EDGE_ON);
    return (fromAbove / Math.max(this.disc.z, EDGE_ON)) ** DISC_EXPOSURE;
  }

  private fill(gl: THREE.WebGLRenderer, picture: THREE.WebGLRenderTarget, scene: THREE.Scene, camera: THREE.Camera, width: number, height: number, mostPixels: number): void {
    const scale = Math.min(1, Math.sqrt(mostPixels / (width * height)));
    picture.setSize(Math.round(width * scale), Math.round(height * scale));
    gl.setRenderTarget(picture);
    gl.clear();
    gl.render(scene, camera);
  }

  dispose(): void {
    for (const { geometry, material } of this.meshes()) {
      geometry.dispose();
      (material as THREE.Material).dispose();
    }
    [this.volume, this.haze, this.picture, this.develop].forEach(part => part.dispose());
  }
}
