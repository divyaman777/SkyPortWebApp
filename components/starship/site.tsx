'use client';

/** Starbase as the flight saw it: the measured land, the pad with its moving arms, the sky and the light of that day. */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { sunAt } from '@/lib/sites/daylight';
import { lightAt } from '@/lib/sites/light';
import { loadPlace, type LoadedPlace } from '@/lib/sites/site-data';
import type { Flight } from '@/lib/starship/flight';
import { landHeight, offsetFrom, padAt, type PadState } from '@/lib/starship/pad';
import { inPolygon } from '@/lib/starship/polygon';
import { CloseSurroundings } from '../sites/close-surroundings';
import { siteFrame } from '../sites/site-frame';
import { SiteGround, type FlownOver } from '../sites/site-ground';
import { SiteSky } from '../sites/site-sky';
import { sunDirection } from '../sites/sun-lamp';
import { buildStage } from '../sites/stage';
import { calmSea } from '@/lib/starship/sea';
import { disposeGeometry } from '../sites/models/build-model';
import { loadLaunchPad, type LaunchPad } from './launch-pad';
import type { SiteLight } from './site-light';
import { padInSite, stageFrame } from './stage-frame';

const PLACE = 'starbase-pad-1';
const CLOSEUP = 'starbase-pad-2';
/** The concrete of the pad above the lowest land that the scan of 2022 shows around it, metres. */
const PAD_LEVEL = 2.4;
const DAY_PART = 40_000; // seconds after liftoff: between the two catches

/** The two moments whose light is shown: the Sun hardly moves during a launch or a landing. */
const LIGHT_AT = { launch: 0, catch: 81_110 };

export interface SiteParts { place: LoadedPlace; pad: LaunchPad }

/** @param onPart called after each of the two */
export async function loadSiteParts(onPart: () => void = () => {}): Promise<SiteParts> {
  const [place, pad] = await Promise.all([loadPlace(PLACE).finally(onPart), loadLaunchPad().finally(onPart)]);
  calmSea(place.terrain); // for the Space Sites too, which share it
  return { place, pad };
}

/** The land under and around the pad as it is now that the pad has been built. */
function landAroundPad({ place, pad }: SiteParts) {
  const scanned = place.terrain.closeups.find(({ siteId }) => siteId === CLOSEUP);
  if (!scanned) return null;
  const { edges } = pad;
  const [east0, north0] = [padInSite.x, -padInSite.z];
  const things = scanned.notes.things.filter(thing => {
    const [east, north] = 'round' in thing ? thing.round : 'lying' in thing ? thing.lying[0] : thing.outline[0];
    return !inPolygon(edges.outline, scanned.notes.at[0] + east - east0, -(scanned.notes.at[1] + north - north0));
  });
  return scanned.reshaped((east, north, height) => PAD_LEVEL + landHeight(edges, east - east0, -(north - north0), height - PAD_LEVEL), things);
}

const paper = ([r, g, b]: readonly [number, number, number]) => new THREE.Vector3(r, g, b).divideScalar(Math.PI);

/** scripts/starship/land.py */
const LAND: FlownOver = {
  around: '../starship/land.webp', water: '../starship/land-water.webp', size: 6000, near: '../starship/land-near.webp',
  beyond: { photo: '../starship/land-beyond.webp', water: '../starship/land-beyond-water.webp', size: 40_000 },
};
const LAND_CLOSE = '../../starship/land-close.webp';
/** Share of the light that this land and sea send back, measured in the photo, with a little of the lit air above them. */
const COAST = [0.115, 0.125, 0.115] as const;

interface SiteProps { parts: SiteParts; flight: Flight; onReady: () => void; onLight: (light: SiteLight) => void }

export function Site({ parts, flight, onReady, onLight }: SiteProps) {
  const { place, pad } = parts;
  const { details, terrain } = place;
  const { pad: at, times } = flight.data;
  const land = useMemo(() => {
    const { east, north } = offsetFrom(details, at);
    padInSite.set(east, PAD_LEVEL, -north);
    return landAroundPad(parts);
  }, [parts, details, at]);
  const firstTower = useMemo(() => buildStage(place).filter(({ site, built }) => site.id === PLACE && built), [place]);
  useEffect(() => () => firstTower.forEach(({ object }) => object && disposeGeometry(object)), [firstTower]);

  const [isCatch, setIsCatch] = useState(false);
  const light = useMemo(() => {
    const date = flight.dateAt(LIGHT_AT[isCatch ? 'catch' : 'launch']);
    const sun = sunAt(date, at.lat, at.lon);
    const shine = lightAt(sun.altitude, terrain.notes.base, COAST);
    const onPaper: SiteLight = { sun: sunDirection(sun), sunlight: paper(shine.sun), skylight: paper(shine.sky.irradiance) };
    return { date, sun, onPaper };
  }, [flight, at, terrain, isCatch]);
  useEffect(() => onLight(light.onPaper), [light, onLight]);

  const state = useRef<PadState>({ grip: 0, lowered: 0, hose: 0 });
  useFrame(() => {
    const { shot } = stageFrame;
    if (!shot?.isOnSite) return;
    const isLater = shot.mission > DAY_PART;
    if (isLater !== isCatch) setIsCatch(isLater);
    pad.move(padAt(shot.mission, times, state.current));
    siteFrame.areShadowsStale = true;
  }, -60);
  const groundReady = useCallback(() => onReady(), [onReady]);

  return (
    <>
      <SiteSky date={light.date} sun={light.sun} lat={at.lat} lon={at.lon} elevationM={terrain.notes.base} ground={COAST} />
      <SiteGround placeId={details.id} terrain={terrain} close={land} onReady={groundReady} flownOver={LAND} />
      {land && <CloseSurroundings ground={land} photoFile={LAND_CLOSE} />}
      {firstTower.map(({ key, object }) => object && <primitive key={key} object={object} dispose={null} />)}
      <primitive object={pad.root} position={padInSite} dispose={null} />
    </>
  );
}
