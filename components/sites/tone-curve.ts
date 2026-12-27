/**
 * tone-curve.ts
 *
 * How bright light becomes a colour on the screen. Bright light eases off
 * towards white, as on film, so sunlit white walls keep their shape. (Three's
 * own "neutral" curve takes light away from dark colours, which turns woods
 * black.)
 *
 * A screen is hundreds of times dimmer than daylight, and in dimmer light the
 * same colours look paler (the Hunt effect) and contrasts weaker (Stevens).
 * Cameras and film make up for both, and so does this.
 */

import * as THREE from 'three';

const CURVE = /* glsl */ `
vec3 CustomToneMapping( vec3 color ) {
  const float EASES_FROM = 0.4;
  const float WHITENS = 0.1;
  const float COLOURFULNESS = 1.25;
  const float CONTRAST = 0.12;
  const float MIDDLE_GREY = 0.18;
  color *= toneMappingExposure;
  float light = max( dot( color, vec3( 0.2126, 0.7152, 0.0722 ) ), 1e-5 );
  color = max( mix( vec3( light ), color, COLOURFULNESS ), 0.0 ) * pow( light / MIDDLE_GREY, CONTRAST );
  float peak = max( color.r, max( color.g, color.b ) );
  if ( peak < EASES_FROM ) return color;
  float room = 1.0 - EASES_FROM;
  float eased = 1.0 - room * room / ( peak + room - EASES_FROM );
  color *= eased / peak;
  return mix( vec3( eased ), color, 1.0 / ( WHITENS * ( peak - eased ) + 1.0 ) );
}`;

const UNUSED = 'vec3 CustomToneMapping( vec3 color ) { return color; }';
if (!THREE.ShaderChunk.tonemapping_pars_fragment.includes(UNUSED) && !THREE.ShaderChunk.tonemapping_pars_fragment.includes('EASES_FROM')) {
  throw new Error('Three.js has changed its placeholder for a tone curve of our own');
}
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(UNUSED, CURVE);

export const SITE_TONE_MAPPING = THREE.CustomToneMapping;
