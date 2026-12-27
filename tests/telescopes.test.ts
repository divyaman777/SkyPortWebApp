import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildModel, disposeGeometry, type BuiltModel } from '@/components/sites/models/build-model';
import { buildEnclosure } from '@/components/sites/models/enclosure';
import type { PlaceDetails, SiteModel } from '@/lib/sites/site-data';

const DATA = resolve(__dirname, '../public/data/sites');
const DEGREE = Math.PI / 180;
const FLAT = () => 0;
/** Railings, aerials and lightning rods stand above the published height. */
const ROOF_FITTINGS = 2.5;

const models = readdirSync(DATA)
  .filter(file => file.endsWith('.json') && file !== 'rockets.json')
  .flatMap(file => (JSON.parse(readFileSync(resolve(DATA, file), 'utf8')) as PlaceDetails).sites)
  .flatMap(site => site.models.map(model => [`${site.id}: ${model.name}`, model] as const))
  // Equal antennas are tested once
  .filter(([, { spec }], k, all) => all.findIndex(([, other]) => JSON.stringify(other.spec) === JSON.stringify(spec)) === k);

const fromFile = ({ spec }: SiteModel) => spec.type === 'dish' && (spec.design === 'dsn-34m' || spec.design === 'dsn-70m');
const dishes = models.flatMap(([name, model]) => (model.spec.type === 'dish' && !fromFile(model) ? [[name, model.spec, model.positions.length] as const] : []));
const enclosures = models.flatMap(([name, { spec }]) => (spec.type === 'enclosure' ? [[name, spec] as const] : []));

function visibleMeshes(object: THREE.Object3D): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  object.updateMatrixWorld(true);
  object.traverseVisible(part => { if (part instanceof THREE.Mesh) meshes.push(part); });
  return meshes;
}

function boundsOf(object: THREE.Object3D): THREE.Box3 {
  const bounds = new THREE.Box3();
  visibleMeshes(object).forEach(mesh => bounds.expandByObject(mesh, true));
  return bounds;
}

const trianglesOf = (object: THREE.Object3D): number =>
  visibleMeshes(object).reduce((sum, { geometry }) => sum + (geometry.index ?? geometry.getAttribute('position')).count / 3, 0);

/** Unit vector towards a point of the sky; x = east, y = up, z = south. */
const towards = (azimuth: number, elevation: number) =>
  new THREE.Vector3(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), -Math.cos(azimuth) * Math.cos(elevation));

/** The part that carries the mirror: its own upright axis points along the line of sight. */
const partLookingAlong = (object: THREE.Object3D, sight: THREE.Vector3) =>
  visibleMeshes(object).find(mesh => new THREE.Vector3().setFromMatrixColumn(mesh.matrixWorld, 1).normalize().dot(sight) > 1 - 1e-6);

const SIGHTS = [[0, 30], [75, 52], [215, 40], [300, 70]].map(([azimuth, elevation]) => [azimuth * DEGREE, elevation * DEGREE] as const);

describe('dishes', () => {
  it.each(dishes)('%s is as wide as published', (_, spec) => {
    const model = buildModel(spec as SiteModel['spec'], FLAT);
    model.aim!(0, Math.PI / 2);
    const { min, max } = boundsOf(model.object);
    // From east to west: offset dishes reach farther from north to south
    expect(max.x - min.x).toBeGreaterThan(spec.diameter * 0.98);
    expect(max.x - min.x).toBeLessThan(spec.diameter * 1.06);
    disposeGeometry(model.object);
  });

  it.each(dishes)('%s points where it is told to', (_, spec) => {
    const model = buildModel(spec as SiteModel['spec'], FLAT);
    for (const [azimuth, elevation] of SIGHTS) {
      model.aim!(azimuth, elevation);
      expect(partLookingAlong(model.object, towards(azimuth, elevation)), `azimuth ${azimuth / DEGREE}`).toBeDefined();
    }
    disposeGeometry(model.object);
  });

  it.each(dishes)('%s is light enough to draw', (_, spec, count) => {
    const { object } = buildModel(spec as SiteModel['spec'], FLAT);
    expect(trianglesOf(object)).toBeLessThan(count > 1 ? 10_000 : 150_000);
    disposeGeometry(object);
  });

  it.each(['dsn-34m', 'dsn-70m'])('%s comes as a file of reasonable size', name => {
    const file = resolve(__dirname, `../public/models/${name}.glb`);
    expect(existsSync(file)).toBe(true);
    expect(statSync(file).size).toBeLessThan(1.5e6);
  });
});

