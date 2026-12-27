/**
 * orbit-shot.ts
 *
 * The sky over a city, from where the crew of a space station would see it: the
 * stars and the Milky Way of this very hour over the edge of the Earth, and the
 * lights of the city below. All that is infinitely far away stands exactly as
 * high and in the same direction as it does from the ground.
 */

import * as THREE from 'three';
import { eciToSceneAxes, j2000ToEci, type Vec3 } from '@/lib/frames';
import { observerEci } from '@/lib/satellite-engine';
import { starDirection } from '@/lib/tonight/evening';
import type { NightEarth } from './night-earth';
import { sameWidth } from './stage';
import { createMilkyWay } from './stars';

const EARTH_R = 2;
const KM = 2 / 6371;
const deg = THREE.MathUtils.degToRad;

const LINE_WIDTH = 0.0013; // of the distance
const GAP = 0.018; // radians left free around each star
const LINE_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const LINE_FRAGMENT = /* glsl */ `
  uniform float uDrawn;
  uniform float uPower;
  varying vec2 vUv;
  void main() {
    if (vUv.x > uDrawn) discard;
    gl_FragColor = vec4(vec3(0.62, 0.8, 1.0) * uPower * smoothstep(1.0, 0.2, abs(vUv.y * 2.0 - 1.0)), 1.0);
  }
`;

const MARK_FRAGMENT = /* glsl */ `
  uniform vec3 uTint;
  uniform float uPower;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    // What a camera makes of a bright star: a tiny disc, a glow, and rays from the edges of its shutter
    float glow = 90.0 * exp(-9000.0 * r * r) + 0.011 / (0.004 + r * r * 9.0);
    vec2 q = abs(mat2(0.966, 0.259, -0.259, 0.966) * p);
    float rays = exp(-420.0 * q.y) * exp(-7.0 * q.x) + exp(-420.0 * q.x) * exp(-7.0 * q.y);
    gl_FragColor = vec4(uTint * uPower * (glow + 1.3 * rays) * smoothstep(1.0, 0.35, r), 1.0);
  }
`;

export interface OrbitView {
  at: Date;
  azimuth: number;
  elevation: number;
  /** From top to bottom of a story, degrees. */
  fov: number;
  roll: number;
  heightKm: number;
  /** How far behind the city the camera is, so that its lights come into view. */
  backKm: number;
}

export class OrbitShot {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly added: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] = [];

  /** @param at the stars are set to this moment; a film's few seconds do not move them */
  constructor(private readonly gl: THREE.WebGLRenderer, private readonly earth: NightEarth, private readonly city: { lat: number; lon: number }, private readonly at: Date, milkyWay: THREE.Texture | null, aspect: number) {
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.01, 20);
    if (milkyWay) this.add(createMilkyWay(milkyWay, this.toScene, 1.5, 1.35));
  }

  private readonly toScene = (v: Vec3): Vec3 => eciToSceneAxes(j2000ToEci(v, this.at));

  private add(mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>): void {
    this.added.push(mesh);
    this.earth.sky.add(mesh);
  }

  /** Lines between the stars of a constellation, right ascension and declination in turn. */
  addFigure(lines: number[][]): THREE.ShaderMaterial {
    const [positions, uvs]: [number[], number[]] = [[], []];
    const pieces = lines.flatMap(line => Array.from({ length: line.length / 2 - 1 }, (_, k) => line.slice(2 * k, 2 * k + 4)));
    pieces.forEach(([ra1, dec1, ra2, dec2], k) => {
      const [a, b] = [starDirection(ra1, dec1), starDirection(ra2, dec2)].map(v => new THREE.Vector3(...this.toScene(v)).normalize());
      const length = a.angleTo(b);
      if (length < GAP * 2.5) return;
      const [from, to] = [a.clone().lerp(b, GAP / length).normalize(), b.clone().lerp(a, GAP / length).normalize()];
      const aside = new THREE.Vector3().crossVectors(from, to).normalize().multiplyScalar(LINE_WIDTH);
      const corners = [from.clone().add(aside), from.clone().sub(aside), to.clone().add(aside), to.clone().sub(aside)];
      const [start, end] = [k / pieces.length, (k + 1) / pieces.length];
      for (const n of [0, 1, 2, 2, 1, 3]) {
        positions.push(...corners[n].toArray());
        uvs.push(n < 2 ? start : end, n % 2);
      }
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      vertexShader: LINE_VERTEX, fragmentShader: LINE_FRAGMENT, uniforms: { uDrawn: { value: 1 }, uPower: { value: 0.55 } },
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false,
    }));
    mesh.frustumCulled = false;
    this.add(mesh);
    return mesh.material;
  }

  /** One star that the picture is about, as bright as a lens makes it. */
  addMark(ra: number, dec: number, tint: THREE.Color, size = 0.3): THREE.ShaderMaterial {
    const place = new THREE.Vector3(...this.toScene(starDirection(ra, dec))).normalize();
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size * 2, size * 2), new THREE.ShaderMaterial({
      vertexShader: LINE_VERTEX, fragmentShader: MARK_FRAGMENT, uniforms: { uTint: { value: tint }, uPower: { value: 1 } },
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false,
    }));
    mesh.position.copy(place);
    mesh.lookAt(0, 0, 0);
    mesh.frustumCulled = false;
    this.add(mesh);
    return mesh.material;
  }

  draw({ at, azimuth, elevation, fov, roll, heightKm, backKm }: OrbitView, behind?: () => void): void {
    this.earth.setDate(at);
    const up = new THREE.Vector3(...eciToSceneAxes(observerEci(this.city.lat, this.city.lon, at, 1))).normalize();
    const east = new THREE.Vector3(0, 1, 0).cross(up).normalize();
    const north = new THREE.Vector3().crossVectors(up, east);
    const level = north.multiplyScalar(Math.cos(deg(azimuth))).addScaledVector(east, Math.sin(deg(azimuth)));
    const back = backKm / 6371;
    const over = up.clone().multiplyScalar(Math.cos(back)).addScaledVector(level, -Math.sin(back));
    const ahead = level.multiplyScalar(Math.cos(deg(elevation))).addScaledVector(up, Math.sin(deg(elevation)));
    const right = new THREE.Vector3().crossVectors(ahead, up).normalize();
    const above = new THREE.Vector3().crossVectors(right, ahead);
    this.camera.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, above, ahead.negate()))
      .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), deg(roll)));
    this.camera.position.copy(over).multiplyScalar(EARTH_R + heightKm * KM);
    this.camera.fov = sameWidth(fov, this.camera.aspect);
    this.camera.updateProjectionMatrix();
    this.earth.draw(this.gl, this.camera, behind);
  }

  close(): void {
    this.added.forEach(mesh => {
      this.earth.sky.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    });
  }
}
