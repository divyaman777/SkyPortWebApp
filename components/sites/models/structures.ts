/**
 * What stands around a launch pad. Heights are published ones; positions and
 * footprints come from maps, aerial photos and, in the United States, laser scans.
 */

import * as THREE from 'three';
import type { Kit } from './kit';
import { buildBuilding, type BuildingSpec } from './structures/buildings';
import { buildLaunchMount, buildMobileLauncher, MOBILE_LAUNCHER_DECK, type LaunchMountSpec } from './structures/launcher';
import { buildCatchTower, buildLaunchTower, type CatchTowerSpec, type LaunchTowerSpec } from './structures/launch-towers';
import { buildLaunchTable, type LaunchTableSpec } from './structures/launch-tables';
import { buildRollingTower, buildSwingTower, type RollingTowerSpec, type SwingTowerSpec } from './structures/service-towers';
import { buildSoyuzPad, SOYUZ_DECK, SOYUZ_FOOT, type SoyuzPadSpec } from './structures/soyuz-pad';
import { buildLightningTower, buildLightTower, buildWaterTower, type LightningTowerSpec, type LightTowerSpec, type WaterTowerSpec } from './structures/masts';
import { buildMuLauncher, buildMuTower, type MuLauncherSpec, type MuTowerSpec } from './structures/uchinoura';

export type StructureSpec =
  | LightningTowerSpec | LaunchTowerSpec | CatchTowerSpec | BuildingSpec | WaterTowerSpec | LaunchMountSpec
  | SoyuzPadSpec | LaunchTableSpec | RollingTowerSpec | SwingTowerSpec | LightTowerSpec | MuTowerSpec | MuLauncherSpec
  | { kind: 'mobile-launcher' };

function kitOf(spec: StructureSpec): Kit {
  switch (spec.kind) {
    case 'lightning-tower': return buildLightningTower(spec);
    case 'launch-tower': return buildLaunchTower(spec);
    case 'catch-tower': return buildCatchTower(spec);
    case 'building': return buildBuilding(spec);
    case 'water-tower': return buildWaterTower(spec);
    case 'launch-mount': return buildLaunchMount(spec);
    case 'mobile-launcher': return buildMobileLauncher();
    case 'soyuz-pad': return buildSoyuzPad(spec);
    case 'launch-table': return buildLaunchTable(spec);
    case 'rolling-tower': return buildRollingTower(spec);
    case 'swing-tower': return buildSwingTower(spec);
    case 'light-tower': return buildLightTower(spec);
    case 'mu-tower': return buildMuTower(spec);
    case 'mu-launcher': return buildMuLauncher(spec);
  }
}

export const buildStructure = (spec: StructureSpec): THREE.Group => kitOf(spec).build();

/** How high above the ground a rocket's foot is on it (below, where it hangs); undefined if it is not made for that. */
export function deckOf(spec: StructureSpec): number | undefined {
  switch (spec.kind) {
    case 'mobile-launcher': return MOBILE_LAUNCHER_DECK;
    case 'launch-mount':
    case 'launch-table': return spec.deck;
    case 'soyuz-pad': return SOYUZ_FOOT;
    default: return undefined;
  }
}

/** How high above the ground one stands beside the rocket. */
export const floorOf = (spec: StructureSpec): number => (spec.kind === 'soyuz-pad' ? SOYUZ_DECK : 0);
