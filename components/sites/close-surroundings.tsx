'use client';

/** Everything around the hardware that a scan and a photo tell of: ground, buildings, tanks and trees. */

import { useCallback, useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import type { CloseGround as Ground } from '@/lib/sites/closeup';
import { CloseGround } from './close-ground';
import { buildSurroundings } from './models/surroundings';
import { buildTracks } from './models/tracks';
import { buildTrees } from './models/trees';
import { siteFrame } from './site-frame';

export function CloseSurroundings({ ground, photoFile }: { ground: Ground; photoFile?: string }) {
  const [photo, setPhoto] = useState<THREE.Texture | null>(null);
  const onPhoto = useCallback((texture: THREE.Texture | null) => setPhoto(texture), []);
  const built = useMemo(() => [buildSurroundings(ground.notes, photo), buildTracks(ground), buildTrees(ground, photo)], [ground, photo]);
  useEffect(() => {
    siteFrame.areShadowsStale = true;
    return () => {
      built.forEach(part => part.dispose());
      siteFrame.areShadowsStale = true;
    };
  }, [built]);
  return (
    <>
      <CloseGround ground={ground} photoFile={photoFile} onPhoto={onPhoto} />
      {built.map(({ object }) => <primitive key={object.uuid} object={object} />)}
    </>
  );
}
