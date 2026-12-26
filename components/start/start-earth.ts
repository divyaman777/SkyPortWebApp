/**
 * start-earth.ts
 *
 * Draws the Earth as it is lit now, with nothing but the browser's own WebGL,
 * so that it can be there long before Three.js. It uses the shaders of the real
 * globe (components/scene/earth-glsl.ts) and the same camera.
 */

import colorspace from 'three/src/renderers/shaders/ShaderChunk/colorspace_pars_fragment.glsl.js';
import toneMapping from 'three/src/renderers/shaders/ShaderChunk/tonemapping_pars_fragment.glsl.js';
import {
  ATMOSPHERE_FRAGMENT, DETAIL_OCTAVES, GLOBE_VIEW_THICKNESS, LIMB_EXTRA_STEPS, OVERVIEW_EXPOSURE, SCATTER_STEPS,
  SHELL_HEIGHT, SURFACE_FRAGMENT, WORLD_VERTEX,
} from '@/components/scene/earth-glsl';
import type { Vec3 } from '@/lib/frames';
import { EARTH_RADIUS } from '@/lib/space-scale';
import { START_MAPS } from '@/lib/start/maps';
import { skyNow } from '@/lib/start/sky-now';
import type { Quality } from '@/lib/view-store';

export interface EarthView {
  /** Camera position: its yaw and pitch in radians, its distance in scene units. */
  yaw: number;
  pitch: number;
  distance: number;
  /** All in device pixels: the picture, its focal length, and where the Earth's centre is from the middle. */
  width: number;
  height: number;
  focal: number;
  offsetX: number;
  offsetY: number;
}

export interface StartEarth {
  draw(view: EarthView, date: Date): void;
  dispose(): void;
}

// ─── Shaders ─────────────────────────────────────────────────

/** What Three.js would put around a shader. */
const VERTEX_PRELUDE = /* glsl */ `#version 300 es
  precision highp float;
  #define attribute in
  #define varying out
  uniform mat4 modelMatrix;
  uniform mat4 viewMatrix;
  uniform mat4 projectionMatrix;
  attribute vec3 position;
  attribute vec2 uv;
`;

const fragmentPrelude = (defines: Record<string, number>): string => /* glsl */ `#version 300 es
  precision highp float;
  #define varying in
  #define texture2D texture
  #define gl_FragColor fragColor
  ${Object.entries(defines).map(([name, value]) => `#define ${name} ${value}`).join('\n')}
  out vec4 fragColor;
  uniform vec3 cameraPosition;
  ${toneMapping}
  ${colorspace}
