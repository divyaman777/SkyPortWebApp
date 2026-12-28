import type * as THREE from 'three';

/** The light at the launch site. */
export interface SiteLight {
  /** Unit vector to the Sun. */
  sun: THREE.Vector3;
  /** What white paper gives off when it faces the Sun, or the sky. */
  sunlight: THREE.Vector3;
  skylight: THREE.Vector3;
}
