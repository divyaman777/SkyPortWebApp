/**
 * station-shot.ts
 *
 * A space station over the lights of a city: the real station at its real place
 * during its next pass, in the last sunlight, with the real city below it.
 *
 * Two layers with one camera direction, because no single one can hold both a
 * bolt on a solar wing and the horizon 2,300 km away.
 */

import * as THREE from 'three';
import { createSurroundings } from '@/components/scene/lights';
import { discardSurfaces, loadSpacecraft, type Spacecraft } from '@/components/scene/spacecraft-loader';
import { computeAttitude, sunTrackingAngle } from '@/lib/attitude';
import { eciToSceneAxes, sunPosition } from '@/lib/frames';
import { getStateVector, observerEci } from '@/lib/satellite-engine';
import { REGISTRY_BY_NORAD } from '@/lib/satellite-registry';
import { EARTH_RADIUS_KM, UNITS_PER_KM } from '@/lib/space-scale';
import type { NightEarth } from './night-earth';
import { placeInPicture, sameWidth } from './stage';

const MODELS: Record<number, string> = { 25544: 'iss', 48274: 'tiangong', 20580: 'hubble' };
const SHADOW_PIXELS = 4096;
const SUNLIGHT = 9;
/** Light from the Earth and from its own white walls. A camera opens up for a side that the Sun does not reach. */
const [FILL_IN_SUN, FILL_IN_SHADE] = [0.6, 2.6];
const SURROUNDINGS = { horizon: -0.33, sky: 0.03 };

export interface StationView {
  at: Date;
  /** Where the Sun is: -1 behind the station, 1 behind the camera. */
  light: number;
  /** From the camera to the middle of the station, in half lengths of the station. */
  distance: number;
  /** Where its middle stands, in half widths of the picture from the picture's own middle. */
  offset: { x: number; y: number };
  /** How far the camera looks above the city, degrees. */
  lift: number;
  /** From top to bottom of a story, degrees. */
  fov: number;
  roll: number;
}

const deg = THREE.MathUtils.degToRad;
const scenePoint = (v: [number, number, number]) => new THREE.Vector3(...eciToSceneAxes(v));

export class StationShot {
  private readonly scene = new THREE.Scene();
  private readonly body = new THREE.Group();
  private readonly light = new THREE.DirectionalLight('#ffd9ae', 1);
  private readonly near: THREE.PerspectiveCamera;
  private readonly far: THREE.PerspectiveCamera;
  private readonly surroundings: THREE.WebGLRenderTarget;
  readonly reach: number;

  private constructor(private readonly gl: THREE.WebGLRenderer, readonly noradId: number, private readonly craft: Spacecraft, private readonly earth: NightEarth, private readonly city: { lat: number; lon: number }, aspect: number) {
    this.reach = craft.metres / 2;
    this.body.add(craft.root);
    this.scene.add(this.body, this.light, this.light.target);
    this.light.castShadow = true;
    this.light.shadow.mapSize.set(SHADOW_PIXELS, SHADOW_PIXELS);
    this.light.shadow.bias = -0.0004;
    this.light.shadow.normalBias = 0.05;
    const wide = this.reach * 1.25;
    Object.assign(this.light.shadow.camera, { left: -wide, right: wide, top: wide, bottom: -wide, near: 1, far: wide * 6 });
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
    this.surroundings = createSurroundings(gl, SURROUNDINGS);
    this.scene.environment = this.surroundings.texture;
    this.near = new THREE.PerspectiveCamera(40, aspect, this.reach / 100, this.reach * 30);
    this.far = new THREE.PerspectiveCamera(40, aspect, 0.01, 20);
  }

  static async open(gl: THREE.WebGLRenderer, noradId: number, earth: NightEarth, city: { lat: number; lon: number }, aspect: number): Promise<StationShot | null> {
    const craft = MODELS[noradId] ? await loadSpacecraft(MODELS[noradId], { value: 1 }) : null;
    return craft && new StationShot(gl, noradId, craft, earth, city, aspect);
  }

  draw(view: StationView, behind?: () => void): void {
    const { at, light, distance, offset, lift, fov, roll } = view;
    const state = getStateVector({ noradId: this.noradId }, at)!;
    const place = scenePoint(state.r);
    const zenith = place.clone().normalize();
    const city = scenePoint(observerEci(this.city.lat, this.city.lon, at, EARTH_RADIUS_KM));
    this.earth.setDate(at);
    const sun = this.earth.sunDirection;

    // Look past the station down to the city, then lift the view towards the horizon behind it
    const toCity = city.clone().sub(place).normalize();
    const right = new THREE.Vector3().crossVectors(toCity, zenith).normalize();
    const ahead = toCity.clone().applyAxisAngle(right, deg(lift));
    const up = new THREE.Vector3().crossVectors(right, ahead).normalize();
    right.applyAxisAngle(ahead, deg(roll));
    up.applyAxisAngle(ahead, deg(roll));
    const turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, ahead.clone().negate()));

    for (const camera of [this.near, this.far]) {
      camera.fov = sameWidth(fov, camera.aspect);
      camera.quaternion.copy(turn);
      camera.updateProjectionMatrix();
    }
    // Where the camera is, so that the station comes to stand at its place in the picture
    const line = placeInPicture(offset, fov).applyQuaternion(turn);
    this.near.position.copy(line).multiplyScalar(-distance * this.reach);
    this.near.updateMatrixWorld(true);
    this.far.position.copy(place).multiplyScalar(UNITS_PER_KM);
    this.far.updateMatrixWorld(true);

    computeAttitude(REGISTRY_BY_NORAD.get(this.noradId)?.attitude ?? 'earth-pointing', state, sunPositionInScene(at), at, this.body.quaternion);
    this.body.updateMatrixWorld(true);
    this.turnArrays(sun);
    this.light.position.copy(sun).multiplyScalar(this.reach * 3);
    this.light.intensity = SUNLIGHT;
    this.scene.environmentRotation.setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), zenith));
    this.scene.environmentIntensity = THREE.MathUtils.lerp(FILL_IN_SHADE, FILL_IN_SUN, THREE.MathUtils.smoothstep(light, -0.6, 0.2));

    this.earth.draw(this.gl, this.far);
    behind?.();
    this.gl.clearDepth();
    this.gl.render(this.scene, this.near);
  }

  private turnArrays(sun: THREE.Vector3): void {
    const parent = new THREE.Quaternion();
    for (const hinge of this.craft.hinges) {
      const axis = hinge.userData.sunHinge as 'x' | 'z';
      hinge.parent!.getWorldQuaternion(parent).invert();
      hinge.rotation[axis] = sunTrackingAngle(axis, sun.clone().applyQuaternion(parent));
      hinge.updateMatrixWorld(true);
    }
  }

  close(): void {
    discardSurfaces(this.craft);
    this.surroundings.dispose();
    this.light.dispose();
  }
}

const sunPositionInScene = (at: Date): THREE.Vector3 => scenePoint(sunPosition(at)).normalize();
