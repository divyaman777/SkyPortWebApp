/**
 * plasma.ts
 *
 * The air around a ship that comes back from orbit. It is squeezed so hard in
 * front of the hull that it glows, and streams off behind it. Drawn as in the
 * flames: each picture element adds up the light along its line of sight.
 */

import * as THREE from 'three';
import { FIRE_LAYER } from './film-camera';
import { noiseTexture } from './noise';

const [HALF, ALONG] = [15, 118]; // metres: half the width of the box, and how far it reaches down the wind

const VERTEX = /* glsl */ `
  varying vec3 vAt;
  void main() {
    vAt = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

/** On the axes of the box: z down the wind, y as near to the ship's nose as that allows. */
const FRAGMENT = /* glsl */ `
  precision highp sampler3D;
  uniform sampler3D uNoise;
  uniform vec3 uEye, uTail, uNose, uLow, uHigh;
  uniform float uSeconds, uGlow, uRadius;
  varying vec3 vAt;

  const float FINEST = 0.34; // metres; the bright layer in front of the hull is half a metre thick
  const float FIRST_STEP = 4.5; // spread over a whole one, or the steps of neighbouring pixels draw rings

  float girth(float share) { return uRadius * (1.0 - 0.86 * pow(smoothstep(0.70, 1.0, share), 1.9)); }

  void main() {
    vec3 way = normalize(vAt - uEye);
    vec3 a = (uLow - uEye) / way, b = (uHigh - uEye) / way;
    vec3 near = min(a, b), far = max(a, b);
    vec2 span = vec2(max(0.0, max(near.x, max(near.y, near.z))), min(far.x, min(far.y, far.z)));
    if (span.y <= span.x) discard;
    float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uSeconds * 5.7);
    vec3 light = vec3(0.0);
    vec3 a2 = uNose - uTail;
    float t = span.x + grain * FIRST_STEP;
    for (int i = 0; i < STEPS; i++) {
      if (t >= span.y) break;
      vec3 p = uEye + way * t;
      float upShip = dot(p - uTail, a2) / dot(a2, a2), nearest = clamp(upShip, 0.0, 1.0);
      float toHull = length(p - uTail - a2 * nearest) - girth(nearest);
      if (toHull < -0.4 && upShip > 0.0) break; // nothing shines through the ship
      // The wake is the ship's outline, drawn out down the wind: which part of the ship is upwind of here
      float along = dot(p.xy - uTail.xy, a2.xy) / max(dot(a2.xy, a2.xy), 1e-3);
      float s = clamp(along, 0.0, 1.0);
      vec3 on = mix(uTail, uNose, s);
      float wide = girth(s);
      float across = length(p.xy - on.xy);
      float down = p.z - on.z;                   // metres behind the ship's middle line
      float gap = length(vec3(p.xy - on.xy, min(0.0, down))) - wide;

      // Squeezed air: a thin bright layer in front of the hull, which only glows where it is met head-on
      float headOn = max(0.0, -down) / max(length(p - on), 1e-3);
      float shock = exp(-pow((gap - 0.45) / 0.55, 2.0)) * headOn * headOn * smoothstep(-0.03, 0.01, along);
      // Hot gas that streams off at the sides and closes far behind
      float behind = max(0.0, down);
      float shell = wide + 0.7 + behind * 0.035;
      // Short steps in the thin layers, longer ones where the light changes slowly
      float width = mix(FINEST, 1.0, smoothstep(-1.5, 1.5, down)) + 0.34 * min(max(0.0, toHull - 1.4), 1.5 + behind * 0.08 + abs(across - shell));
      t += width;
      vec3 flow = vec3(p.xy * 0.085, p.z * 0.011 - uSeconds * 1.9);
      vec2 n = texture(uNoise, flow).rg;
      float n2 = texture(uNoise, vec3(p.xy * 0.19, p.z * 0.0095 - uSeconds * 3.4)).r;
      float threads = pow(clamp(n2 * 1.25 + n.r * 0.5 - 0.25, 0.0, 1.0), 2.6);
      float rim = exp(-pow((across - shell + (n.g - 0.5) * 2.2) / (0.8 + behind * 0.045), 2.0));
      float inner = exp(-pow(across / (shell * 0.9), 4.0)) * smoothstep(wide * 0.8, wide * 3.5, behind) * 0.14;
      float wake = (rim * smoothstep(-2.0, 2.0, down) + inner) * exp(-behind / 38.0) * (0.12 + 1.9 * threads);

      vec3 hot = mix(vec3(1.0, 0.46, 0.24), vec3(1.0, 0.80, 0.70), shock);
      vec3 cool = mix(vec3(1.0, 0.40, 0.34), vec3(0.66, 0.26, 0.80), smoothstep(3.0, 40.0, behind));
      // Below the engines nothing stands in the wind any more
      wake *= smoothstep(-0.22, 0.02, along);
      light += (hot * shock * (0.55 + 0.7 * n2) * 0.75 + cool * wake * 0.30) * width;
    }
    light *= uGlow * 0.3;
    light = 1.0 - exp(-light);
    gl_FragColor = vec4(light, max(light.r, max(light.g, light.b)) * 0.35);
  }`;

const [across, turn, inverse, tail, nose] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3()];
const basis = new THREE.Matrix4();

export class Plasma {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

  constructor(private readonly length: number, radius: number, steps: number) {
    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: { STEPS: steps }, side: THREE.BackSide,
      transparent: true, depthWrite: false, depthTest: false, toneMapped: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: {
        uNoise: { value: noiseTexture() }, uEye: { value: new THREE.Vector3() }, uTail: { value: new THREE.Vector3() }, uNose: { value: new THREE.Vector3() },
        uLow: { value: new THREE.Vector3() }, uHigh: { value: new THREE.Vector3() }, uSeconds: { value: 0 }, uGlow: { value: 0 }, uRadius: { value: radius },
      },
    });
    this.mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
    this.mesh.layers.set(FIRE_LAYER);
    this.mesh.visible = false;
    this.mesh.onBeforeRender = (_, __, camera) => this.mesh.worldToLocal(material.uniforms.uEye.value.setFromMatrixPosition(camera.matrixWorld));
  }

  /**
   * @param base the ship's lower end, in the drawing
   * @param axis unit vector to its nose
   * @param motion the way it moves
   */
  show(base: THREE.Vector3, axis: THREE.Vector3, motion: THREE.Vector3, glow: number, seconds: number): void {
    this.mesh.visible = glow > 0.01;
    if (!this.mesh.visible) return;
    const { uniforms } = this.mesh.material;
    // z down the wind
    const down = motion.clone().negate().normalize();
    across.crossVectors(axis, down).normalize();
    turn.setFromRotationMatrix(basis.makeBasis(across, down.clone().cross(across), down));
    this.mesh.quaternion.copy(turn);
    this.mesh.position.copy(base).addScaledVector(axis, this.length / 2);
    inverse.copy(turn).invert();
    nose.copy(axis).multiplyScalar(this.length / 2).applyQuaternion(inverse);
    tail.copy(nose).negate();
    uniforms.uNose.value.copy(nose).multiplyScalar(0.99);
    uniforms.uTail.value.copy(tail);
    const [low, high] = [uniforms.uLow.value as THREE.Vector3, uniforms.uHigh.value as THREE.Vector3];
    low.set(-HALF, Math.min(nose.y, tail.y) - HALF, Math.min(nose.z, tail.z) - 9);
    high.set(HALF, Math.max(nose.y, tail.y) + HALF, Math.max(nose.z, tail.z) + ALONG);
    this.fit(low, high);
    uniforms.uSeconds.value = seconds;
    uniforms.uGlow.value = glow;
  }

  /** The box is drawn from corner to corner, in metres: its own vertices are moved, so that its axes keep their scale. */
  private fit(low: THREE.Vector3, high: THREE.Vector3): void {
    const { position } = this.mesh.geometry.attributes;
    CORNERS.forEach(([isRight, isTop, isFront], k) => {
      position.setXYZ(k, isRight ? high.x : low.x, isTop ? high.y : low.y, isFront ? high.z : low.z);
    });
    position.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** Which corner each vertex of a box of size 1 is. */
const CORNERS = (() => {
  const { position } = new THREE.BoxGeometry(1, 1, 1).attributes;
  return Array.from({ length: position.count }, (_, k) => [position.getX(k) > 0, position.getY(k) > 0, position.getZ(k) > 0] as const);
})();
