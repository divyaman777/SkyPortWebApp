/**
 * stage.ts
 *
 * What stands where at a place. Scene axes: x = east, y = up, z = south, in
 * metres from the place's origin; y = 0 is the place's `base` height.
 */

import * as THREE from 'three';
import { hasRocketModel } from '@/lib/sites/rocket-shapes';
import type { LoadedPlace, Offset, SiteDetails, SiteModel } from '@/lib/sites/site-data';
import { buildModel, repeated, type BuiltModel } from './models/build-model';
import { deckOf, floorOf } from './models/structures';
import type { Obstacle } from './obstacles';

export interface StageItem {
  key: string;
  /** Unique within its site: what SiteViewState.focus names. */
  name: string;
  site: SiteDetails;
  /** On the ground, in the middle of it. */
  position: THREE.Vector3;
  height: number;
  /** Height of its name above the ground: a tilted dish reaches higher than an upright one. */
  labelHeight: number;
  radius: number;
  /** Absent where no size is published: then only a name marks the spot. */
  built?: BuiltModel;
  object?: THREE.Object3D;
  /** What the camera cannot fly through, one for each copy. */
  obstacles: Obstacle[];
}

const REST_ELEVATION = THREE.MathUtils.degToRad(52);
const REST_AZIMUTH = THREE.MathUtils.degToRad(35); // off the equator, so that the shape shows
const PIN_RADIUS = 25;
const WIDEST_ARRAY_VIEW = 16; // widths of one dish, as a radius: wider, and they shrink to dots

export const onGround = ({ terrain }: LoadedPlace, [east, north]: Offset): THREE.Vector3 =>
  new THREE.Vector3(east, terrain.heightAt(east, north), -north);

/** The member in the middle of a cluster, and how far its closer half reaches. */
function coreOf(points: readonly THREE.Vector3[]): { centre: THREE.Vector3; radius: number } {
  const median = (values: number[]) => values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
  const middle = new THREE.Vector3(median(points.map(p => p.x)), median(points.map(p => p.y)), median(points.map(p => p.z)));
  const centre = points.reduce((best, p) => (p.distanceTo(middle) < best.distanceTo(middle) ? p : best)).clone();
  return { centre, radius: Math.max(30, median(points.map(p => p.distanceTo(centre)))) };
}

/** Share of a model's half width that is solid; one can fly through open steelwork. */
function solidShare({ spec }: SiteModel): number {
  if (spec.type === 'enclosure') return 1;
  if (spec.type === 'dish') return 0.5;
  return spec.type === 'structure' && spec.kind === 'building' ? 0.75 : 0;
}

function modelItem(place: LoadedPlace, site: SiteDetails, model: SiteModel, name: string): StageItem {
  const points = model.positions.map(position => onGround(place, position));
  if (model.groundAt) points.forEach(point => point.setY(place.terrain.heightAt(...model.groundAt!)));
  const [east, north] = model.positions[0];
  const own = points[0].y;
  const built = buildModel(model.spec, (e, n) => place.terrain.heightAt(east + e, north + n) - own);
  built.aim?.(place.details.lat > 0 ? Math.PI + REST_AZIMUTH : REST_AZIMUTH, REST_ELEVATION);
  const labelHeight = Math.max(built.height, new THREE.Box3().setFromObject(built.object, true).max.y);
  const share = solidShare(model);
  const obstacles = share ? points.map(({ x, y, z }) => ({ x, z, radius: built.radius * share, bottom: y, top: y + built.height })) : [];
  const common = { key: `${site.id}/${name}`, name, site, height: built.height, labelHeight, built, obstacles };
  if (points.length > 1) {
    const { centre, radius } = coreOf(points);
    return { ...common, position: centre, radius: Math.max(Math.min(radius, built.radius * WIDEST_ARRAY_VIEW), built.radius), object: repeated(built.object, points) };
  }
  built.object.position.copy(points[0]);
  built.object.rotation.y = THREE.MathUtils.degToRad(model.turn ?? 0);
  return { ...common, position: points[0], radius: built.radius, object: built.object };
}

/** The point this far along an arm of a gravitational-wave detector. */
export function armEnd([east, north]: Offset, azimuth: number, length: number): Offset {
  const angle = THREE.MathUtils.degToRad(azimuth);
  return [east + Math.sin(angle) * length, north + Math.cos(angle) * length];
}

/** Where a rocket stands at a launch pad: on the mount that was built for it, or on the ground. */
export function standOf(place: LoadedPlace, site: SiteDetails): { position: THREE.Vector3; groundY: number } {
  const mount = site.models.find(({ spec }) => spec.type === 'structure' && deckOf(spec) !== undefined);
  if (!mount || mount.spec.type !== 'structure') {
    const ground = onGround(place, site.at);
    return { position: ground, groundY: ground.y };
  }
  const [east, north] = mount.positions[0];
  const groundY = place.terrain.heightAt(...mount.groundAt ?? mount.positions[0]);
  return { position: new THREE.Vector3(east, groundY + deckOf(mount.spec)!, -north), groundY: groundY + floorOf(mount.spec) };
}

