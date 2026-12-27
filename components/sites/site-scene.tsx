'use client';

/** One place on Earth in 3D: its ground, sky and hardware. */

import { useCallback, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { DsnDish } from '@/lib/dsn';
import type { SunPlace } from '@/lib/sites/daylight';
import { rocketHeight } from '@/lib/sites/rocket-shapes';
import type { LoadedPlace } from '@/lib/sites/site-data';
import { useSiteView } from '@/lib/sites/site-store';
import { useView } from '@/lib/view-store';
import { hiddenRocketShare } from './arrival-view';
import { CloseSurroundings } from './close-surroundings';
import { LaserArms } from './laser-arms';
import { hiddenShare } from './obstacles';
import { PadRocket } from './pad-rocket';
import { SiteCamera } from './site-camera';
import { SiteGround } from './site-ground';
import type { SiteLabelBoard } from './site-labels';
import { SiteModels } from './site-models';
import { SiteSky } from './site-sky';
import { framingOf, standOf, type StageItem } from './stage';
import { SITE_TONE_MAPPING } from './tone-curve';

const NIGHT_ALTITUDE = -6;
const ROCKET_REACH_M = 40;
function LabelUpdater({ board, items }: { board: SiteLabelBoard; items: readonly StageItem[] }) {
  useFrame(({ camera, size }) => board.update(items, camera, size.width, size.height), -90);
  return null;
}

interface SiteSceneProps {
  place: LoadedPlace;
  items: readonly StageItem[];
  board: SiteLabelBoard;
  date: Date;
  sun: SunPlace;
  dishes: ReadonlyMap<string, DsnDish>;
  rocketId: string | null;
  onReady: () => void;
}

export function SiteScene({ place, items, board, date, sun, dishes, rocketId, onReady }: SiteSceneProps) {
  const { quality } = useView();
  const { siteId, focus, flight } = useSiteView();
  const { details, terrain } = place;
  const { size } = terrain.notes.far;
  const close = terrain.closeups.find(ground => ground.siteId === siteId) ?? null;
  const framing = useMemo(() => framingOf(place, items, siteId, focus), [place, items, siteId, focus]);
  const pad = useMemo(() => {
    const site = details.sites.find(({ id }) => id === siteId);
    return site ? standOf(place, site) : null;
  }, [details, place, siteId]);
  const hiddenFrom = useCallback((eye: THREE.Vector3) => {
    const hidden = hiddenShare(framing.target, framing.radius, eye, items.flatMap(({ obstacles }) => obstacles));
    if (!rocketId || !pad || focus) return hidden;
    const structures = items.flatMap(({ object }) => object ?? []);
    return hidden + hiddenRocketShare({ position: pad.position, height: rocketHeight(rocketId) }, eye, structures);
  }, [framing, items, rocketId, pad, focus]);
  /** The name of a pad goes above the rocket on it. */
  const named = useMemo(() => {
    if (!rocketId || !pad) return items;
    return items.map(item => {
      const isUnderRocket = !item.built && Math.hypot(item.position.x - pad.position.x, item.position.z - pad.position.z) < ROCKET_REACH_M;
      return isUnderRocket ? { ...item, labelHeight: rocketHeight(rocketId) + pad.position.y - item.position.y } : item;
    });
  }, [items, pad, rocketId]);

  return (
    <Canvas
      camera={{ fov: 42, near: 0.5, far: 300_000 }}
      dpr={quality === 'high' ? [1, 2] : [1, 1.5]}
      shadows={{ type: THREE.PCFSoftShadowMap }}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: SITE_TONE_MAPPING }}
      role="img"
      aria-label={`${details.sites[0].name} and its surroundings in 3D`}
    >
      <SiteCamera framing={framing} flightNumber={flight} sun={sun} heightAt={terrain.heightAt} topAt={terrain.topAt} hiddenFrom={hiddenFrom} size={size} />
      <LabelUpdater board={board} items={named} />
      <SiteSky date={date} sun={sun} lat={details.lat} lon={details.lon} elevationM={terrain.notes.base} />
      <SiteGround placeId={details.id} terrain={terrain} close={close} onReady={onReady} />
      {close && <CloseSurroundings key={close.siteId} ground={close} />}
      <SiteModels items={items} dishes={dishes} isNight={sun.altitude < NIGHT_ALTITUDE} />
      {details.sites.map(site => site.arms && <LaserArms key={site.id} place={place} site={site} />)}
      {rocketId && pad && <PadRocket key={rocketId} id={rocketId} {...pad} />}
    </Canvas>
  );
}
