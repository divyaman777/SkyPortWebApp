'use client';

/** A nebula in space: its gas and dust as a cloud with depth, and its stars. */

import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { shapeOf } from '@/lib/solar/clouds';
import { useView } from '@/lib/view-store';
import { telescope } from '../telescope';
import { flight } from './flight';
import { GasPainter, type Pictures } from './gas-painter';
import type { GasShape } from './gas-volume';
import { PhotoStars, usePhotoStars } from './photo-stars';

const BEFORE_STARS = -8;

function usePictures(id: string): Pictures | null {
  const [pictures, setPictures] = useState<Pictures | null>(null);
  useEffect(() => {
    let isCancelled = false;
    const loader = new THREE.TextureLoader();
    const loading = Promise.all(['gas', 'depth'].map(name => loader.loadAsync(`/textures/deep-sky/${id}-${name}.webp`)));
    loading.then(([gas, shape]) => {
      if (isCancelled) return;
      gas.colorSpace = THREE.SRGBColorSpace;
      shape.colorSpace = THREE.NoColorSpace;
      shape.generateMipmaps = false;
      shape.minFilter = shape.magFilter = THREE.LinearFilter;
      setPictures({ gas, shape });
    }).catch(err => console.warn(`[SKYPORT] ${id} cannot be shown in 3D:`, err));
    return () => {
      isCancelled = true;
      loading.then(textures => textures.forEach(texture => texture.dispose())).catch(() => undefined);
    };
  }, [id]);
  return pictures;
}

/** Null until it has been made. */
function usePainter(pictures: Pictures | null, form: GasShape, eye: THREE.Vector3): GasPainter | null {
  const gl = useThree(state => state.gl);
  const { quality } = useView();
  const [painter, setPainter] = useState<GasPainter | null>(null);
  useEffect(() => {
    if (!pictures) return;
    const made = new GasPainter(gl, pictures, form, eye, quality);
    setPainter(made);
    return () => {
      setPainter(null);
      made.dispose();
    };
  }, [gl, pictures, form, quality, eye]);
  return painter;
}

function Gas({ painter }: { painter: GasPainter }) {
  const { size, viewport } = useThree();
  useFrame(({ gl, camera }) => {
    painter.paint(gl, camera, size.width * viewport.dpr, size.height * viewport.dpr, telescope.away);
  });
  return (
    <mesh material={painter.develop} renderOrder={BEFORE_STARS} frustumCulled={false} raycast={() => null}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}

const toOwnAxes = new THREE.Quaternion();

export function Cloud({ id }: { id: string }) {
  const eye = useMemo(() => new THREE.Vector3(), []); // the camera, in the nebula's own axes
  const painter = usePainter(usePictures(id), shapeOf(id)!, eye);
  const stars = usePhotoStars(id);
  const starGroup = useRef<THREE.Group>(null);

  useEffect(() => {
    flight.isReady = painter !== null && stars !== null;
    return () => { flight.isReady = false; };
  }, [painter, stars]);

  useFrame(() => {
    eye.copy(flight.centre).negate().applyQuaternion(toOwnAxes.copy(flight.axes).invert());
    if (!starGroup.current) return;
    starGroup.current.visible = flight.share > 0;
    starGroup.current.position.copy(flight.centre);
    starGroup.current.quaternion.copy(flight.axes);
  }, -50);

  return (
    <>
      {painter && <Gas painter={painter} />}
      <group ref={starGroup} visible={false}>{stars && painter && <PhotoStars geometry={stars} cloud={painter} eye={eye} />}</group>
    </>
  );
}