describe('observatories', () => {
  /**
   * No mirror here looks at the sky through a shutter: one dome stays shut until its mirror is in,
   * one has a cloth in front, and LAMOST has a test of its own.
   */
  const WITHOUT_VIEW = ['elt', 'jcmt', 'lamost'];
  /** Their mirrors always lean by the same angle. */
  const FIXED_ELEVATION = { het: 55 * DEGREE, salt: 53 * DEGREE } as Record<string, number>;
  /** How much taller than the dome the tower is from which the mirror is aligned. */
  const ALIGNMENT_TOWER = { het: 2, salt: 2 } as Record<string, number>;
  /** Two mirrors side by side. */
  const MIRRORS_AT = { lbt: [-7.2, 7.2] } as Record<string, number[]>;
  const open = (spec: (typeof enclosures)[number][1], azimuth: number, elevation: number): BuiltModel => {
    const model = buildEnclosure(spec);
    model.aim(azimuth, elevation);
    model.setOpen(true);
    return model;
  };

  it.each(enclosures)('%s is as tall as its source says', (_, spec) => {
    const { object } = buildEnclosure(spec);
    const { max } = boundsOf(object);
    expect(max.y).toBeGreaterThan(spec.height - 0.6);
    expect(max.y).toBeLessThan(spec.height + ROOF_FITTINGS + (ALIGNMENT_TOWER[spec.design] ?? 0));
    expect(trianglesOf(object)).toBeLessThan(40_000);
    disposeGeometry(object);
  });

  it.each(enclosures.filter(([, { design }]) => !WITHOUT_VIEW.includes(design)))('%s has a free view from the whole mirror when it is open', (_, spec) => {
    for (const degrees of [35, 52, 72]) {
      const [azimuth, elevation] = [130 * DEGREE, FIXED_ELEVATION[spec.design] ?? degrees * DEGREE];
      const model = open(spec, azimuth, elevation);
      const sight = towards(azimuth, elevation);
      const mirror = partLookingAlong(model.object, sight);
      expect(mirror, 'a telescope that looks along the line of sight').toBeDefined();
      const centre = new THREE.Vector3().setFromMatrixPosition(mirror!.matrixWorld);
      const across = new THREE.Vector3(Math.cos(azimuth), 0, Math.sin(azimuth));
      const upwards = across.clone().cross(sight);
      const building = model.object.children.slice(0, 2).flatMap(visibleMeshes);
      const reach = (spec.mirror / 2) * 0.96;
      for (const offset of MIRRORS_AT[spec.design] ?? [0]) {
        for (const [x, y] of [[0, 0], [reach, 0], [-reach, 0], [0, reach], [0, -reach]]) {
          const from = centre.clone().addScaledVector(across, offset + x).addScaledVector(upwards, y);
          const [hit] = new THREE.Raycaster(from, sight).intersectObjects(building, false);
          expect(hit && `blocked ${hit.distance.toFixed(1)} m away at ${degrees} degrees, ${x.toFixed(1)}/${y.toFixed(1)} from the middle`).toBeUndefined();
        }
      }
      disposeGeometry(model.object);
    }
  });

  it('LAMOST stands still, and its light has a free way from the sky to the second mirror', () => {
    const [, spec] = enclosures.find(([, { design }]) => design === 'lamost')!;
    const model = open(spec, 200 * DEGREE, 60 * DEGREE);
    const [building, dome] = model.object.children;
    expect(dome.rotation.y).toBeCloseTo(0);
    const walls = [building, dome].flatMap(visibleMeshes);
    const besideTheFocus = new THREE.Vector3(0.2, 17, 8);
    const isFree = (direction: THREE.Vector3, metres: number) => new THREE.Raycaster(besideTheFocus, direction, 0, metres).intersectObjects(walls, false).length === 0;
    for (const degrees of [35, 60, 90, 120]) expect(isFree(towards(0, degrees * DEGREE), 200), `${degrees} degrees above the northern horizon`).toBe(true);
    expect(isFree(towards(Math.PI, 25 * DEGREE), 39), 'up the tunnel').toBe(true);
    disposeGeometry(model.object);
  });

  it.each(enclosures)('%s hides its telescope when it shuts', (_, spec) => {
    const model = buildEnclosure(spec);
    const before = trianglesOf(model.object);
    model.setOpen(true);
    model.setOpen(false);
    expect(trianglesOf(model.object)).toBe(before);
    disposeGeometry(model.object);
  });
});
