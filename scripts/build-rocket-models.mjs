#!/usr/bin/env node
/**
 * Turns NASA's engineering model of the Space Launch System (Block 1, outer
 * mould line of 2014, public domain) into public/models/sls-block-1.glb.
 *
 *   https://science.nasa.gov/3d-resources/space-launch-system-block-1/
 *
 * That file holds every bracket, pipe and engine part in metres, but not the
 * plain walls of the tanks and boosters, and 3.3 million triangles. This keeps
 * what can be seen from outside, thins it out to what a camera ten metres away
 * can tell apart, and names each mesh after the surface it is made of
 * (components/sites/models/rocket/surfaces.ts). The walls are drawn there too.
 *
 * Usage: node scripts/build-rocket-models.mjs   (needs `uv` for the first run,
 * to read the Blender file; its result is kept in node_modules/.cache)
 */

import { execFileSync } from 'child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { quantize, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE_DIR = resolve(ROOT, 'node_modules/.cache/nasa-models');
const OUT = resolve(ROOT, 'public/models/sls-block-1.glb');
const SOURCE = 'https://assets.science.nasa.gov/content/dam/science/cds/3d/resources/model/space-launch-system-block-1/Block%201%20(GNC%20markings).zip';
const BLENDER = 'bpy==5.2.6';

/** Largest distance a surface may move, metres, and the size below which a part is left out. */
const TOLERANCE = 0.014;
const SMALLEST_PART = 0.16;
/** Bolts and pipe ends on the engines, drawn with a thousand times the triangles they are worth. */
const TOO_SMALL_FOR_ITS_DETAIL = { material: /994960/, extent: 0.6 };
/** The engines' cooling tubes and the brackets of the pipes bear a coarser cut. */
const COARSE = { material: /994960|FeedLineBrace|Feed_Brace|^null$/, tolerance: 0.03 };
const RINGS_OF_THE_BELLS = /^Torus/;
/** The ring under Orion: sls.ts draws it as a plain wall, and two walls in one place would flicker. */
const DRAWN_ELSEWHERE = /^MSA$/;
/** Anything further from the middle was left lying beside the rocket. */
const REACH = 9.5;
/** Faces that meet at less than this are one smooth surface. */
const CREASE = Math.cos((38 * Math.PI) / 180);

