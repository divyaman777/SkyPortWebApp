/**
 * actors.ts
 *
 * Everything that flies: both stages, their fire, the glow around the ship, the
 * satellites and the vapour. One set of them, which moves between the drawing of
 * the site and the drawing in space, whichever is on screen.
 */

import * as THREE from 'three';
import type { Shot } from '@/lib/starship/director';
import type { FlightData, VehicleState } from '@/lib/starship/flight';
import { airAt } from '@/lib/starship/atmosphere';
import { airPressure } from '@/lib/starship/globe';
import { flapsAt, frostAt, plasmaAt, satelliteAge, SATELLITE_SPEED, type FlapFold } from '@/lib/starship/motions';
import { TRENCH } from '@/lib/starship/pad';
import { radiatingTemperature, stagnationHeat } from '@/lib/starship/readouts';
import { Exhaust, type Flame } from './exhaust';
import { Glow } from './glow';
import { Plasma } from './plasma';
import type { SiteLight } from './site-light';
import { stageFrame } from './stage-frame';
import { Vapour } from './vapour';
import { BODY_RADIUS, BOOSTER_ENGINES, buildBooster, buildShip, EngineGlow, SHIP_ENGINES, SHIP_LENGTH, SLOT, STAGES_MEET, type Ship, type Vehicle } from './vehicles';

export interface Finesse {
  /** Steps along each line of sight through fire. */
  steps: number;
  /** The same through the vapour around the rocket. */
  vapourSteps: number;
}
export const FINE: Finesse = { steps: 30, vapourSteps: 26 };
export const PLAIN: Finesse = { steps: 16, vapourSteps: 14 };

const DAY_PART = 40_000; // seconds after liftoff: between the two catches
/** Size of a satellite, metres. SpaceX has not published it: as wide as the slot lets through. */
const SATELLITE = { width: 6.4, height: 0.42, length: 3.1 };
/** What white paper sends back beside the fire of all engines, as far away as the Sun would be as bright. */
const FIRE = new THREE.Vector3(3.2, 1.5, 0.42);
/** How much brighter than sunlit paper the flame is; in space the picture is made without measuring light. */
const FLAME_BRIGHTNESS = 3.4;

const [offset, speed, up, place, light] = Array.from({ length: 5 }, () => new THREE.Vector3());
const SHADOWS_REACH = 240; // metres

const [turn, matrix] = [new THREE.Quaternion(), new THREE.Matrix4()];

