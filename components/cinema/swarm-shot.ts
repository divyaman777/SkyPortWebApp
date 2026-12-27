/**
 * swarm-shot.ts
 *
 * Every satellite over a city, as a camera far out in space would record them if
 * its shutter stayed open for a few minutes: each one draws its real way.
 */

import * as THREE from 'three';
import { eciToSceneAxes } from '@/lib/frames';
import { observerEci } from '@/lib/satellite-engine';
import { UNITS_PER_KM } from '@/lib/space-scale';
import type { CrowdMember } from '@/lib/tonight/evening';
import type { Detail, NightEarth } from './night-earth';
import { sameWidth } from './stage';

/** Half of the Earth is in sight. */
export const FROM_AFAR: Detail[] = [{ reach: 60, pixels: 3600 }, { reach: 14, pixels: 2912 }];

const TRAIL_VERTEX = /* glsl */ `
  attribute vec3 next;
  attribute float side;
  attribute float along;   // 0 where the trail begins, 1 where the satellite is at the end
  attribute vec3 tint;
  uniform vec2 uPixel;     // of the picture, in clip space
  uniform float uWidth;
  varying vec3 vTint;
  varying float vAlong;
  varying float vSide;
  void main() {
    vec4 here = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    vec4 there = projectionMatrix * modelViewMatrix * vec4(next, 1.0);
    vec2 way = (there.xy / there.w - here.xy / here.w) / uPixel;
    vec2 aside = normalize(vec2(-way.y, way.x) + vec2(1e-6, 0.0));
    here.xy += aside * side * uWidth * uPixel * here.w;
    gl_Position = here;
    vTint = tint;
    vAlong = along;
    vSide = side;
  }
`;
const TRAIL_FRAGMENT = /* glsl */ `
  uniform float uDrawn;
  uniform float uPower;
  varying vec3 vTint;
  varying float vAlong;
  varying float vSide;
  void main() {
    float behind = uDrawn - vAlong;
    if (behind < 0.0) discard;
    float tail = exp(-3.2 * behind) * smoothstep(0.0, 0.12, vAlong + 0.02);
    float head = smoothstep(0.035, 0.0, behind);
    float round = 1.0 - vSide * vSide;
    gl_FragColor = vec4((vTint * tail + vec3(1.0) * head * 5.0) * uPower * round, 1.0);
  }
`;

export interface SwarmView {
  at: Date;
  /** Compass direction from the city to the camera, and its height over the city's horizon, degrees. */
  azimuth: number;
  elevation: number;
  distanceKm: number;
  /** How far above the city the camera looks, km. */
  aimKm: number;
  /** From top to bottom of a story, degrees. */
  fov: number;
  roll: number;
  /** Share of the minutes that the shutter has been open. */
  drawn: number;
}

const deg = THREE.MathUtils.degToRad;

function trailGeometry(members: CrowdMember[], tintOf: (member: CrowdMember) => THREE.Color): THREE.BufferGeometry {
  const [positions, nexts, sides, alongs, tints, indices]: number[][] = [[], [], [], [], [], []];
  for (const member of members) {
    const points = member.track.map(r => new THREE.Vector3(...eciToSceneAxes(r)).multiplyScalar(UNITS_PER_KM));
    const tint = tintOf(member);
    const first = positions.length / 3;
    points.forEach((point, k) => {
      // The last point has nothing ahead of it, so it goes on as before
      const ahead = points[k + 1] ?? point.clone().multiplyScalar(2).sub(points[k - 1] ?? point);
      for (const side of [-1, 1]) {
        positions.push(point.x, point.y, point.z);
        nexts.push(ahead.x, ahead.y, ahead.z);
        sides.push(side);
        alongs.push(k / (points.length - 1));
        tints.push(tint.r, tint.g, tint.b);
      }
      if (k > 0) {
        const n = first + 2 * k;
        indices.push(n - 2, n - 1, n, n, n - 1, n + 1);
      }
    });
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('next', new THREE.Float32BufferAttribute(nexts, 3));
  geometry.setAttribute('side', new THREE.Float32BufferAttribute(sides, 1));
  geometry.setAttribute('along', new THREE.Float32BufferAttribute(alongs, 1));
  geometry.setAttribute('tint', new THREE.Float32BufferAttribute(tints, 3));
  geometry.setIndex(indices);
  return geometry;
}

const [STARLINK, OTHER] = [new THREE.Color(0.35, 0.72, 1), new THREE.Color(1, 0.62, 0.25)];

export class SwarmShot {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly trails: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

  constructor(private readonly gl: THREE.WebGLRenderer, private readonly earth: NightEarth, private readonly city: { lat: number; lon: number }, members: CrowdMember[], aspect: number) {
    this.camera = new THREE.PerspectiveCamera(40, aspect, 0.01, 60);
    const { width, height } = gl.domElement;
    this.trails = new THREE.Mesh(trailGeometry(members.filter(({ track }) => track.length > 1), ({ isStarlink }) => (isStarlink ? STARLINK : OTHER)), new THREE.ShaderMaterial({
      vertexShader: TRAIL_VERTEX, fragmentShader: TRAIL_FRAGMENT, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uPixel: { value: new THREE.Vector2(2 / width, 2 / height) }, uWidth: { value: (1.9 * width) / 1080 }, uDrawn: { value: 1 }, uPower: { value: 1.5 } },
    }));
    this.trails.frustumCulled = false;
    this.trails.renderOrder = 5;
    earth.ground.add(this.trails);
  }

  draw({ at, azimuth, elevation, distanceKm, aimKm, fov, roll, drawn }: SwarmView, behind?: () => void): void {
    this.earth.setDate(at);
    const up = new THREE.Vector3(...eciToSceneAxes(observerEci(this.city.lat, this.city.lon, at, 1))).normalize();
    const east = new THREE.Vector3(0, 1, 0).cross(up).normalize();
    const north = new THREE.Vector3().crossVectors(up, east);
    const level = north.multiplyScalar(Math.cos(deg(azimuth))).addScaledVector(east, Math.sin(deg(azimuth)));
    const target = up.clone().multiplyScalar((6371 + aimKm) * UNITS_PER_KM);
    const out = level.multiplyScalar(Math.cos(deg(elevation))).addScaledVector(up, Math.sin(deg(elevation)));
    this.camera.position.copy(target).addScaledVector(out, distanceKm * UNITS_PER_KM);
    this.camera.up.copy(up);
    this.camera.lookAt(target);
    this.camera.rotateZ(deg(roll));
    this.camera.fov = sameWidth(fov, this.camera.aspect);
    this.camera.updateProjectionMatrix();
    this.trails.material.uniforms.uDrawn.value = drawn;
    this.earth.draw(this.gl, this.camera, behind);
  }

  close(): void {
    this.earth.ground.remove(this.trails);
    this.trails.geometry.dispose();
    this.trails.material.dispose();
  }
}
