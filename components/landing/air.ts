/**
 * The light and dusty air of Mars. Its colours are those that the calibrated
 * camera of Mars Pathfinder measured (Maki and others 1999, J. Geophys. Res. 104,
 * 8781): both sky and ground are yellowish brown, the sky redder away from the
 * Sun. The numbers were read from NASA's picture made from that work, PIA01546.
 *
 * On a clear day about half of a vertical ray's light is lost to dust (optical
 * depth 0.5 at the rovers' sites) that is spread over the lowest 11 km. Along
 * the ground a view therefore fades by a factor e every 22 km.
 */

import * as THREE from 'three';

export const HAZE_M = 11_000 / 0.5;

/** Linear light: red counts as 1. */
export const GROUND_HUE = new THREE.Color(1, 0.43, 0.087);
const SKY_HUE = new THREE.Color(1, 0.517, 0.09);
const HORIZON = SKY_HUE.clone().multiplyScalar(0.57);
const ZENITH = SKY_HUE.clone().multiplyScalar(0.33);

/** GLSL: the colour of the sky in a direction, without the Sun itself. */
export const SKY_COLOR = /* glsl */ `
  const vec3 HORIZON = vec3(${HORIZON.toArray().map(x => x.toFixed(4)).join(', ')});
  const vec3 ZENITH = vec3(${ZENITH.toArray().map(x => x.toFixed(4)).join(', ')});
  vec3 skyColor(vec3 towards, vec3 sun) {
    float height = max(towards.y, 0.0);
    // Light passes through more dust the lower it comes in
    vec3 color = mix(HORIZON, ZENITH, 1.0 - exp(-height * 2.6));
    float near = max(dot(towards, sun), 0.0);
    color += vec3(0.3, 0.255, 0.2) * pow(near, 14.0) * 0.55;
    color += vec3(0.62, 0.6, 0.56) * pow(near, 260.0) * 0.8;
    return color;
  }`;
