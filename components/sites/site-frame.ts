/** Where the camera looks, shared by the parts of the scene and rewritten every frame. */

import * as THREE from 'three';

export const siteFrame = {
  target: new THREE.Vector3(),
  distance: 300,
  /** Compass direction the camera looks in, radians. */
  heading: 0,
  /** Set when something that throws a shadow has moved. */
  areShadowsStale: true,
};
