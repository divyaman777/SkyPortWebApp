/** A round dish on a mount: the pieces that every such antenna has, put together. */

import { Kit } from '../kit';
import type { Mount } from '../mounts';
import { addFocus, addFramework, addGear, addHub, addMirror, addReceiverCone, type Bowl, type FocusShape, type FrameworkShape, type GearShape, type MirrorShape } from '../reflector';
import { steerable, type SteerableModel } from '../steerable';

export interface ClassicDish {
  bowl: Bowl;
  mirror: MirrorShape;
  framework: FrameworkShape;
  focus: FocusShape;
  cone?: Parameters<typeof addReceiverCone>[2];
  hub?: Parameters<typeof addHub>[2];
  gear?: GearShape;
  /** Height of the axle. */
  axle: number;
  mount: Mount;
  /** Parts of the dish that only this antenna has. */
  extras?: (kit: Kit, bowl: Bowl) => void;
}

export function classicDish({ bowl, mirror, framework, focus, cone, hub, gear, axle, mount, extras }: ClassicDish): SteerableModel {
  const dish = new Kit();
  addMirror(dish, bowl, mirror);
  addFramework(dish, bowl, framework);
  const top = addFocus(dish, bowl, focus);
  if (cone) addReceiverCone(dish, bowl, cone);
  if (hub) addHub(dish, bowl, hub);
  if (gear) addGear(dish, gear);
  extras?.(dish, bowl);
  return steerable({ fixed: mount.fixed.build(), turning: mount.turning.build(), tipping: dish.build(), axis: axle, height: axle + top, radius: bowl.radius });
}
