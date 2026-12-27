'use client';

/** The hardware on the ground: dishes that point where the real ones point, domes that open at night. */

import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { DsnDish } from '@/lib/dsn';
import { addObstacle } from './obstacles';
import { siteFrame } from './site-frame';
import type { StageItem } from './stage';

const TURN_PER_SECOND = 0.8; // share of the way left; the real ones take minutes
const CLOSE_ENOUGH = 0.002;

interface Aim { azimuth: number; elevation: number }

/** Turns a dish towards where the live feed says it points, the short way round. */
function LiveDish({ item, dish }: { item: StageItem; dish: DsnDish }) {
  const aim = useRef<Aim | null>(null);
  useFrame((_, delta) => {
    const wanted: Aim = { azimuth: THREE.MathUtils.degToRad(dish.azimuth), elevation: THREE.MathUtils.degToRad(dish.elevation) };
    const now = aim.current;
    if (!now) {
      aim.current = wanted; // it already points there when one arrives
    } else {
      const turn = Math.atan2(Math.sin(wanted.azimuth - now.azimuth), Math.cos(wanted.azimuth - now.azimuth));
      const tip = wanted.elevation - now.elevation;
      if (Math.abs(turn) + Math.abs(tip) < CLOSE_ENOUGH) return;
      const k = 1 - Math.exp(-TURN_PER_SECOND * Math.min(delta, 0.1));
      now.azimuth += turn * k;
      now.elevation += tip * k;
    }
    item.built!.aim!(aim.current!.azimuth, aim.current!.elevation);
    siteFrame.areShadowsStale = true;
  });
  return null;
}

interface SiteModelsProps {
  items: readonly StageItem[];
  dishes: ReadonlyMap<string, DsnDish>;
  isNight: boolean;
}

export function SiteModels({ items, dishes, isNight }: SiteModelsProps) {
  useEffect(() => {
    items.forEach(({ built }) => built?.setOpen?.(isNight));
    siteFrame.areShadowsStale = true;
  }, [items, isNight]);
  useEffect(() => {
    const removers = items.flatMap(({ obstacles }) => obstacles.map(addObstacle));
    return () => removers.forEach(remove => remove());
  }, [items]);
  return (
    <>
      {items.map(({ key, object }) => object && <primitive key={key} object={object} />)}
      {items.map(item => {
        const dish = item.built?.aim && dishes.get(item.name);
        return dish && <LiveDish key={item.key} item={item} dish={dish} />;
      })}
    </>
  );
}
