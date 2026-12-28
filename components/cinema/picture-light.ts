/**
 * picture-light.ts
 *
 * Turns a finished picture of another canvas back into the light that it was
 * made from, so that the darkroom can develop it like a scene of its own: white
 * is bright again, and glows.
 */

import * as THREE from 'three';

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

/** The film's curve of darkroom.ts, backwards. */
const FRAGMENT = /* glsl */ `
  uniform sampler2D uPicture;
  uniform float uPower;
  uniform float uCalm, uCalmHead, uCalmFoot, uPale;
  uniform float uIsSite;
  varying vec2 vUv;
  const mat3 IN = inverse(mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777));
  const mat3 OUT = inverse(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602));
  const float WHITE = 0.94; // the curve never quite reaches 1
  void main() {
    vec3 seen = texture2D(uPicture, vUv).rgb;
    vec3 color = mix(seen / 12.92, pow((seen + 0.055) / 1.055, vec3(2.4)), step(0.04045, seen));
    vec3 y = clamp(OUT * (color * WHITE), 0.0, WHITE);
    vec3 a = 0.983729 * y - 1.0, b = 0.4329510 * y - 0.0245786, c = 0.238081 * y + 0.000090537;
    vec3 light = (-b - sqrt(b * b - 4.0 * a * c)) / (2.0 * a);
    light = max(IN * light, 0.0) * step(0.0001, dot(seen, vec3(1.0)));
    // The curve of the launch sites (sites/tone-curve.ts) lets very bright light go white in its own way
    float peak = max(color.r, max(color.g, color.b));
    if (uIsSite > 0.5 && peak > 0.6) {
      float eased = min(peak, 0.95);
      float before = 0.36 / (1.0 - eased) - 0.2;
      vec3 own = eased + (color * eased / peak - eased) * (0.1 * (before - eased) + 1.0);
      own = max(mix(vec3(dot(own, vec3(0.2126, 0.7152, 0.0722))), own, 0.6), 0.0); // what is so bright has lost some of its colour
      // Fire that is dimmed behind words turns amber: pale yellow would turn olive. Smoke is hardly yellow and keeps its colour
      float isFire = smoothstep(0.15, 0.45, 1.0 - color.b / max(color.r, 0.001));
      own *= mix(vec3(1.0), vec3(1.0, 0.8, 0.62), isFire);
      light = mix(light, own * before / eased, smoothstep(0.6, 0.9, peak));
    }
    // White clouds turn grey where white words will stand on them. What is dark stays as it is
    float calm = uCalm + uCalmHead * smoothstep(0.62, 0.78, vUv.y) + uCalmFoot * smoothstep(0.4, 0.26, vUv.y);
    float grey = dot(light, vec3(0.2126, 0.7152, 0.0722));
    float taken = calm * grey / (1.0 + calm * grey);
    // Sunlit land that is dimmed looks far more colourful than it is
    light = mix(light, vec3(grey), uPale * taken) * (1.0 - taken);
    gl_FragColor = vec4(light * uPower, 1.0);
  }
`;

export class PictureLight {
  private readonly scene = new THREE.Scene();
  private readonly eye = new THREE.Camera();
  private readonly texture: THREE.CanvasTexture;
  private readonly material: THREE.ShaderMaterial;
  private readonly quad: THREE.Mesh;

  constructor(private readonly gl: THREE.WebGLRenderer, picture: HTMLCanvasElement) {
    this.texture = new THREE.CanvasTexture(picture);
    // Its values as they are: the shader decodes them
    Object.assign(this.texture, { colorSpace: THREE.NoColorSpace, premultiplyAlpha: true, generateMipmaps: false, minFilter: THREE.LinearFilter });
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, depthTest: false, depthWrite: false,
      uniforms: { uPicture: { value: this.texture }, uPower: { value: 1 }, uCalm: { value: 0 }, uCalmHead: { value: 0 }, uCalmFoot: { value: 0 }, uPale: { value: 0 }, uIsSite: { value: 0 } },
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  /** @param power 0 to 1, for a picture that fades in; @param calm how much is taken from very bright parts: everywhere, and where words stand; `pale` = how much of their colour goes with it; @param isSite its colours were made by the curve of the launch sites */
  draw(power: number, calm: { all: number; head: number; foot: number; pale?: number }, isSite = false): void {
    const { uPower, uCalm, uCalmHead, uCalmFoot, uPale, uIsSite } = this.material.uniforms;
    this.texture.needsUpdate = true;
    uPower.value = power;
    uCalm.value = calm.all;
    uCalmHead.value = calm.head;
    uCalmFoot.value = calm.foot;
    uPale.value = calm.pale ?? 0;
    uIsSite.value = Number(isSite);
    this.gl.render(this.scene, this.eye);
  }

  close(): void {
    this.texture.dispose();
    this.material.dispose();
    this.quad.geometry.dispose();
  }
}
