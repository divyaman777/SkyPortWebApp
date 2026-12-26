#!/usr/bin/env node
/**
 * Turns NASA's public-domain spacecraft models, and a few built here, into
 * small web models in public/models/:
 *   <name>.glb       for close-ups
 *   <name>-lite.glb  a few thousand triangles, for the satellites that are
 *                    always on the globe (`onGlobe` in their settings)
 *
 * Sources and orientation are in models/nasa-models.mjs and
 * models/deep-space-models.mjs, the ones without a
 * NASA model in models/handmade-models.mjs. Surfaces are named after what they
 * are ('foil', 'cells', ...): components/scene/spacecraft-surfaces.ts gives them
 * their look.
 *
 * Usage: node scripts/build-models.mjs [name ...]   (default: all of them)
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP } from '@gltf-transform/extensions';
import { quantize, reorder } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { HANDMADE_MODELS } from './models/handmade-models.mjs';
import { DEEP_SPACE_MODELS } from './models/deep-space-models.mjs';
import { NASA_MODELS } from './models/nasa-models.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = resolve(ROOT, 'public/models');
const CACHE_DIR = resolve(ROOT, 'node_modules/.cache/nasa-models');

const DETAIL_TRIANGLES = 90_000;
const LITE_TRIANGLES = 7_000;
const TEXTURED = 'textured';

/** Models that others made and published. */
const PUBLISHED_MODELS = { ...NASA_MODELS, ...DEEP_SPACE_MODELS };

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

// ─── Reading: any glTF → flat list of parts ──────────────────
/**
 * A part is one material's triangles, in the model's own frame:
 * { name, material, positions, normals, uvs, indices }
 */

