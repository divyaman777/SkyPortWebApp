'use client';

/** The Earth from the first metres to the way home: photographed squares near it, the globe from farther away, and the air. */

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { loadEarthMaps } from '@/lib/earth-textures';
import { smoothSteps } from '@/lib/ride/curves';
import type { GroundView } from '@/lib/ride/ground-tiles';
import type { Shot } from '@/lib/ride/director';
import { getGMST } from '@/lib/satellite-engine';
import { useView } from '@/lib/view-store';
import { frameState } from '../scene/frame-state';
import { Atmosphere, EarthSurface } from '../scene/realistic-earth';
import { createGroundUniforms } from './ground-material';
import { GroundPainter } from './ground-painter';
import { CLOUDS_COME, rideFrame } from './ride-frame';

/** Between these heights, km, the globe takes over from the squares. */
const [GLOBE_FROM, GLOBE_ONLY] = [1100, 3200];
const GAP_FILLER_SIZE = 0.9994;
const AXIS = new THREE.Vector3(0, 1, 0);
const backTurn = new THREE.Quaternion();

/** How many screen pixels one pixel of the photos may fill. While the station is the subject, the land behind it may be softer. */
const softness = (shot: Shot): number => (shot.station && !shot.cupola ? 2.6 : 1.7) * (shot.landSoftness ?? 1);
const SHARPEST_PICTURE = 1100; // pixels high: beyond it, only the number of downloads grows

export function groundView(shot: Shot, aspect: number, pixelHeight: number): GroundView {
  backTurn.setFromAxisAngle(AXIS, -getGMST(shot.date));
  const half = Math.tan(THREE.MathUtils.degToRad(shot.fov / 2));
  return {
    eye: shot.eye.clone().applyQuaternion(backTurn),
    ahead: new THREE.Vector3(0, 0, -1).applyQuaternion(shot.turn).applyQuaternion(backTurn),
    halfAngle: Math.atan(half * Math.hypot(1, aspect)),
    sharpness: ((2 * half) / Math.min(pixelHeight, SHARPEST_PICTURE)) * softness(shot),
  };
}

export const showsGround = (altitudeKm: number): boolean => altitudeKm < GLOBE_ONLY;
export const showsClouds = (altitudeKm: number): boolean => altitudeKm > CLOUDS_COME.from;

/**
 * Made once per ride, so that it can load ahead of the picture.
 * @param pixelHeight the one that squares are prepared for: any other would ask for squares that are not there
 * @param shape width of what is seen by its height, if that is not the shape of the window
 */
export function useGroundPainter(pixelHeight: number, shape?: number): GroundPainter {
  const gl = useThree(state => state.gl);
  const { quality } = useView();
  const [painter, uniforms] = useMemo(() => {
    const shared = createGroundUniforms(frameState.sunDirection, frameState.moonlight);
    return [new GroundPainter(gl, shared, quality), shared] as const;
  }, [gl, quality]);
  useEffect(() => {
    let isCurrent = true;
    loadEarthMaps('low', maps => {
      if (isCurrent) uniforms.uMasks.value = maps.masks;
      maps.day.dispose();
    }).catch(err => console.warn('[SKYPORT] No map of the seas:', err));
    return () => { isCurrent = false; };
  }, [uniforms]);
  useEffect(() => () => painter.dispose(), [painter]);
  useFrame(({ size }) => {
    const { shot, altitudeKm, seesNight, evenSea, cloudsCome } = rideFrame;
    if (!shot) return;
    uniforms.uCloudShare.value = smoothSteps(altitudeKm, cloudsCome.from, cloudsCome.to);
    uniforms.uOpacity.value = 1 - smoothSteps(altitudeKm, GLOBE_FROM, GLOBE_ONLY);
    uniforms.uNight.value = Number(seesNight);
    uniforms.uEvenSea.value = evenSea;
    painter.group.visible = showsGround(altitudeKm);
    if (painter.group.visible) painter.show(groundView(shot, shape ?? size.width / size.height, pixelHeight));
  }, -40);
  return painter;
}

/** @param airglow how bright the green line over the night's horizon is, against the way the whole globe is shown */
export function NearEarth({ painter, airglow }: { painter: GroundPainter; airglow?: number }) {
  const [turning, globe] = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  useFrame(() => {
    const { shot, altitudeKm } = rideFrame;
    if (!shot || !turning.current || !globe.current) return;
    turning.current.rotation.y = getGMST(shot.date);
    globe.current.visible = altitudeKm > GLOBE_FROM || painter.hasGap;
    // Where it only fills a gap, it keeps below the squares around it
    globe.current.scale.setScalar(altitudeKm > GLOBE_FROM ? 1 : GAP_FILLER_SIZE);
  });
  return (
    <>
      <group ref={turning}>
        <group ref={globe} renderOrder={-1}><EarthSurface /></group>
        <primitive object={painter.group} dispose={null} />
      </group>
      <Atmosphere airglow={airglow} />
    </>
  );
}
