/** Puts a building, its turning dome, the shutters and the telescope inside together. */

import * as THREE from 'three';
import { Kit } from '../kit';
import type { SteerableModel } from '../steerable';

export interface EnclosureSizes {
  /** Of the turning part, metres. */
  diameter: number;
  /** From the ground to the top. */
  height: number;
  /** Diameter of the primary mirror. */
  mirror: number;
  slit?: number;
}

export interface EnclosureModel extends SteerableModel {
  /** Shutters open at night. */
  setOpen(isOpen: boolean): void;
}

export interface EnclosureParts {
  fixed: Kit;
  /** Drawn as it stands when it looks north. */
  turning: Kit;
  /** Shutters in both positions. */
  shut: Kit;
  opened: Kit;
}

export const newEnclosure = (): EnclosureParts => ({ fixed: new Kit(), turning: new Kit(), shut: new Kit(), opened: new Kit() });

/** `telescope` is only built once the shutters open: behind closed ones nobody sees it. */
export function enclosure({ fixed, turning, shut, opened }: EnclosureParts, { diameter, height }: EnclosureSizes, telescope?: () => SteerableModel): EnclosureModel {
  const [object, dome] = [new THREE.Group(), new THREE.Group()];
  const [closed, open] = [shut.build(), opened.build()];
  open.visible = false;
  dome.add(turning.build(), closed, open);
  object.add(fixed.build(), dome);
  let inside: SteerableModel | undefined;
  let aimed: readonly [azimuth: number, elevation: number] = [0, Math.PI / 2];
  return {
    object, height, radius: diameter / 2,
    aim(azimuth, elevation) {
      aimed = [azimuth, elevation];
      dome.rotation.y = -azimuth;
      inside?.aim(azimuth, elevation);
    },
    setOpen(isOpen) {
      if (isOpen && !inside && telescope) {
        inside = telescope();
        inside.aim(...aimed);
        object.add(inside.object);
      }
      closed.visible = !isOpen;
      open.visible = isOpen;
      if (inside) inside.object.visible = isOpen;
    },
  };
}