/** A flat satellite as it is stacked: the folded solar array, antennas and the frame around them. Drawn, because no plans are public. */
function satellitePanels(): THREE.CanvasTexture {
  const [width, height] = [512, 256];
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width, height });
  const ink = canvas.getContext('2d')!;
  const box = (color: string, x: number, y: number, w: number, h: number) => { ink.fillStyle = color; ink.fillRect(x, y, w, h); };
  box('#a9adb3', 0, 0, width, height);
  box('#5d6168', 8, 8, width - 16, height - 16);
  for (let k = 0; k < 12; k++) for (let row = 0; row < 4; row++) box((k + row) % 2 ? '#1d2b4a' : '#22335a', 16 + k * 24, 16 + row * 56, 22, 53);
  for (let k = 0; k < 3; k++) for (let row = 0; row < 3; row++) box('#d9dbdc', 318 + k * 60, 18 + row * 75, 53, 66);
  box('#b98a3c', 306, 14, 6, height - 28);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export class Actors {
  /** Around the origin of the frame. */
  readonly root = new THREE.Group();
  /** Lights up what is close to the fire. */
  readonly fireLight = new THREE.PointLight('#ffc9a4', 0, 0, 2);
  private readonly booster: Vehicle = buildBooster();
  private readonly ship: Ship = buildShip();
  private readonly boosterFire: Exhaust;
  private readonly shipFire: Exhaust;
  private readonly boosterGlow = new EngineGlow(BOOSTER_ENGINES, 0.12);
  private readonly shipGlow = new EngineGlow(SHIP_ENGINES, 0.5);
  private readonly plasma: Plasma;
  private readonly vapour: Vapour;
  private readonly glow = new Glow(6);
  private readonly satellites: THREE.InstancedMesh;
  private readonly casters = new Set<THREE.Object3D>();
  private casts = true;
  private readonly fold: FlapFold = { forward: 0, aft: 0 };

  constructor(private readonly data: FlightData, private readonly finesse: Finesse) {
    this.boosterFire = new Exhaust(BOOSTER_ENGINES, finesse.steps);
    this.shipFire = new Exhaust(SHIP_ENGINES, finesse.steps);
    this.vapour = new Vapour(finesse.vapourSteps);
    this.plasma = new Plasma(SHIP_LENGTH, BODY_RADIUS, finesse.steps * 2);
    for (const { root } of [this.booster, this.ship]) root.traverse(part => { if (part.castShadow) this.casters.add(part); });
    this.booster.root.add(this.boosterFire.mesh, this.boosterGlow.mesh);
    this.ship.root.add(this.shipFire.mesh, this.shipGlow.mesh);
    const bus = new THREE.MeshStandardMaterial({ map: satellitePanels(), roughness: 0.42, metalness: 0.35 });
    this.satellites = new THREE.InstancedMesh(new THREE.BoxGeometry(SATELLITE.length, SATELLITE.height, SATELLITE.width), bus, data.satellites);
    this.satellites.castShadow = this.satellites.receiveShadow = true;
    this.satellites.frustumCulled = false;
    this.root.add(this.booster.root, this.ship.root, this.plasma.mesh, this.satellites, this.vapour.root, this.glow.mesh, this.fireLight);
  }

  /** The fire that lights up the site: where it is on pad axes, how strong, and its light. */
  readonly fire = { at: new THREE.Vector3(), power: 0, light: new THREE.Vector3() };
  light: SiteLight | null = null;
  readonly times = this.data.times;

  setLight(light: SiteLight): void {
    this.light = light;
    this.vapour.setLight(light);
  }

  update(shot: Shot): void {
    const { mission } = shot;
    const { origin, seconds } = stageFrame;
    this.root.visible = true;
    // The booster had been taken off the tower long before the ship came back
    this.booster.root.visible = mission < DAY_PART;
    this.ship.root.visible = shot.isStacked || shot.ship.base.distanceTo(shot.eye) < 60_000;
    this.placeVehicle(this.booster, shot.booster);
    this.placeVehicle(this.ship, shot.ship);
    this.booster.skin.frost.value = mission < this.data.times.boosterLandingBurn - 60 ? frostAt(mission) : 0.1;
    this.ship.skin.frost.value = mission < DAY_PART ? frostAt(mission) * 0.8 : 0;

    flapsAt(mission, this.data.times, this.fold);
    this.ship.foldFlaps(this.fold.forward, this.fold.aft);
    const { deployStart, deployEnd } = this.data.times;
    this.ship.openSlot(mission > deployStart - 120 && mission < deployEnd + 300);

    this.castShadows(!shot.isOnSite || Math.min(shot.boosterHeight, shot.shipHeight) < SHADOWS_REACH);
    this.showFire(shot, seconds);
    this.showPlasma(shot, seconds);
    this.showSatellites(shot);
    if (this.light) this.vapour.show(shot, this.light, light.copy(this.fire.light).multiplyScalar(0.1 * this.fire.power));
    this.vapour.root.position.copy(origin).negate();
  }

  /** The Sun is not a point: from high up, a shadow no wider than this has all but melted away before it reaches the ground. */
  private castShadows(casts: boolean): void {
    if (casts === this.casts) return;
    this.casts = casts;
    for (const { root } of [this.booster, this.ship]) root.traverse(part => { if (this.casters.has(part)) part.castShadow = casts; });
  }

  private placeVehicle({ root }: Vehicle, { base, turn: turned }: VehicleState): void {
    root.position.copy(base).sub(stageFrame.origin);
    root.quaternion.copy(turned);
    root.updateMatrixWorld(true);
  }

  private flameOf(state: VehicleState, height: number, shot: Shot): Flame {
    const against = Math.max(0, -state.speed.dot(state.axis)); // it flies into its own flame
    const distance = Math.hypot(state.base.x, state.base.z);
    const floor = distance < 9 ? TRENCH.floor : 0;
    const room = shot.isOnSite ? Math.max(1, (state.base.y - floor) / Math.max(0.2, state.axis.y)) : Infinity;
    const pressure = airPressure(height);
    return { engines: state.engines, throttle: state.throttle, pressure, headwind: against * pressure, room: Math.min(room, 1e6), bright: shot.isOnSite ? FLAME_BRIGHTNESS : 1 };
  }

  private showFire(shot: Shot, seconds: number): void {
    const { booster, ship, boosterHeight, shipHeight } = shot;
    this.boosterFire.show(this.flameOf(booster, boosterHeight, shot), seconds);
    const shipFlame = this.flameOf(ship, shipHeight, shot);
    // Until they are apart, the booster's dome stops the ship's fire
    const { hotStaging } = this.data.times;
    if (shot.mission < hotStaging + 6) {
      const apart = offset.copy(ship.base).sub(booster.base).dot(ship.axis) - STAGES_MEET + 3.4;
      if (Math.abs(booster.axis.dot(ship.axis)) > 0.94) shipFlame.room = Math.max(3.4, apart);
    }
    this.shipFire.show(shipFlame, seconds);
    this.boosterGlow.show(booster.throttle > 0.01 ? booster.engines : 0);
    this.shipGlow.show(ship.throttle > 0.01 ? ship.engines : 0);

    const flicker = 0.92 + 0.08 * Math.sin(seconds * 37) * Math.sin(seconds * 23.7);
    this.glow.begin();
    const shine = (state: VehicleState, height: number, all: number) => {
      const power = state.engines === 0 ? 0 : (state.throttle * Math.sqrt(state.engines / all)) * flicker;
      if (power <= 0) return 0;
      place.copy(state.base).addScaledVector(state.axis, -5).sub(stageFrame.origin);
      const thick = airPressure(height);
      // The camera on the site makes its own glow
      if (!shot.isOnSite) this.glow.add(place, THREE.MathUtils.lerp(26, 56, power) * (all > 10 ? 1 : 0.6), [1, 0.72, 0.8], 0.42 * power * THREE.MathUtils.lerp(0.6, 1, thick));
      return power;
    };
    const boosterPower = shine(booster, boosterHeight, 33);
    const shipPower = shot.isStacked ? 0 : shine(ship, shipHeight, 6);

    const lit = boosterPower >= shipPower ? booster : ship;
    const power = Math.max(boosterPower, shipPower);
    this.fireLight.position.copy(lit.base).addScaledVector(lit.axis, -14).sub(stageFrame.origin);
    this.fireLight.intensity = power * 5200;
    this.fire.at.copy(lit.base);
    this.fire.power = power;
    this.fire.light.copy(FIRE).multiplyScalar(flicker);

    this.glow.end();
  }

  private showPlasma(shot: Shot, seconds: number): void {
    const glow = plasmaAt(shot.mission, this.data.times);
    speed.copy(shot.ship.speed);
    this.ship.skin.heat.value = shot.isStacked ? 0 : radiatingTemperature(stagnationHeat(airAt(shot.shipHeight).density, speed.length()));
    speed.normalize();
    this.ship.skin.wind.value.copy(speed);
    this.plasma.show(place.copy(shot.ship.base).sub(stageFrame.origin), shot.ship.axis, speed, glow * (0.93 + 0.07 * Math.sin(seconds * 11)), seconds);
  }

  private showSatellites({ mission, ship }: Shot): void {
    const { times, satellites } = this.data;
    this.satellites.visible = mission > times.deployStart && mission < times.deployEnd + 600;
    if (!this.satellites.visible) return;
    const height = (SLOT.bottom + SLOT.top) / 2;
    for (let k = 0; k < satellites; k++) {
      const age = satelliteAge(k, satellites, mission, times);
      // Before its turn it waits inside
      const out = age < 0 ? 0 : age * SATELLITE_SPEED;
      const roll = age < 0 ? 0 : (((k * 37) % 11) - 5) * 0.0006 * Math.max(0, age - 14);
      place.set(-out, height, 0).applyQuaternion(ship.turn).add(ship.base).sub(stageFrame.origin);
      turn.setFromAxisAngle(up.set(0, 0, 1), roll).premultiply(ship.turn);
      matrix.compose(place, turn, offset.setScalar(age < 0 ? 0 : 1));
      this.satellites.setMatrixAt(k, matrix);
    }
    this.satellites.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    [this.booster, this.ship, this.boosterFire, this.shipFire, this.boosterGlow, this.shipGlow, this.plasma, this.vapour, this.glow].forEach(part => part.dispose());
    this.satellites.geometry.dispose();
    const bus = this.satellites.material as THREE.MeshStandardMaterial;
    bus.map?.dispose();
    bus.dispose();
    this.satellites.dispose();
  }
}
