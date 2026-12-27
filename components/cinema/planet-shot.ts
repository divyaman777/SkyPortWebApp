/**
 * planet-shot.ts
 *
 * A planet as a camera beside it would film it at this very moment: true
 * sunlight, true tilt, its moons and their shadows where they are, its rings.
 * One unit is the planet's radius, and the camera stands at the origin, as the
 * worlds' shaders want it.
 */

import * as THREE from 'three';
import { createRings } from '@/components/solar/saturn-rings';
import { toSceneAxes } from '@/components/solar/solar-frame';
import { halfAxesOf, lightWorld, surfaceOf } from '@/components/solar/world-light';
import { loadMap } from '@/components/solar/world-maps';
import type { Vec3 } from '@/lib/frames';
import { getBody } from '@/lib/solar/bodies';
import { equatorToEcliptic, loadSolarData, positionOf } from '@/lib/solar/ephemeris';
import { axesOf } from '@/lib/solar/orientation';
import { loadRings } from '@/lib/solar/ring-data';
import { placeInPicture, sameWidth } from './stage';
import { createMilkyWay, createStars } from './stars';

const BALL: [number, number, number] = [1, 256, 160];
const FAMILY: Record<string, string[]> = { jupiter: ['io', 'europa', 'ganymede', 'callisto'], saturn: ['titan', 'rhea', 'dione', 'tethys', 'enceladus', 'mimas'], mars: ['phobos', 'deimos'] };

export interface PlanetView {
  /** Around the planet's axis from its noon side, and above its equator on the sunlit side of the rings, degrees. */
  around: number;
  above: number;
  /** From its middle, in its radii. */
  distance: number;
  /** From top to bottom of a story, degrees. */
  fov: number;
  /** Where its middle stands, in half widths of the picture from its own middle. */
  offset: { x: number; y: number };
  roll: number;
}

const deg = THREE.MathUtils.degToRad;
const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const onScene = (v: Vec3): Vec3 => toSceneAxes(equatorToEcliptic(v), new THREE.Vector3()).toArray() as Vec3;

type Globe = { id: string; mesh: THREE.Mesh; material: THREE.ShaderMaterial };

export class PlanetShot {
  private readonly scene = new THREE.Scene();
  private readonly sky = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly unitKm: number;

  private constructor(private readonly gl: THREE.WebGLRenderer, readonly id: string, private readonly globes: Globe[], private readonly rings: { mesh: THREE.Mesh; material: THREE.ShaderMaterial } | null, aspect: number) {
    this.unitKm = halfAxesOf(getBody(id)!).x;
    this.camera = new THREE.PerspectiveCamera(40, aspect, 0.01, 4000);
    globes.forEach(({ mesh }) => this.scene.add(mesh));
    if (rings) this.scene.add(rings.mesh);
  }

  static async open(gl: THREE.WebGLRenderer, id: string, catalogue: Float32Array, milkyWay: THREE.Texture | null, aspect: number): Promise<PlanetShot> {
    await loadSolarData(); // the paths of the moons
    const body = getBody(id)!;
    const unitKm = halfAxesOf(body).x;
    const ball = new THREE.SphereGeometry(...BALL);
    const globes = await Promise.all([body, ...(FAMILY[id] ?? []).flatMap(moon => getBody(moon) ?? [])].map(async world => {
      const material = surfaceOf(world);
      if (world.map) {
        material.uniforms.uMap.value = await loadMap(world.map, gl.capabilities.getMaxAnisotropy());
        material.uniforms.uHasMap.value = 1;
      }
      const mesh = new THREE.Mesh(ball, material);
      mesh.scale.copy(halfAxesOf(world)).divideScalar(unitKm);
      mesh.frustumCulled = false;
      return { id: world.id, mesh, material };
    }));
    const made = id === 'saturn' ? createRings() : null;
    const rings = made && { mesh: new THREE.Mesh(made.geometry, made.material), material: made.material };
    if (rings) {
      rings.material.uniforms.uRings.value = globes[0].material.uniforms.uRings.value = await loadRings();
      rings.material.uniforms.uScale.value = 1 / unitKm;
      rings.mesh.scale.setScalar(1 / unitKm);
      rings.mesh.frustumCulled = false;
    }
    const shot = new PlanetShot(gl, id, globes, rings, aspect);
    shot.sky.add(createStars(catalogue, onScene, 5, 0.9));
    if (milkyWay) shot.sky.add(createMilkyWay(milkyWay, onScene, 0.05));
    return shot;
  }

  draw(days: number, { around, above, distance, fov, offset, roll }: PlanetView, behind?: () => void): void {
    const body = getBody(this.id)!;
    const centre = positionOf(this.id, days)!;
    const sun = toSceneAxes(centre.map(x => -x) as Vec3, new THREE.Vector3()).normalize();
    const north = toSceneAxes(axesOf(body, days).north, new THREE.Vector3()).normalize();
    const sunnyPole = north.clone().multiplyScalar(north.dot(sun) < 0 ? -1 : 1);
    const noon = sun.clone().addScaledVector(sunnyPole, -sun.dot(sunnyPole)).normalize();
    const across = new THREE.Vector3().crossVectors(sunnyPole, noon);
    const out = noon.multiplyScalar(Math.cos(deg(around)) * Math.cos(deg(above)))
      .addScaledVector(across, Math.sin(deg(around)) * Math.cos(deg(above))).addScaledVector(sunnyPole, Math.sin(deg(above)));

    // Look at the middle, then turn so that it comes to stand where the picture wants it
    const z = out.clone();
    const x = new THREE.Vector3().crossVectors(sunnyPole, z).normalize();
    const y = new THREE.Vector3().crossVectors(z, x);
    const level = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    const aim = placeInPicture(offset, fov);
    const shift = new THREE.Quaternion().setFromUnitVectors(aim, new THREE.Vector3(0, 0, -1));
    this.camera.quaternion.copy(level).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), deg(roll))).multiply(shift);
    this.camera.fov = sameWidth(fov, this.camera.aspect);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld(true);

    const place = out.multiplyScalar(-distance); // from the camera to the planet
    for (const { id, mesh, material } of this.globes) {
      const world = getBody(id)!;
      lightWorld(material, world, days, mesh.quaternion);
      material.uniforms.uNight.value = 0;
      const position = positionOf(id, days);
      mesh.visible = position !== null;
      if (!position) continue;
      toSceneAxes(minus(position, centre), mesh.position).divideScalar(this.unitKm).add(place);
    }
    if (this.rings) {
      const { uSun, uNormal } = this.rings.material.uniforms;
      uNormal.value.copy(north);
      uSun.value.copy(sun);
      this.rings.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), north);
      this.rings.mesh.position.copy(place);
    }
    this.gl.render(this.sky, this.camera);
    behind?.();
    this.gl.clearDepth();
    this.gl.render(this.scene, this.camera);
  }

  close(): void {
    this.globes[0].mesh.geometry.dispose();
    this.globes.forEach(({ material }) => material.dispose());
    this.rings?.mesh.geometry.dispose();
    this.rings?.material.dispose();
    this.sky.traverse(part => {
      if (!(part instanceof THREE.Mesh || part instanceof THREE.Points)) return;
      part.geometry.dispose();
      (part.material as THREE.Material).dispose();
    });
  }
}
