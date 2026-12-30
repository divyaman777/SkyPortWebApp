/**
 * sky-stage.ts
 *
 * The sky as light: air, Milky Way, stars, satellites and the dark ground. Names
 * and lines are drawn on top of it by sky-ink.ts.
 */

import * as THREE from 'three';
import { MAP_SIZE, mapSky, starsShown } from '@/lib/point/daylight';
import { starColor } from '@/lib/star-color';

const SKY_VERTEX = /* glsl */ `
  uniform vec2 uLens; // half of what is seen, as tangents
  uniform mat3 uTurn;
  varying vec3 vRay;
  void main() {
    vRay = uTurn * vec3(position.xy * uLens, -1.0);
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;
const SKY_FRAGMENT = /* glsl */ `
  uniform sampler2D uAir;      // by the way from the Sun and by height
  uniform sampler2D uMilkyWay; // by right ascension and declination
  uniform mat3 uToStars;
  uniform vec3 uSun;
  uniform float uExposure;
  uniform float uStars;
  varying vec3 vRay;
  const float PI = 3.14159265;

  vec3 airLight(vec3 ray) {
    float height = asin(clamp(ray.y, 0.0, 1.0));
    vec2 flatRay = ray.xz / max(length(ray.xz), 1e-4), flatSun = uSun.xz / max(length(uSun.xz), 1e-4);
    float fromSun = acos(clamp(dot(flatRay, flatSun), -1.0, 1.0)) / PI;
    vec2 at = vec2(fromSun, sqrt(height / (0.5 * PI)));
    return texture2D(uAir, (at * ${(MAP_SIZE - 1).toFixed(1)} + 0.5) / ${MAP_SIZE.toFixed(1)}).rgb;
  }
  float noise(vec2 at) { return fract(52.9829189 * fract(dot(at, vec2(0.06711056, 0.00583715)))); }

  void main() {
    vec3 ray = normalize(vRay);
    vec3 light = airLight(ray) * uExposure;
    float toSun = dot(ray, uSun);
    if (uSun.y > -0.02) light += vec3(1.0, 0.9, 0.75) * (smoothstep(0.99994, 0.999975, toSun) * 6.0 + 0.5 * pow(max(toSun, 0.0), 1800.0) + 0.16 * pow(max(toSun, 0.0), 90.0));
    // A screen shows less blue than the eye sees up there. The warm light low down has colour enough
    float blue = clamp(1.5 * (light.b - light.r) / max(light.b, 1e-6), 0.0, 1.0);
    light = max(vec3(0.0), mix(vec3(dot(light, vec3(0.2126, 0.7152, 0.0722))), light, 1.0 + 0.9 * blue));
    vec3 colour = pow(1.0 - exp(-light), vec3(1.0 / 2.2));

    // A clear night is not black: the air itself glows faintly, most of all low down
    float low = pow(1.0 - clamp(ray.y, 0.0, 1.0), 4.0);
    colour += (vec3(0.011, 0.02, 0.046) + vec3(0.03, 0.046, 0.072) * low) * (0.35 + 0.65 * uStars);

    vec3 star = uToStars * ray;
    float turn = atan(star.y, star.x) / (2.0 * PI);
    // Two ways to count around the sky, so that there is no seam where one of them jumps
    float a = fract(0.5 - turn), b = fract(1.0 - turn) - 0.5;
    float u = fwidth(a) < fwidth(b) + 0.01 ? a : b;
    vec3 milk = texture2D(uMilkyWay, vec2(u, asin(clamp(star.z, -1.0, 1.0)) / PI + 0.5)).rgb;
    colour += pow(milk, vec3(1.5)) * vec3(0.92, 0.95, 1.08) * 0.62 * uStars * smoothstep(0.0, 0.35, ray.y);

    // The land: a dark plain, with a little of the sky's own colour in the haze over it
    vec3 edge = pow(1.0 - exp(-airLight(vec3(ray.x, 0.015, ray.z)) * uExposure), vec3(1.0 / 2.2)) + vec3(0.03, 0.04, 0.055);
    float down = clamp(-ray.y, 0.0, 1.0);
    vec3 land = mix(edge * 0.34, vec3(0.012, 0.016, 0.02) + edge * 0.05, smoothstep(0.0, 0.32, pow(down, 0.7)));
    colour = mix(colour, land, smoothstep(0.0012, -0.0012, ray.y));
    gl_FragColor = vec4(colour + (noise(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
  }
`;

const POINT_VERTEX = /* glsl */ `
  attribute vec3 tint;
  attribute float brightness; // 0 = barely there, 1 = one of the brightest
  uniform float uPixels;
  uniform float uShown;
  varying vec3 vColour;
  void main() {
    vec4 seen = modelViewMatrix * vec4(position, 1.0);
    vec3 ground = (modelMatrix * vec4(position, 0.0)).xyz;
    float up = smoothstep(-0.002, 0.004, ground.y);
    // Low down, starlight has to come through much more air
    float through = mix(0.35, 1.0, smoothstep(0.0, 0.3, ground.y));
    vColour = tint * mix(0.3, 1.9, brightness) * uShown * up * through;
    gl_PointSize = uPixels * mix(2.4, 13.0, brightness);
    gl_Position = projectionMatrix * seen;
  }
`;
const POINT_FRAGMENT = /* glsl */ `
  varying vec3 vColour;
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    float core = exp(-11.0 * r * r), glow = 0.3 * exp(-2.6 * r * r) * (1.0 - r);
    gl_FragColor = vec4(vColour * (core + max(glow, 0.0)) * step(r, 1.0), 0.0); // adds light, also over the camera's picture
  }
`;

const STAR_STRIDE = 5; // x, y, z on J2000 axes, magnitude, B-V
const [FAINTEST, BRIGHTEST] = [6.6, -1.5]; // magnitudes
const brightnessOf = (magnitude: number): number => Math.max(0, Math.min(1, (FAINTEST - magnitude) / (FAINTEST - BRIGHTEST))) ** 1.7;

function pointCloud(positions: THREE.BufferAttribute, tints: Float32Array, brightness: THREE.BufferAttribute): THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', positions);
  geometry.setAttribute('tint', new THREE.BufferAttribute(tints, 3));
  geometry.setAttribute('brightness', brightness);
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    vertexShader: POINT_VERTEX, fragmentShader: POINT_FRAGMENT, uniforms: { uPixels: { value: 1 }, uShown: { value: 1 } },
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    depthTest: false, depthWrite: false, transparent: true,
  }));
  points.frustumCulled = false;
  return points;
}

function starCloud(catalogue: Float32Array) {
  const count = catalogue.length / STAR_STRIDE;
  const [positions, tints, brightness] = [new Float32Array(count * 3), new Float32Array(count * 3), new Float32Array(count)];
  for (let i = 0; i < count; i++) {
    const [x, y, z, magnitude, bv] = catalogue.subarray(i * STAR_STRIDE, (i + 1) * STAR_STRIDE);
    positions.set([x, y, z], i * 3);
    tints.set(starColor(bv), i * 3);
    brightness[i] = brightnessOf(magnitude);
  }
  return pointCloud(new THREE.BufferAttribute(positions, 3), tints, new THREE.BufferAttribute(brightness, 1));
}

/** More are never over one horizon. */
const MOST_SATELLITES = 4000;
const SATELLITE_TINT = [0.36, 0.84, 1];

const [DAY, DAY_SHOWN, DUSK_FALL] = [0.03, 0.36, 0.3]; // light of the sky at noon, how bright to show it, and how fast that falls
const DARKEST = 2.5e-5; // light of the sky when the last glow goes
const MOVED = 0.2; // degrees of the Sun after which the colours are worked out again
/** By day the stars are drawn faintly all the same: they are there. */
const STARS_BY_DAY = 0.3;
const SATELLITES_BY_DAY = 0.5;

export class SkyStage {
  readonly camera = new THREE.PerspectiveCamera(60, 1, 0.01, 10);
  /** One vector for each satellite, on ground axes. Say how many are filled with `showSatellites`. */
  readonly satellites = new Float32Array(MOST_SATELLITES * 3);
  /** 0 to 1 for each of them. */
  readonly satelliteLight = new Float32Array(MOST_SATELLITES);
  private readonly gl: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly air = new THREE.DataTexture(new Uint16Array(MAP_SIZE * MAP_SIZE * 4), MAP_SIZE, MAP_SIZE, THREE.RGBAFormat, THREE.HalfFloatType);
  private readonly backdrop: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly stars: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly crowd: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private sunMappedAt = Infinity;
  private readonly turn = new THREE.Matrix4();

  constructor(canvas: HTMLCanvasElement, catalogue: Float32Array, milkyWay: THREE.Texture) {
    this.gl = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'high-performance' });
    this.gl.outputColorSpace = THREE.LinearSRGBColorSpace; // the shaders write what the screen shows
    this.gl.setClearColor(0, 0);
    Object.assign(this.air, { magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
    milkyWay.colorSpace = THREE.NoColorSpace;
    Object.assign(milkyWay, { wrapS: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, generateMipmaps: false, needsUpdate: true });
    this.backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      vertexShader: SKY_VERTEX, fragmentShader: SKY_FRAGMENT, depthTest: false, depthWrite: false,
      uniforms: {
        uLens: { value: new THREE.Vector2(1, 1) }, uTurn: { value: new THREE.Matrix3() }, uToStars: { value: new THREE.Matrix3() },
        uAir: { value: this.air }, uMilkyWay: { value: milkyWay }, uSun: { value: new THREE.Vector3(0, -1, 0) }, uExposure: { value: 1 }, uStars: { value: 1 },
      },
    }));
    this.backdrop.frustumCulled = false;
    this.backdrop.renderOrder = -1;
    this.stars = starCloud(catalogue);
    this.stars.matrixAutoUpdate = false;
    const places = new THREE.BufferAttribute(this.satellites, 3).setUsage(THREE.DynamicDrawUsage);
    const light = new THREE.BufferAttribute(this.satelliteLight, 1).setUsage(THREE.DynamicDrawUsage);
    this.crowd = pointCloud(places, Float32Array.from({ length: MOST_SATELLITES * 3 }, (_, i) => SATELLITE_TINT[i % 3]), light);
    this.crowd.geometry.setDrawRange(0, 0);
    this.scene.add(this.backdrop, this.stars, this.crowd);
  }

  resize(width: number, height: number, pixelRatio: number): void {
    this.gl.setPixelRatio(pixelRatio);
    this.gl.setSize(width, height, false);
    this.camera.aspect = width / height;
    for (const points of [this.stars, this.crowd]) points.material.uniforms.uPixels.value = pixelRatio;
  }

  /** @param sunElevation degrees */
  setSky(starsToGround: THREE.Matrix4, sun: THREE.Vector3, sunElevation: number): void {
    const { uniforms } = this.backdrop.material;
    this.stars.matrix.copy(starsToGround);
    this.stars.matrixWorldNeedsUpdate = true;
    uniforms.uToStars.value.setFromMatrix4(starsToGround).transpose();
    uniforms.uSun.value.copy(sun);
    const shown = starsShown(sunElevation);
    uniforms.uStars.value = shown;
    this.stars.material.uniforms.uShown.value = Math.max(STARS_BY_DAY, shown);
    this.crowd.material.uniforms.uShown.value = SATELLITES_BY_DAY + (1 - SATELLITES_BY_DAY) * shown;
    if (Math.abs(sunElevation - this.sunMappedAt) < MOVED) return;
    this.sunMappedAt = sunElevation;
    const { light, average } = mapSky(THREE.MathUtils.degToRad(Math.max(sunElevation, -18)));
    // The eye gets used to the dark, but only so far
    const eased = Math.max(average, DARKEST);
    uniforms.uExposure.value = DAY_SHOWN * (eased / DAY) ** DUSK_FALL;
    // Half floats cannot hold numbers as small as the light of late dusk: count from what the eye is used to
    (this.air.image.data as unknown as Uint16Array).set(Array.from(light, value => THREE.DataUtils.toHalfFloat(Math.min(value / eased, 60_000))));
    this.air.needsUpdate = true;
  }

  showSatellites(count: number): void {
    const { geometry } = this.crowd;
    geometry.setDrawRange(0, Math.min(count, MOST_SATELLITES));
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.brightness.needsUpdate = true;
  }

  /** @param isSeeThrough leaves the air and the land to the camera's picture behind the canvas */
  draw(turn: THREE.Quaternion, lens: number, isSeeThrough: boolean): void {
    const { camera, backdrop } = this;
    camera.quaternion.copy(turn);
    if (camera.fov !== lens) camera.fov = lens;
    camera.updateProjectionMatrix();
    backdrop.visible = !isSeeThrough;
    const half = Math.tan(THREE.MathUtils.degToRad(lens / 2));
    backdrop.material.uniforms.uLens.value.set(half * camera.aspect, half);
    backdrop.material.uniforms.uTurn.value.setFromMatrix4(this.turn.makeRotationFromQuaternion(turn));
    this.gl.render(this.scene, camera);
  }

  close(): void {
    for (const { geometry, material } of [this.backdrop, this.stars, this.crowd]) {
      geometry.dispose();
      material.dispose();
    }
    this.backdrop.material.uniforms.uMilkyWay.value.dispose();
    this.air.dispose();
    this.gl.dispose();
    this.gl.forceContextLoss();
  }
}

export const MOST_SHOWN = MOST_SATELLITES;
