/** Light that spreads around a fire in a camera: soft round spots, added to the picture. */

import * as THREE from 'three';
import { FIRE_LAYER } from './film-camera';

const VERTEX = /* glsl */ `
  attribute vec4 aSpot;   // middle and size
  attribute vec4 aLight;  // colour and strength
  varying vec2 vPlace;
  varying vec4 vLight;
  void main() {
    vPlace = position.xy * 2.0;
    vLight = aLight;
    vec4 middle = modelViewMatrix * vec4(aSpot.xyz, 1.0);
    // A little towards the camera, so that what glows does not hide its own glow
    middle.xyz *= 1.0 - min(0.5, aSpot.w * 0.35 / max(1.0, length(middle.xyz)));
    middle.xy += position.xy * aSpot.w * 2.0;
    gl_Position = projectionMatrix * middle;
  }`;
const FRAGMENT = /* glsl */ `
  varying vec2 vPlace;
  varying vec4 vLight;
  void main() {
    float r = length(vPlace);
    float glow = exp(-r * r * 5.0) * 0.65 + 0.35 * exp(-r * 6.0);
    glow *= 1.0 - smoothstep(0.6, 1.0, r);
    gl_FragColor = vec4(vLight.rgb * glow * vLight.a, 0.0);
  }`;

export class Glow {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly spot: THREE.InstancedBufferAttribute;
  private readonly light: THREE.InstancedBufferAttribute;
  private count = 0;

  constructor(private readonly most: number) {
    const quad = new THREE.PlaneGeometry(1, 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setIndex(quad.index);
    geometry.setAttribute('position', quad.attributes.position);
    this.spot = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.light = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aSpot', this.spot);
    geometry.setAttribute('aLight', this.light);
    this.mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, toneMapped: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
    this.mesh.layers.set(FIRE_LAYER);
  }

  begin(): void { this.count = 0; }

  add({ x, y, z }: THREE.Vector3, size: number, [r, g, b]: readonly [number, number, number], strength: number): void {
    if (this.count >= this.most) return;
    this.spot.setXYZW(this.count, x, y, z, size);
    this.light.setXYZW(this.count++, r, g, b, strength);
  }

  end(): void {
    this.mesh.geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    this.spot.needsUpdate = this.light.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