/** Surface and colour by the names NASA gave its materials. `null`: linings nobody sees. */
const SURFACES = [
  [/994976|9947|9948|MLT_Green2|995039/, null],
  // The bells of the engines: engines.ts draws them, with NASA's nine rings
  [/Sliver|RingMap|Material #7$/, null],
  [/994960|9956|995053/, 'metal', '#3a3a3c'],
  [/Material #14$/, 'blanket', '#dcdad4'],
  [/FeedLineBrace|Feed_Brace|FeedLine_Cap|994[1-6]|99511|Burh/, 'metal', '#b4b6b7'],
  [/MainFeedLine|Foam/, 'foam', '#cf8f45'],
  [/Material #11$/, 'foam', '#cf7a2c'],
  [/9954$|99514/, 'metal', '#3d3428'],
  [/99510|995052|994966/, 'paint', '#c79a45'],
  [/9957|99518|9959|995051|9958/, 'metal', '#8f9193'],
  [/NozzleBK|^black$|994969/, 'paint', '#1d1e20'],
  [/RedShade/, 'paint', '#a31f1f'],
  [/12 - Default|TSM|SLS_Gray/, 'paint', '#c9cac8'],
  [/WHITE|Jettison|99517|_WH|WH_Box|ESM|99512|99516|995050/, 'paint', '#eceeed'],
];
const DEFAULT_SURFACE = ['paint', '#e2e2de'];

const surfaceOf = material => {
  const found = SURFACES.find(([pattern]) => pattern.test(material ?? ''));
  return found ? found.slice(1) : DEFAULT_SURFACE;
};

function readNasaParts() {
  const target = resolve(CACHE_DIR, 'sls-block-1');
  if (!existsSync(`${target}.json`)) {
    mkdirSync(CACHE_DIR, { recursive: true });
    const zip = resolve(CACHE_DIR, 'sls-block-1.zip');
    if (!existsSync(zip)) execFileSync('curl', ['-fsS', '-o', zip, SOURCE], { stdio: 'inherit' });
    execFileSync('uv', [
      'run', '--no-project', '--python', '3.13', '--with', BLENDER, '--extra-index-url', 'https://download.blender.org/pypi/',
      'python', resolve(ROOT, 'scripts/models/blender-parts.py'), zip, target,
    ], { stdio: 'inherit' });
  }
  const parts = JSON.parse(readFileSync(`${target}.json`, 'utf8'));
  const bytes = readFileSync(`${target}.bin`);
  return parts.map(part => {
    const start = bytes.byteOffset + part.offset;
    const vertices = new Float32Array(bytes.buffer.slice(start, start + part.vertices * 24));
    const indices = new Uint32Array(bytes.buffer.slice(start + part.vertices * 24, start + part.vertices * 24 + part.indices * 4));
    return { ...part, data: vertices, indices };
  });
}

/** Fewer triangles for one part. NASA's z up, x along the boosters → y up, z south. */
function thinned({ data, indices, vertices, material }) {
  const places = new Map();
  const positions = [];
  const welded = new Uint32Array(vertices);
  for (let k = 0; k < vertices; k++) {
    const [x, y, z] = data.subarray(k * 6, k * 6 + 3);
    const key = `${x.toFixed(3)} ${y.toFixed(3)} ${z.toFixed(3)}`;
    if (!places.has(key)) {
      places.set(key, positions.length / 3);
      positions.push(x, z, -y);
    }
    welded[k] = places.get(key);
  }
  const corners = Uint32Array.from(indices, index => welded[index]);
  const [simple] = MeshoptSimplifier.simplify(corners, Float32Array.from(positions), 3, 0, COARSE.material.test(`${material}`) ? COARSE.tolerance : TOLERANCE, ['ErrorAbsolute', 'Prune']);
  return withCreases(positions, simple);
}

/** Normals that are smooth over gentle bends and break at edges. */
function withCreases(p, indices) {
  const faces = [];
  const around = new Map();
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [indices[i] * 3, indices[i + 1] * 3, indices[i + 2] * 3];
    const [u, v] = [b, c].map(to => [0, 1, 2].map(k => p[to + k] - p[a + k]));
    const face = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const area = Math.hypot(...face) || 1e-12;
    faces.push({ unit: face.map(value => value / area), face });
    for (const corner of [0, 1, 2]) {
      const list = around.get(indices[i + corner]);
      if (list) list.push(faces.length - 1);
      else around.set(indices[i + corner], [faces.length - 1]);
    }
  }
  const [positions, normals, out, known] = [[], [], [], new Map()];
  indices.forEach((index, i) => {
    const { unit } = faces[Math.floor(i / 3)];
    const sum = [0, 0, 0];
    for (const other of around.get(index)) {
      const { unit: turned, face } = faces[other];
      if (unit[0] * turned[0] + unit[1] * turned[1] + unit[2] * turned[2] > CREASE) face.forEach((value, k) => { sum[k] += value; });
    }
    const length = Math.hypot(...sum) || 1;
    const normal = sum.map(value => value / length);
    const key = `${index} ${normal.map(value => value.toFixed(1))}`;
    if (!known.has(key)) {
      known.set(key, positions.length / 3);
      positions.push(p[index * 3], p[index * 3 + 1], p[index * 3 + 2]);
      normals.push(...normal);
    }
    out.push(known.get(key));
  });
  return { positions, normals, indices: out };
}

const isDrawnElsewhere = ({ object, hi }) => DRAWN_ELSEWHERE.test(object) || (RINGS_OF_THE_BELLS.test(object) && hi[2] < 4);

const extent = ({ lo, hi }) => Math.max(...hi.map((high, k) => high - lo[k]));

function gather(parts) {
  const groups = new Map();
  for (const part of parts) {
    const [surface, hex] = surfaceOf(part.material);
    const isTooSmall = extent(part) < (TOO_SMALL_FOR_ITS_DETAIL.material.test(part.material ?? '') ? TOO_SMALL_FOR_ITS_DETAIL.extent : SMALLEST_PART);
    const isStray = [0, 1].some(k => part.lo[k] < -REACH || part.hi[k] > REACH);
    if (!surface || isTooSmall || isStray || isDrawnElsewhere(part)) continue;
    const { positions, normals, indices } = thinned(part);
    const colour = [1, 3, 5].map(at => Math.round(toLinear(parseInt(hex.slice(at, at + 2), 16) / 255) * 255));
    if (!groups.has(surface)) groups.set(surface, { positions: [], normals: [], colours: [], indices: [] });
    const group = groups.get(surface);
    const first = group.positions.length / 3;
    group.positions.push(...positions);
    group.normals.push(...normals);
    for (let k = 0; k < positions.length / 3; k++) group.colours.push(...colour, 255);
    for (const index of indices) group.indices.push(first + index);
  }
  return groups;
}

const toLinear = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

async function write(groups) {
  const document = new Document();
  const buffer = document.createBuffer();
  const scene = document.createScene();
  for (const [surface, { positions, normals, colours, indices }] of groups) {
    const accessor = (type, array) => document.createAccessor().setType(type).setArray(array).setBuffer(buffer);
    const primitive = document.createPrimitive()
      .setAttribute('POSITION', accessor('VEC3', Float32Array.from(positions)))
      .setAttribute('NORMAL', accessor('VEC3', Float32Array.from(normals)))
      .setAttribute('COLOR_0', accessor('VEC4', Uint8Array.from(colours)).setNormalized(true))
      .setIndices(accessor('SCALAR', Uint32Array.from(indices)));
    scene.addChild(document.createNode(surface).setMesh(document.createMesh(surface).addPrimitive(primitive)));
    console.log(`  ${surface}: ${(indices.length / 3).toLocaleString()} triangles`);
  }
  document.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  await document.transform(reorder({ encoder: MeshoptEncoder, target: 'size' }), quantize({ quantizePosition: 14, quantizeNormal: 8 }));
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
  const bytes = await io.writeBinary(document);
  writeFileSync(OUT, bytes);
  console.log(`  ${OUT}: ${(bytes.length / 1e6).toFixed(2)} MB`);
}

await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
await write(gather(readNasaParts()));
