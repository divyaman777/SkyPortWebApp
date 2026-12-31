/**
 * gaze.ts
 *
 * Choosing by looking: a small ring in the middle of the view fills up while it
 * rests on something, because many viewers have no button. Those that have one
 * touch the screen with it, which chooses at once.
 */

import * as THREE from 'three';
import { SIGN_DISTANCE, type Sign } from './sign';

const REST_SECONDS = 1.5;

const VERTEX = /* glsl */ `
  varying vec2 vAt;
  void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAGMENT = /* glsl */ `
  uniform float uDone, uStrength;
  varying vec2 vAt;
  void main() {
    float r = length(vAt), soft = fwidth(r) * 1.2;
    float ring = smoothstep(0.68 - soft, 0.68, r) * smoothstep(0.86 + soft, 0.86, r);
    float dark = smoothstep(0.58, 0.66, r) * smoothstep(1.0, 0.9, r) * 0.45;
    float turn = atan(vAt.x, vAt.y) / 6.2831853;
    float isDone = step(turn < 0.0 ? turn + 1.0 : turn, uDone);
    float light = ring * mix(0.55, 1.0, isDone);
    vec3 colour = mix(vec3(1.0), vec3(0.0, 0.83, 1.0), isDone);
    float alpha = max(light, dark) * uStrength;
    gl_FragColor = vec4(colour * light * uStrength, alpha);
  }`;

export interface Choice { sign: Sign; act: () => void }

export class Gaze {
  readonly ring: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private rested = 0;
  private on: Choice | null = null;
  /** What has just been chosen has to be left before it can be chosen again. */
  private isSpent = false;
  private readonly ahead = new THREE.Vector3();

  constructor() {
    this.ring = new THREE.Mesh(new THREE.PlaneGeometry(0.105, 0.105), new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, premultipliedAlpha: true,
      uniforms: { uDone: { value: 0 }, uStrength: { value: 0 } },
    }));
    this.ring.frustumCulled = false;
    this.ring.renderOrder = 4;
  }

  /** @param head the turn of the head; @param isShown whether there is anything to choose */
  update(head: THREE.Quaternion, choices: readonly Choice[], isShown: boolean, seconds: number): void {
    this.ahead.set(0, 0, -1).applyQuaternion(head);
    this.ring.position.copy(this.ahead).multiplyScalar(SIGN_DISTANCE * 0.98);
    this.ring.quaternion.copy(head);
    const now = choices.find(({ sign }) => sign.isSeenBy(this.ahead)) ?? null;
    if (now?.sign !== this.on?.sign) {
      this.rested = 0;
      this.isSpent = false;
    }
    this.on = now;
    if (now && !this.isSpent) this.rested += seconds;
    const { uDone, uStrength } = this.ring.material.uniforms;
    uDone.value = Math.min(1, this.rested / REST_SECONDS);
    uStrength.value += (Number(isShown || now !== null) - uStrength.value) * Math.min(1, seconds * 8);
    this.ring.visible = uStrength.value > 0.01;
    if (this.rested >= REST_SECONDS) this.press();
  }

  /** @returns whether there was something to choose */
  press(): boolean {
    if (!this.on || this.isSpent) return false;
    const { act } = this.on;
    this.rested = 0;
    this.isSpent = true;
    act();
    return true;
  }

  dispose(): void {
    this.ring.geometry.dispose();
    this.ring.material.dispose();
  }
}