`;

const finished = (fragment: string): string => fragment
  .replace('#include <tonemapping_fragment>', 'fragColor.rgb = ACESFilmicToneMapping(fragColor.rgb);')
  .replace('#include <colorspace_fragment>', 'fragColor = sRGBTransferOETF(fragColor);');

function compile(gl: WebGL2RenderingContext, fragment: string, defines: Record<string, number>): WebGLProgram {
  const program = gl.createProgram();
  const sources: [number, string][] = [
    [gl.VERTEX_SHADER, VERTEX_PRELUDE + WORLD_VERTEX],
    [gl.FRAGMENT_SHADER, fragmentPrelude(defines) + finished(fragment)],
  ];
  for (const [type, source] of sources) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, POSITION, 'position');
  gl.bindAttribLocation(program, UV, 'uv');
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const reasons = gl.getAttachedShaders(program)?.map(shader => gl.getShaderInfoLog(shader));
    throw new Error(`Start picture shader: ${reasons?.join(' ')} ${gl.getProgramInfoLog(program)}`);
  }
  return program;
}

// ─── The sphere ──────────────────────────────────────────────

const POSITION = 0;
const UV = 1;
const COLUMNS = 128;
const ROWS = 64;

/** A unit sphere laid out like Three.js's own, so that the maps fit it the same way. Returns its index count. */
function uploadSphere(gl: WebGL2RenderingContext): number {
  const vertices: number[] = [];
  const indices: number[] = [];
  for (let row = 0; row <= ROWS; row++) {
    for (let column = 0; column <= COLUMNS; column++) {
      const [u, v] = [column / COLUMNS, row / ROWS];
      const [phi, theta] = [u * 2 * Math.PI, v * Math.PI];
      vertices.push(-Math.cos(phi) * Math.sin(theta), Math.cos(theta), Math.sin(phi) * Math.sin(theta), u, 1 - v);
    }
  }
  for (let row = 0; row < ROWS; row++) {
    for (let column = 0; column < COLUMNS; column++) {
      const left = row * (COLUMNS + 1) + column;
      const below = left + COLUMNS + 1;
      indices.push(left + 1, left, below + 1, left, below, below + 1);
    }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
  const stride = 5 * Float32Array.BYTES_PER_ELEMENT;
  gl.enableVertexAttribArray(POSITION);
  gl.vertexAttribPointer(POSITION, 3, gl.FLOAT, false, stride, 0);
  gl.enableVertexAttribArray(UV);
  gl.vertexAttribPointer(UV, 2, gl.FLOAT, false, stride, 3 * Float32Array.BYTES_PER_ELEMENT);
  return indices.length;
}

// ─── Maps ────────────────────────────────────────────────────

async function loadImage(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.crossOrigin = 'anonymous'; // as Three.js asks for it, or the browser would fetch it again
  image.src = url;
  await image.decode();
  return image;
}

function uploadMap(gl: WebGL2RenderingContext, unit: number, format: number, image: HTMLImageElement): void {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, format, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
}

// ─── Camera ──────────────────────────────────────────────────

const [NEAR, FAR] = [0.1, 100];

function projectionMatrix({ width, height, focal, offsetX, offsetY }: EarthView): number[] {
  return [
    (2 * focal) / width, 0, 0, 0,
    0, (2 * focal) / height, 0, 0,
    (-2 * offsetX) / width, (2 * offsetY) / height, (NEAR + FAR) / (NEAR - FAR), -1,
    0, 0, (2 * NEAR * FAR) / (NEAR - FAR), 0,
  ];
}

/** Looking at the Earth's centre from `distance`, with north up. */
function cameraAt({ yaw, pitch, distance }: EarthView): { position: Vec3; viewMatrix: number[] } {
  const back: Vec3 = [-Math.cos(pitch) * Math.cos(yaw), -Math.sin(pitch), -Math.cos(pitch) * Math.sin(yaw)];
  const right: Vec3 = [-Math.sin(yaw), 0, Math.cos(yaw)];
  const up: Vec3 = [
    back[1] * right[2] - back[2] * right[1],
    back[2] * right[0] - back[0] * right[2],
    back[0] * right[1] - back[1] * right[0],
  ];
  return {
    position: [back[0] * distance, back[1] * distance, back[2] * distance],
    viewMatrix: [
      right[0], up[0], back[0], 0,
      right[1], up[1], back[1], 0,
      right[2], up[2], back[2], 0,
      0, 0, -distance, 1,
    ],
  };
}

/** A sphere of this radius, turned about the pole. */
const modelMatrix = (radius: number, turn: number): number[] => {
  const [c, s] = [radius * Math.cos(turn), radius * Math.sin(turn)];
  return [c, 0, -s, 0, 0, radius, 0, 0, s, 0, c, 0, 0, 0, 0, 1];
};

/** Towards the Moon, as long as it is bright: a half Moon gives about a tenth of a full one's light. */
function moonlight(moon: Vec3, sun: Vec3): Vec3 {
  const fullness = (1 - (moon[0] * sun[0] + moon[1] * sun[1] + moon[2] * sun[2])) / 2;
  return moon.map(component => component * fullness ** 3) as Vec3;
}

/** The same direction as seen from the turning Earth. */
const onGround = ([x, y, z]: Vec3, turn: number): Vec3 =>
  [x * Math.cos(turn) - z * Math.sin(turn), y, x * Math.sin(turn) + z * Math.cos(turn)];

// ─── Drawing ─────────────────────────────────────────────────

const [DAY, MASKS, NO_LIVE_CLOUDS] = [0, 1, 2];

type Uniform = number | readonly number[] | { textureUnit: number };

function setUniforms(gl: WebGL2RenderingContext, program: WebGLProgram, uniforms: Record<string, Uniform>): void {
  gl.useProgram(program);
  for (const [name, value] of Object.entries(uniforms)) {
    const location = gl.getUniformLocation(program, name);
    if (typeof value === 'number') gl.uniform1f(location, value);
    else if ('textureUnit' in value) gl.uniform1i(location, value.textureUnit);
    else if (value.length === 3) gl.uniform3fv(location, value);
    else gl.uniformMatrix4fv(location, false, value);
  }
}

/** Null where WebGL 2 is missing; rejects if the maps do not load. */
export async function createStartEarth(canvas: HTMLCanvasElement, quality: Quality, isTrueScale: boolean): Promise<StartEarth | null> {
  const images = Promise.all([loadImage(START_MAPS.day), loadImage(START_MAPS.masks)]);
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: true });
  if (!gl) {
    images.catch(() => {}); // the globe will need them, and will say so
    return null;
  }

  const steps = SCATTER_STEPS[quality];
  const surface = compile(gl, SURFACE_FRAGMENT, { SCATTER_STEPS: steps, DETAIL_OCTAVES: DETAIL_OCTAVES[quality] });
  const air = compile(gl, ATMOSPHERE_FRAGMENT, { SCATTER_STEPS: steps + LIMB_EXTRA_STEPS });
  const indexCount = uploadSphere(gl);
  const thickness = isTrueScale ? 1 : GLOBE_VIEW_THICKNESS;

  const [day, masks] = await images;
  uploadMap(gl, DAY, gl.SRGB8_ALPHA8, day);
  uploadMap(gl, MASKS, gl.RGBA8, masks);

  const drawSphere = () => gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);

  return {
    draw(view, date) {
      const { sun, moon, earthTurn } = skyNow(date);
      const { position, viewMatrix } = cameraAt(view);
      const shared = {
        viewMatrix,
        projectionMatrix: projectionMatrix(view),
        cameraPosition: position,
        uSunDirection: sun,
        uThickness: thickness,
        uNightVision: 1,
        toneMappingExposure: OVERVIEW_EXPOSURE,
      };
      if (canvas.width !== view.width || canvas.height !== view.height) {
        canvas.width = view.width;
        canvas.height = view.height;
      }
      gl.viewport(0, 0, view.width, view.height);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);

      setUniforms(gl, surface, {
        ...shared,
        modelMatrix: modelMatrix(EARTH_RADIUS, earthTurn),
        uDay: { textureUnit: DAY },
        uMasks: { textureUnit: MASKS },
        uLiveClouds: { textureUnit: NO_LIVE_CLOUDS },
        uLiveCloudBlend: 0,
        uReady: 1,
        uMoonlight: moonlight(moon, sun),
        uSunOnGround: onGround(sun, earthTurn),
      });
      gl.disable(gl.BLEND);
      gl.cullFace(gl.BACK);
      drawSphere();

      setUniforms(gl, air, { ...shared, modelMatrix: modelMatrix(EARTH_RADIUS + SHELL_HEIGHT * thickness, 0) });
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.cullFace(gl.FRONT);
      drawSphere();
    },
    // Phones allow few WebGL pictures at once, and the worlds behind this one need them
    dispose: () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
  };
}
