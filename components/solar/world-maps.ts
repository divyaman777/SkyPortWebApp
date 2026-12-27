/** Pictures of the worlds' surfaces. Each is downloaded once. */

import * as THREE from 'three';

const textures = new Map<string, Promise<THREE.Texture>>();
export function loadMap(name: string, anisotropy: number): Promise<THREE.Texture> {
  const url = name.startsWith('/') ? name : `/textures/solar/${name}.webp`;
  let texture = textures.get(url);
  if (!texture) {
    texture = new THREE.TextureLoader().loadAsync(url).then(map => {
      map.colorSpace = name.includes('masks') ? THREE.NoColorSpace : THREE.SRGBColorSpace;
      map.wrapS = THREE.RepeatWrapping;
      map.anisotropy = anisotropy;
      return map;
    });
    texture.catch(() => textures.delete(url));
    textures.set(url, texture);
  }
  return texture;
}