const DIRECTIONS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
const directionName = (azimuth: number): string => DIRECTIONS[Math.round(azimuth / 45) % DIRECTIONS.length];

function itemsOf(place: LoadedPlace, site: SiteDetails): StageItem[] {
  const names = new Map<string, number>();
  const unique = (name: string) => {
    const count = (names.get(name) ?? 0) + 1;
    names.set(name, count);
    return count === 1 ? name : `${name} ${count}`;
  };
  const items = site.models.map(model => modelItem(place, site, model, unique(model.name)));
  const pin = (name: string, at: Offset): StageItem =>
    ({ key: `${site.id}/${name}`, name, site, position: onGround(place, at), height: 0, labelHeight: 0, radius: PIN_RADIUS, obstacles: [] });
  const modelled = new Set(site.models.map(model => model.hardware));
  const pins = site.hardware.flatMap((hardware, k) => (modelled.has(k) || !hardware.at ? [] : [pin(unique(hardware.name), hardware.at)]));
  const arms = site.arms;
  arms?.azimuths.forEach(azimuth => pins.push(pin(`End of the ${directionName(azimuth)} arm`, armEnd(site.at, azimuth, arms.lengthM))));
  return items.length + pins.length > 0 ? [...items, ...pins] : [pin(site.name, site.at)];
}

export const buildStage = (place: LoadedPlace): StageItem[] => place.details.sites.flatMap(site => itemsOf(place, site));

/** What the camera should fit into the view, and how high to look from. */
export interface Framing { target: THREE.Vector3; radius: number; elevation: number }

const NEIGHBOURHOOD_M = 700;
const ARMS_VIEW = 0.5; // of an arm's length, as a radius
const PHOTO_VIEW_M = 700;
const SHARP_PHOTO_VIEW_M = 210;
const PAD_RADIUS = 62;
const COMPACT = 14; // widths of the main piece, as a radius
const [LOW_VIEW, HIGH_VIEW] = [0.2, 0.75];

/** Tall things from near the ground, flat ones from above. */
const ARRAY_VIEW = 0.36;
const elevationFor = (radius: number, height: number): number =>
  THREE.MathUtils.clamp(LOW_VIEW + (radius / Math.max(height, 1) - 1.5) * 0.11, LOW_VIEW, HIGH_VIEW);

/** All of a site if it is compact; otherwise its main piece. */
export function framingOf(place: LoadedPlace, items: readonly StageItem[], siteId: string, focus: string | null): Framing {
  const site = place.details.sites.find(({ id }) => id === siteId) ?? place.details.sites[0];
  const own = items.filter(item => item.site.id === site.id);
  const single = ({ position, height, radius, built }: StageItem): Framing => ({
    target: position.clone().setY(position.y + height * 0.46),
    radius: Math.max(radius * 0.92, height * 0.56, 12),
    elevation: built && radius > built.radius ? ARRAY_VIEW : elevationFor(radius, height),
  });
  const chosen = own.find(({ name }) => name === focus);
  if (chosen) return single(chosen);
  if (site.arms) {
    const ends = site.arms.azimuths.map(azimuth => onGround(place, armEnd(site.at, azimuth, site.arms!.lengthM)));
    const middle = ends.reduce((sum, end) => sum.add(end), onGround(place, site.at)).divideScalar(ends.length + 1);
    return { target: middle, radius: site.arms.lengthM * ARMS_VIEW, elevation: HIGH_VIEW };
  }
  const centre = onGround(place, site.at);
  const hasRocket = [...(site.rockets ?? []), ...(site.history ?? [])].some(hasRocketModel);
  const main = own.find(({ object }) => object);
  // Nothing stands there: from higher up the photo shows more
  if (!main && !hasRocket) {
    const isSharp = place.details.closeups?.includes(site.id);
    return { target: centre, radius: isSharp ? SHARP_PHOTO_VIEW_M : PHOTO_VIEW_M, elevation: HIGH_VIEW };
  }
  if (site.kind === 'launch-pad') {
    const near = own.filter(({ position }) => position.distanceTo(centre) < 130);
    const tallest = Math.max(60, ...near.map(({ height }) => height));
    return { target: centre.clone().setY(centre.y + tallest * 0.36), radius: Math.max(PAD_RADIUS, tallest * 0.56), elevation: LOW_VIEW };
  }
  if (!main) return single(own[0]);
  const box = new THREE.Box3();
  own.filter(({ position }) => position.distanceTo(main.position) < NEIGHBOURHOOD_M).forEach(({ position, height, radius }) => {
    box.expandByPoint(position.clone().add(new THREE.Vector3(radius, height, radius)));
    box.expandByPoint(position.clone().sub(new THREE.Vector3(radius, 0, radius)));
  });
  const size = box.getSize(new THREE.Vector3());
  const width = Math.max(size.x, size.z);
  const isCompact = own.length > 1 && width < main.radius * COMPACT;
  return isCompact ? { target: box.getCenter(new THREE.Vector3()), radius: width * 0.42, elevation: elevationFor(width / 2, size.y) } : single(main);
}