async function readSource(name, url) {
  const file = resolve(CACHE_DIR, `${name}.glb`);
  if (!existsSync(file)) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url} returned ${response.status}`);
    mkdirSync(CACHE_DIR, { recursive: true });
    writeFileSync(file, Buffer.from(await response.arrayBuffer()));
  }
  return io.readBinary(withoutLinkedTextures(readFileSync(file)));
}

/** Some files name textures that were never published; such a surface keeps its plain colour. */
function withoutLinkedTextures(glb) {
  const [HEADER, CHUNK_HEADER] = [12, 8];
  const jsonLength = glb.readUInt32LE(HEADER);
  const json = JSON.parse(glb.toString('utf8', HEADER + CHUNK_HEADER, HEADER + CHUNK_HEADER + jsonLength));
  if (!json.images?.some(({ uri }) => uri && !uri.startsWith('data:'))) return new Uint8Array(glb);
  delete json.images;
  delete json.textures;
  json.materials?.forEach(material => delete material.pbrMetallicRoughness?.baseColorTexture);
  const text = JSON.stringify(json);
  const chunk = Buffer.from(text.padEnd(Math.ceil(Buffer.byteLength(text) / 4) * 4));
  const out = Buffer.concat([glb.subarray(0, HEADER + CHUNK_HEADER), chunk, glb.subarray(HEADER + CHUNK_HEADER + jsonLength)]);
  out.writeUInt32LE(out.length, 8);
  out.writeUInt32LE(chunk.length, HEADER);
  return new Uint8Array(out);
}

function transformed(array, m, isDirection) {
  const out = new Float32Array(array.length);
  for (let i = 0; i < array.length; i += 3) {
    const [x, y, z] = [array[i], array[i + 1], array[i + 2]];
    for (let k = 0; k < 3; k++) out[i + k] = m[k] * x + m[4 + k] * y + m[8 + k] * z + (isDirection ? 0 : m[12 + k]);
    if (isDirection) {
      const length = Math.hypot(out[i], out[i + 1], out[i + 2]) || 1;
      for (let k = 0; k < 3; k++) out[i + k] /= length;
    }
  }
  return out;
}

const determinant = m =>
  m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]);

/** Direction matrix that survives non-uniform scale: the cofactors of m. */
function normalMatrix(m) {
  const sign = Math.sign(determinant(m)) || 1;
  const c = (a, b, d, e) => sign * (m[a] * m[b] - m[d] * m[e]);
  return [
    c(5, 10, 6, 9), c(6, 8, 4, 10), c(4, 9, 5, 8), 0,
    c(2, 9, 1, 10), c(0, 10, 2, 8), c(1, 8, 0, 9), 0,
    c(1, 6, 2, 5), c(2, 4, 0, 6), c(0, 5, 1, 4), 0, 0, 0, 0, 1,
  ];
}

/**
 * Some of NASA's triangles face the other way than their normals say. Seen
 * from the front they would be shaded as if lit from behind.
 */
function windLikeNormals(indices, p, n) {
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [indices[i] * 3, indices[i + 1] * 3, indices[i + 2] * 3];
    const edge = to => [0, 1, 2].map(k => p[to + k] - p[a + k]);
    const face = cross(edge(b), edge(c));
    const agreement = [0, 1, 2].reduce((sum, k) => sum + face[k] * (n[a + k] + n[b + k] + n[c + k]), 0);
    if (agreement < 0) [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]];
  }
}

const flipWinding = indices => {
  for (let i = 0; i < indices.length; i += 3) [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]];
};

function readParts(document) {
  const parts = [];
  const visit = (node, path) => {
    const fullPath = `${path}/${node.getName()}`;
    const matrix = node.getWorldMatrix();
    for (const primitive of node.getMesh()?.listPrimitives() ?? []) {
      const position = primitive.getAttribute('POSITION');
      const normal = primitive.getAttribute('NORMAL');
      if (!position || !normal) continue;
      const read = accessor => {
        const out = new Float32Array(accessor.getCount() * accessor.getElementSize());
        const element = [];
        for (let i = 0; i < accessor.getCount(); i++) out.set(accessor.getElement(i, element), i * accessor.getElementSize());
        return out;
      };
      const uv = primitive.getAttribute('TEXCOORD_0');
      const indices = primitive.getIndices()
        ? Uint32Array.from(primitive.getIndices().getArray())
        : Uint32Array.from({ length: position.getCount() }, (_, i) => i);
      if (determinant(matrix) < 0) flipWinding(indices);
      const positions = transformed(read(position), matrix, false);
      const normals = transformed(read(normal), normalMatrix(matrix), true);
      windLikeNormals(indices, positions, normals);
      parts.push({ name: fullPath, material: primitive.getMaterial(), positions, normals, uvs: uv ? read(uv) : null, indices });
    }
    node.listChildren().forEach(child => visit(child, fullPath));
  };
  document.getRoot().listScenes().forEach(scene => scene.listChildren().forEach(node => visit(node, '')));
  return parts;
}

// ─── Orientation and size ────────────────────────────────────
const axisVector = name => [0, 1, 2].map(i => ('xyz'[i] === name[1] ? (name[0] === '-' ? -1 : 1) : 0));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

function bounds(parts) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const { positions, indices } of parts) {
    for (const index of indices) {
      for (let k = 0; k < 3; k++) {
        const value = positions[index * 3 + k];
        if (value < min[k]) min[k] = value;
        if (value > max[k]) max[k] = value;
      }
    }
  }
  return { min, max, size: max.map((v, k) => v - min[k]), centre: max.map((v, k) => (v + min[k]) / 2) };
}

/** Rotate into body axes, scale to metres and centre on the origin. */
function toBodyFrame(parts, { forward, up, mirrored, metres }) {
  const x = Array.isArray(forward) ? forward : axisVector(forward);
  const y = Array.isArray(up) ? up : axisVector(up);
  const z = cross(x, y).map(v => (mirrored ? -v : v));
  const box = bounds(parts);
  const scale = metres / Math.max(...box.size);
  const rotation = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, 0, 0, 0, 1];
  const matrix = rotation.map((v, i) => (i < 12 ? v * scale : v));
  const centre = transformed(Float32Array.from(box.centre), matrix, false);
  matrix[12] = -centre[0];
  matrix[13] = -centre[1];
  matrix[14] = -centre[2];
  return parts.map(part => {
    if (mirrored) flipWinding(part.indices);
    return {
      ...part,
      positions: transformed(part.positions, matrix, false),
      normals: transformed(part.normals, rotation, true),
    };
  });
}

// ─── Solar-array joints ──────────────────────────────────────
const matchesPick = (pick, part, centroid) =>
  (!pick.part || pick.part.test(part.name)) &&
  (!pick.material || pick.material.test(part.material?.getName() ?? '')) &&
  (!pick.box || centroid.every((v, k) => v >= pick.box[0][k] && v <= pick.box[1][k]));

/** Give each triangle to the last joint that claims it (children come after parents). */
function splitByHinge(parts, hinges) {
  const split = [];
  for (const part of parts) {
    const groups = new Map();
    const { indices, positions } = part;
    for (let i = 0; i < indices.length; i += 3) {
      const centroid = [0, 1, 2].map(k =>
        (positions[indices[i] * 3 + k] + positions[indices[i + 1] * 3 + k] + positions[indices[i + 2] * 3 + k]) / 3);
      let owner = -1;
      hinges.forEach((hinge, h) => { if (matchesPick(hinge.pick, part, centroid)) owner = h; });
      if (!groups.has(owner)) groups.set(owner, []);
      groups.get(owner).push(indices[i], indices[i + 1], indices[i + 2]);
    }
    for (const [hinge, list] of groups) split.push({ ...part, hinge, indices: Uint32Array.from(list) });
  }
  return split;
}

/** Area-weighted direction the sunny side of some parts faces. */
function facing(parts) {
  const sum = [0, 0, 0];
  for (const { positions: p, indices, normals } of parts) {
    for (let i = 0; i < indices.length; i += 3) {
      const [a, b, c] = [indices[i] * 3, indices[i + 1] * 3, indices[i + 2] * 3];
      const area = Math.hypot(...cross(
        [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]],
        [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]],
      ));
      for (let k = 0; k < 3; k++) sum[k] += normals[a + k] * area;
    }
  }
  return sum;
}

const rotationAbout = (axis, angle) => {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return axis === 'z'
    ? [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
    : [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1];
};

/** Tilt about +X (radians) of the long axis of an array that is not mounted square. */
function measureCant(parts) {
  const { centre } = bounds(parts);
  let [yy, zz, yz] = [0, 0, 0];
  for (const { positions, indices } of parts) {
    for (const index of indices) {
      const [y, z] = [positions[index * 3 + 1] - centre[1], positions[index * 3 + 2] - centre[2]];
      yy += y * y;
      zz += z * z;
      yz += y * z;
    }
  }
  return -0.5 * Math.atan2(2 * yz, zz - yy);
}

/** Rotate parts about a point that becomes the origin. */
function turned(parts, rotation, origin) {
  const matrix = [...rotation];
  for (let k = 0; k < 3; k++) matrix[12 + k] = -(rotation[k] * origin[0] + rotation[4 + k] * origin[1] + rotation[8 + k] * origin[2]);
  return parts.map(part => ({
    ...part,
    positions: transformed(part.positions, matrix, false),
    normals: transformed(part.normals, rotation, true),
  }));
}

/**
 * Express each array relative to its joint, resting with its lit face up (+Y):
 * that is what lib/attitude.ts turns towards the Sun.
 */
function restOnHinges(parts, hinges, lit) {
  const placed = parts.filter(part => part.hinge < 0);
  const joints = hinges.map((hinge, h) => {
    let own = parts.filter(part => part.hinge === h);
    if (!own.length) throw new Error(`Nothing hangs on hinge "${hinge.id ?? h}"`);
    const { centre } = bounds(own);
    const cant = hinge.isCanted ? measureCant(own) : 0;
    const pivot = hinge.pivot ?? (cant ? centre : hinge.axis === 'z' ? [centre[0], centre[1], 0] : [0, centre[1], centre[2]]);
    own = turned(own, rotationAbout('x', -cant), pivot);
    let angle = 0;
    if (hinge.litNormal !== null) {
      const cells = own.filter(part => (lit ? lit.test(part.material?.getName() ?? '') : part.surface === 'cells'));
      const normal = hinge.litNormal ?? facing(cells.length ? cells : own);
      angle = hinge.axis === 'z' ? Math.atan2(normal[0], normal[1]) : -Math.atan2(normal[2], normal[1]);
      own = turned(own, rotationAbout(hinge.axis, angle), [0, 0, 0]);
    }
    const degrees = radians => `${((radians * 180) / Math.PI).toFixed(0)}°`;
    console.log(`    hinge ${hinge.id ?? h}: pivot ${pivot.map(v => v.toFixed(2))}, cant ${degrees(cant)}, turned ${degrees(angle)}`);
    placed.push(...own);
    return { ...hinge, pivot, cant };
  });
  return { joints, placed };
}

// ─── Surfaces ────────────────────────────────────────────────
/** What a material is made of, going by its name. */
const SURFACES = [
  [/solar.*(back|brace|edge|hardware|frame)/i, 'paint'],
  [/solar|cell/i, 'cells'],
  [/gold|foil|bronze|kapton|mli|blanket|amber/i, 'foil'],
  [/mirror/i, 'mirror'],
  [/silver|metal|alum|steel|strut|rail/i, 'metal'],
];

/** Real cells are nearly black; many of the models draw them pale. */
const MAX_CELL_BRIGHTNESS = 0.15;
const darkened = colour => colour.map(v => v * Math.min(1, MAX_CELL_BRIGHTNESS / Math.max(...colour)));

function dressParts(parts, { finish = [], keepTextures }) {
  return parts.map(part => {
    const name = part.material?.getName() ?? '';
    const override = finish.find(([pattern]) => pattern.test(name));
    const hasTexture = part.uvs && (part.material?.getBaseColorTexture() ?? part.material?.getNormalTexture());
    if (keepTextures && hasTexture && !override) return { ...part, surface: TEXTURED, colour: null };
    const surface = part.surface ?? override?.[1] ?? SURFACES.find(([pattern]) => pattern.test(name))?.[1] ?? 'paint';
    const own = part.colour ?? part.material?.getBaseColorFactor().slice(0, 3) ?? [0.8, 0.8, 0.8];
    return { ...part, surface, colour: override?.[2] ?? (surface === 'cells' ? darkened(own) : own) };
  });
}

const toLinear = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const SAMPLE_SIZE = 256;
/** Points spread over a triangle, as shares of its corners. */
const SAMPLE_POINTS = [[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4], [3, 3, 1], [3, 1, 3], [1, 3, 3]].map(w => w.map(v => v / (w[0] + w[1] + w[2])));

/** Colour of a textured part at each vertex: the average of the triangles around it. */
async function textureColours({ material, positions: p, uvs, indices }) {
  const texture = material.getBaseColorTexture();
  const factor = material.getBaseColorFactor();
  const colours = new Float32Array(p.length);
  if (!texture) return colours.map((_, i) => factor[i % 3]);

  const pixels = await sharp(Buffer.from(texture.getImage())).resize(SAMPLE_SIZE, SAMPLE_SIZE, { fit: 'fill' }).removeAlpha().raw().toBuffer();
  const wrap = v => Math.min(SAMPLE_SIZE - 1, Math.floor((v - Math.floor(v)) * SAMPLE_SIZE));
  const weights = new Float32Array(p.length / 3);
  for (let i = 0; i < indices.length; i += 3) {
    const corners = [indices[i], indices[i + 1], indices[i + 2]];
    const edge = to => [0, 1, 2].map(k => p[corners[to] * 3 + k] - p[corners[0] * 3 + k]);
    const area = Math.hypot(...cross(edge(1), edge(2))) + 1e-9;
    const mean = [0, 0, 0];
    for (const shares of SAMPLE_POINTS) {
      const at = axis => wrap(corners.reduce((sum, corner, c) => sum + uvs[corner * 2 + axis] * shares[c], 0));
      const pixel = (at(1) * SAMPLE_SIZE + at(0)) * 3;
      for (let k = 0; k < 3; k++) mean[k] += (toLinear(pixels[pixel + k] / 255) * factor[k]) / SAMPLE_POINTS.length;
    }
    for (const corner of corners) {
      weights[corner] += area;
      for (let k = 0; k < 3; k++) colours[corner * 3 + k] += mean[k] * area;
    }
  }
  return colours.map((v, i) => v / (weights[Math.floor(i / 3)] || 1));
}

/** Some arrays are modelled as thousands of loose cells: paint the board under them instead. */
function paintPanels(parts, { panel }) {
  if (!panel) return parts;
  return parts.flatMap(part => {
    if (part.hinge < 0 || !panel.board.test(part.material?.getName() ?? '')) return [part];
    const [sunny, back] = [[], []];
    for (let i = 0; i < part.indices.length; i += 3) {
      const triangle = part.indices.slice(i, i + 3);
      (part.normals[triangle[0] * 3 + 1] > 0.5 ? sunny : back).push(...triangle);
    }
    return [
      { ...part, indices: Uint32Array.from(sunny), surface: 'cells', colour: panel.colour },
      { ...part, indices: Uint32Array.from(back) },
    ];
  });
}

/** Give an array's cells one colour, so neighbours join into plain panels. */
function evenCells(parts) {
  const cellsByHinge = groupBy(parts.filter(part => part.surface === 'cells'), part => part.hinge);
  const colourOf = new Map();
  for (const cells of cellsByHinge) {
    const total = cells.reduce((sum, part) => sum + part.indices.length, 0);
    const mean = [0, 1, 2].map(k => cells.reduce((sum, part) => sum + part.colour[k] * part.indices.length, 0) / total);
    cells.forEach(part => colourOf.set(part, mean));
  }
  return parts.map(part => (colourOf.has(part) ? { ...part, colour: colourOf.get(part) } : part));
}

// ─── Merging and simplifying ─────────────────────────────────
/** Merge parts into one indexed mesh, sharing identical vertices. */
function merge(parts, attributes) {
  const total = parts.reduce((sum, part) => sum + part.indices.length, 0);
  const width = attributes.reduce((sum, a) => sum + a.size, 0);
  const vertices = new Float32Array(total * width);
  const indices = new Uint32Array(total);
  const seen = new Map();
  let count = 0;
  let cursor = 0;
  const keyBuffer = new Int32Array(width);
  for (const part of parts) {
    const local = new Map();
    for (const index of part.indices) {
      let vertex = local.get(index);
      if (vertex === undefined) {
        let offset = count * width;
        let k = 0;
        for (const { size, read, precision } of attributes) {
          for (let c = 0; c < size; c++) {
            const value = read(part, index, c);
            vertices[offset++] = value;
            keyBuffer[k++] = Math.round(value / precision);
          }
        }
        const key = keyBuffer.join();
        vertex = seen.get(key);
        if (vertex === undefined) {
          vertex = count++;
          seen.set(key, vertex);
        }
        local.set(index, vertex);
      }
      indices[cursor++] = vertex;
    }
  }
  const column = (start, size) => {
    const out = new Float32Array(count * size);
    for (let i = 0; i < count; i++) for (let c = 0; c < size; c++) out[i * size + c] = vertices[i * width + start + c];
    return out;
  };
  const mesh = { indices };
  let start = 0;
  for (const { key, size } of attributes) {
    mesh[key] = column(start, size);
    start += size;
  }
  return mesh;
}

const ATTRIBUTES = {
  position: metres => ({ key: 'positions', size: 3, precision: metres * 2e-5, read: (p, i, c) => p.positions[i * 3 + c] }),
  normal: { key: 'normals', size: 3, precision: 0.02, read: (p, i, c) => p.normals[i * 3 + c] },
  uv: { key: 'uvs', size: 2, precision: 1e-4, read: (p, i, c) => p.uvs[i * 2 + c] },
  colour: { key: 'colours', size: 3, precision: 0.004, read: (p, i, c) => (p.colours ? p.colours[i * 3 + c] : p.colour[c]) },
};

/** Metres of surface that one unit of texture coordinates covers. */
function textureScale({ positions: p, uvs, indices }) {
  let [surface, texture] = [0, 0];
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [indices[i], indices[i + 1], indices[i + 2]];
    const edge = (from, to) => [0, 1, 2].map(k => p[to * 3 + k] - p[from * 3 + k]);
    surface += Math.hypot(...cross(edge(a, b), edge(a, c)));
    texture += Math.abs((uvs[b * 2] - uvs[a * 2]) * (uvs[c * 2 + 1] - uvs[a * 2 + 1]) - (uvs[c * 2] - uvs[a * 2]) * (uvs[b * 2 + 1] - uvs[a * 2 + 1]));
  }
  return texture > 0 ? Math.sqrt(surface / texture) : 0;
}

/** What else must survive simplification: creases and, if there is one, the texture's fit. */
function simplifyGuide(mesh, crease) {
  if (!mesh.uvs) return { values: mesh.normals, weights: [crease, crease, crease], flags: ['ErrorAbsolute', 'Permissive', 'Prune'] };
  const count = mesh.positions.length / 3;
  const values = new Float32Array(count * 5);
  for (let i = 0; i < count; i++) values.set([mesh.normals[i * 3], mesh.normals[i * 3 + 1], mesh.normals[i * 3 + 2], mesh.uvs[i * 2], mesh.uvs[i * 2 + 1]], i * 5);
  const slide = textureScale(mesh);
  return { values, weights: [crease, crease, crease, slide, slide], flags: ['ErrorAbsolute', 'Prune'] };
}

/** Loosen the allowed error (metres) until all the meshes fit the budget. */
function simplifyToBudget(meshes, budget, startError, maxError) {
  const crease = startError * 4; // how much a changed normal counts, in metres
  const guides = meshes.map(mesh => simplifyGuide(mesh, crease));
  const count = list => list.reduce((sum, mesh) => sum + mesh.indices.length / 3, 0);
  let error = startError;
  let result = meshes;
  for (; error < maxError && count(result) > budget; error *= 1.45) {
    result = result.map((mesh, i) => {
      const { values, weights, flags } = guides[i];
      const [indices] = MeshoptSimplifier.simplifyWithAttributes(
        mesh.indices, mesh.positions, 3, values, weights.length, weights, null, 0, error, flags);
      return { ...mesh, indices };
    });
  }
  return { meshes: result, error };
}

// ─── Writing ─────────────────────────────────────────────────
async function shrinkTexture(document, cache, texture, size, quality) {
  if (!texture) return null;
  const key = `${texture.getURI()}|${texture.getImage().byteLength}|${size}`;
  if (!cache.has(key)) {
    const image = await sharp(Buffer.from(texture.getImage())).resize(size, size, { fit: 'inside', withoutEnlargement: true }).webp({ quality }).toBuffer();
    cache.set(key, document.createTexture(key).setImage(new Uint8Array(image)).setMimeType('image/webp'));
  }
  return cache.get(key);
}

async function buildMaterial(document, cache, surface, source, textureSize) {
  if (surface !== TEXTURED) return document.createMaterial(surface).setMetallicFactor(0).setRoughnessFactor(0.6);
  const material = document.createMaterial(`${TEXTURED}:${source.getName()}`)
    .setBaseColorFactor(source.getBaseColorFactor())
    .setMetallicFactor(source.getMetallicFactor())
    .setRoughnessFactor(source.getRoughnessFactor())
    .setDoubleSided(source.getDoubleSided())
    .setAlphaMode(source.getAlphaMode())
    .setAlphaCutoff(source.getAlphaCutoff());
  material.setBaseColorTexture(await shrinkTexture(document, cache, source.getBaseColorTexture(), textureSize, 82));
  material.setMetallicRoughnessTexture(await shrinkTexture(document, cache, source.getMetallicRoughnessTexture(), textureSize / 2, 75));
  material.setNormalTexture(await shrinkTexture(document, cache, source.getNormalTexture(), textureSize, 80));
  return material;
}

/** @param pieces [{ hinge, surface, source, mesh }] */
async function writeModel(file, pieces, joints, metres, textureSize) {
  const document = new Document();
  const buffer = document.createBuffer();
  const scene = document.createScene();
  const body = document.createNode('body').setExtras({ metres });
  scene.addChild(body);
  // Each joint is a fixed mount and, inside it, the part that turns
  const nodes = joints.map(({ id, axis }, h) => document.createNode(`hinge-${id ?? h}`).setExtras({ sunHinge: axis }));
  joints.forEach(({ parent, pivot, cant }, h) => {
    const p = parent ? joints.findIndex(joint => joint.id === parent) : -1;
    const mount = document.createNode('mount')
      .setTranslation(p < 0 ? pivot : pivot.map((v, k) => v - joints[p].pivot[k]))
      .setRotation([Math.sin(cant / 2), 0, 0, Math.cos(cant / 2)])
      .addChild(nodes[h]);
    (p < 0 ? body : nodes[p]).addChild(mount);
  });

  const cache = new Map();
  const materials = new Map();
  for (const { hinge, surface, source, mesh } of pieces) {
    const materialKey = surface === TEXTURED ? source : surface;
    if (!materials.has(materialKey)) materials.set(materialKey, await buildMaterial(document, cache, surface, source, textureSize));
    const accessor = (type, array) => document.createAccessor().setType(type).setArray(array).setBuffer(buffer);
    const primitive = document.createPrimitive()
      .setMaterial(materials.get(materialKey))
      .setIndices(accessor('SCALAR', mesh.indices))
      .setAttribute('POSITION', accessor('VEC3', mesh.positions))
      .setAttribute('NORMAL', accessor('VEC3', mesh.normals));
    if (mesh.uvs) primitive.setAttribute('TEXCOORD_0', accessor('VEC2', mesh.uvs));
    if (mesh.colours) primitive.setAttribute('COLOR_0', accessor('VEC3', mesh.colours));
    const node = document.createNode(surface).setMesh(document.createMesh().addPrimitive(primitive));
    (hinge < 0 ? body : nodes[hinge]).addChild(node);
  }

  if (cache.size) document.createExtension(EXTTextureWebP).setRequired(true);
  await document.transform(reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeColor: 8, quantizeTexcoord: 12 }));
  document.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  const binary = await io.writeBinary(document);
  writeFileSync(file, binary);
  return binary.byteLength;
}

const groupBy = (items, key) => {
  const groups = new Map();
  for (const item of items) {
    const k = key(item);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(item);
  }
  return [...groups.values()];
};

const countTriangles = pieces => pieces.reduce((sum, piece) => sum + piece.mesh.indices.length / 3, 0);

/** Simplify the pieces together; drops those that vanish. */
function simplifyPieces(pieces, budget, startError, maxError) {
  const { meshes, error } = simplifyToBudget(pieces.map(piece => piece.mesh), budget, startError, maxError);
  return { error, pieces: pieces.map((piece, i) => ({ ...piece, mesh: meshes[i] })).filter(piece => piece.mesh.indices.length) };
}

function detailedPieces(parts, metres, budget = DETAIL_TRIANGLES) {
  const pieces = groupBy(parts, p => `${p.hinge}|${p.surface === TEXTURED ? p.material.getName() : p.surface}`).map(group => {
    const { hinge, surface, material } = group[0];
    const attributes = [ATTRIBUTES.position(metres), ATTRIBUTES.normal, surface === TEXTURED ? ATTRIBUTES.uv : ATTRIBUTES.colour];
    return { hinge, surface, source: material, mesh: merge(group, attributes) };
  });
  return simplifyPieces(pieces, budget, metres * 4e-5, metres * 0.01);
}

async function litePieces(parts, metres, budget = LITE_TRIANGLES) {
  const coloured = await Promise.all(parts.map(async part => (part.surface === TEXTURED ? { ...part, colours: await textureColours(part) } : part)));
  const surfaceOf = part => (part.surface === 'cells' ? 'cells' : 'plain');
  const pieces = groupBy(evenCells(coloured), p => `${p.hinge}|${surfaceOf(p)}`).map(group => ({
    hinge: group[0].hinge,
    surface: surfaceOf(group[0]),
    mesh: merge(group, [ATTRIBUTES.position(metres), ATTRIBUTES.normal, ATTRIBUTES.colour]),
  }));
  return simplifyPieces(pieces, budget, metres * 1.5e-4, metres * 0.015);
}

async function readPublishedParts(name, config) {
  const files = [[name, config.source], ...(config.also ?? []).map((url, k) => [`${name}-${k + 2}`, url])];
  const parts = (await Promise.all(files.map(async ([file, url]) => readParts(await readSource(file, url))))).flat()
    .filter(part => !config.skip?.test(part.name) && !config.panel?.cells.test(part.material?.getName() ?? ''));
  const placed = toBodyFrame(parts, config);
  return config.lowerHalf === undefined ? placed : keepPiecesFromBelow(placed, bounds(placed).min[1] + config.lowerHalf);
}

/** Triangles that share corners belong to one piece: the lowest corner of each triangle's piece. */
function pieceBottoms({ positions, indices }) {
  const numbers = new Map();
  const corners = Array.from(indices, index => {
    const place = [0, 1, 2].map(k => positions[index * 3 + k].toFixed(4)).join();
    if (!numbers.has(place)) numbers.set(place, numbers.size);
    return numbers.get(place);
  });
  const parents = Array.from({ length: numbers.size }, (_, k) => k);
  const pieceOf = corner => {
    let k = corner;
    while (parents[k] !== k) k = parents[k] = parents[parents[k]];
    return k;
  };
  for (let i = 0; i < corners.length; i += 3) {
    parents[pieceOf(corners[i + 1])] = pieceOf(corners[i]);
    parents[pieceOf(corners[i + 2])] = pieceOf(corners[i]);
  }
  const lowest = new Map();
  corners.forEach((corner, i) => {
    const piece = pieceOf(corner);
    lowest.set(piece, Math.min(lowest.get(piece) ?? Infinity, positions[indices[i] * 3 + 1]));
  });
  return i => lowest.get(pieceOf(corners[i]));
}

function keepPiecesFromBelow(parts, height) {
  return parts.map(part => {
    const bottomAt = pieceBottoms(part);
    const kept = [];
    for (let i = 0; i < part.indices.length; i += 3) {
      if (bottomAt(i) < height) kept.push(part.indices[i], part.indices[i + 1], part.indices[i + 2]);
    }
    return { ...part, indices: Uint32Array.from(kept) };
  }).filter(({ indices }) => indices.length > 0);
}

async function buildModel(name) {
  const isPublished = name in PUBLISHED_MODELS;
  const config = isPublished ? PUBLISHED_MODELS[name] : HANDMADE_MODELS[name];
  if (!config) throw new Error(`Unknown model "${name}"`);
  console.log(`  ${name}`);
  const raw = isPublished ? await readPublishedParts(name, config) : await config.build(CACHE_DIR);
  const { size } = bounds(raw);
  const metres = Math.max(...size);
  const hinges = config.hinges ?? [];
  const dressed = dressParts(raw, config);
  const { joints, placed } = restOnHinges(isPublished ? splitByHinge(dressed, hinges) : dressed, hinges, config.lit);
  const parts = paintPanels(placed, config);

  const save = async (suffix, { pieces, error }, textureSize) => {
    const bytes = await writeModel(resolve(OUT_DIR, `${name}${suffix}.glb`), pieces, joints, metres, textureSize);
    console.log(`  ${name}${suffix}: ${size.map(v => v.toFixed(1)).join(' × ')} m, ${countTriangles(pieces)} triangles within ${(error * 1000).toFixed(1)} mm, ${pieces.length} pieces, ${(bytes / 1024).toFixed(0)} KB`);
  };
  await save('', detailedPieces(parts, metres, config.detailTriangles), config.textureSize ?? 512);
  if (config.onGlobe) await save('-lite', await litePieces(parts.filter(part => !config.liteSkip?.test(part.name ?? '')), metres, config.liteTriangles), 0);
}

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
MeshoptSimplifier.useExperimentalFeatures = true;
io.registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(),
  'meshopt.decoder': MeshoptDecoder,
  'meshopt.encoder': MeshoptEncoder,
});
mkdirSync(OUT_DIR, { recursive: true });

const requested = process.argv.slice(2);
for (const name of requested.length ? requested : [...Object.keys(PUBLISHED_MODELS), ...Object.keys(HANDMADE_MODELS)]) {
  await buildModel(name);
}
