#!/usr/bin/env node
/**
 * Turns the open model of Starbase's Pad 2 into a small web model with moving arms:
 * public/models/starbase-pad-2.glb.
 *
 * The original is starship-blender (https://github.com/CBL17/starship-blender),
 * MIT licence, (c) 2026 CBL17 and contributors, measured in photos of the real pad.
 * It has bolts and hoses that no camera here comes near, so that small parts are
 * left out and the rest is drawn with fewer triangles.
 *
 * Usage: node scripts/build-starbase-pad.mjs <file with the pad, w3_pad.glb>
 *
 * Axes of the result: metres, x and z as in the original, y up, from the middle
 * of the launch mount. lib/starship/pad.ts knows how it lies on the map.
 * Nodes: tower, carriage, arm (the northern one; its mirror image is the southern),
 * hose-arm, mount, ground (the concrete around it, with its edges as extras), buildings. Colours are those of the original, per corner.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { quantize, reorder } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

const OUT = new URL('../public/models/starbase-pad-2.glb', import.meta.url);
const [source] = process.argv.slice(2);
if (!source) throw new Error('Usage: node scripts/build-starbase-pad.mjs <w3_pad.glb>');

// ─── Where the parts are (tower.py of the original) ──────────

const DEG = Math.PI / 180;
/** Original axes: x, y in the plane; here z = -y. */
/** The tower's own axes: x along its southern face, which is at y = 0. */
const TOWER = { x: -16.7, y: 17.8, yaw: -7.5 * DEG, west: -6.35, east: 6.35, north: 12.4 };
/** Post that both catching arms turn on, and where the two point; from the tower's own x axis. */
const POST = { x: 8.3, y: -1.5, north: 4 * DEG, south: -93 * DEG };
const LIFTED = [111.5, 134]; // heights between which arms and carriage hang
const HOSE_ARM = [72.5, 89];

const turned = (x, y, angle) => [x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle)];
const inTower = (x, z) => turned(x - TOWER.x, -z - TOWER.y, -TOWER.yaw);
const inArm = ([x, y], heading) => turned(x - POST.x, y - POST.y, -heading);

/** How coarse each part may become, metres, and how small a piece may be to be left out. */
const PARTS = {
  tower: { error: 0.05, smallest: 1.3 },
  carriage: { error: 0.04, smallest: 0.8 },
  arm: { error: 0.03, smallest: 0.6 },
  'hose-arm': { error: 0.05, smallest: 0.9 },
  mount: { error: 0.035, smallest: 0.8 },
  ground: { error: 0.05, smallest: 0.8 },
  buildings: { error: 0.06, smallest: 1.2 },
};
const GROUPS = { GRP_tower: 'tower', GRP_mount: 'mount', GRP_apron: 'ground', GRP_buildings: 'buildings', GRP_leftside: 'buildings' };
/** What each surface is made of. Everything else is painted. */
const METAL = /steel|zinc|alu|bareplate|tubing|castG|braid|foil|pipe|hoodBright/i;
const STONE = /conc|dusty|mountDeck|mountTint|mountStain|mountPlug|apron|asphalt|caliche|slab|site_pad/i;

// ─── Reading ─────────────────────────────────────────────────

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

const apply = (m, x, y, z, w) => [0, 1, 2].map(k => m[k] * x + m[4 + k] * y + m[8 + k] * z + w * m[12 + k]);
function compose([x, y, z], [a, b, c, w], [sx, sy, sz]) {
  return [
    (1 - 2 * (b * b + c * c)) * sx, 2 * (a * b + c * w) * sx, 2 * (a * c - b * w) * sx, 0,
    2 * (a * b - c * w) * sy, (1 - 2 * (a * a + c * c)) * sy, 2 * (b * c + a * w) * sy, 0,
    2 * (a * c + b * w) * sz, 2 * (b * c - a * w) * sz, (1 - 2 * (a * a + b * b)) * sz, 0, x, y, z, 1,
  ];
}
const multiply = (a, b) => Array.from({ length: 16 }, (_, i) => [0, 1, 2, 3].reduce((sum, k) => sum + a[k * 4 + (i % 4)] * b[(i >> 2) * 4 + k], 0));

const instancesOf = node => {
  const batch = node.getExtension('EXT_mesh_gpu_instancing');
  const world = node.getWorldMatrix();
  if (!batch) return [world];
  const [t, r, s] = ['TRANSLATION', 'ROTATION', 'SCALE'].map(name => batch.getAttribute(name));
  const count = (t ?? r ?? s).getCount();
  return Array.from({ length: count }, (_, i) => multiply(world, compose(t?.getElement(i, []) ?? [0, 0, 0], r?.getElement(i, []) ?? [0, 0, 0, 1], s?.getElement(i, []) ?? [1, 1, 1])));
};

const elements = accessor => Array.from({ length: accessor.getCount() }, (_, i) => accessor.getElement(i, []));

/** Splits triangles into pieces that hang together. */
function piecesOf(points, indices) {
  const parent = Int32Array.from(points, (_, i) => i);
  const find = i => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  const same = new Map();
  points.forEach((p, i) => {
    const key = p.map(v => Math.round(v * 500)).join();
    if (same.has(key)) parent[find(i)] = find(same.get(key));
    else same.set(key, i);
  });
  for (let i = 0; i < indices.length; i += 3) { parent[find(indices[i])] = find(indices[i + 1]); parent[find(indices[i + 1])] = find(indices[i + 2]); }
  const pieces = new Map();
  for (let i = 0; i < indices.length; i += 3) {
    const root = find(indices[i]);
    if (!pieces.has(root)) pieces.set(root, []);
    pieces.get(root).push(indices[i], indices[i + 1], indices[i + 2]);
  }
  return [...pieces.values()];
}

function boxOf(points, indices) {
  const [low, high] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
  for (const i of indices) for (let k = 0; k < 3; k++) { low[k] = Math.min(low[k], points[i][k]); high[k] = Math.max(high[k], points[i][k]); }
  return { low, high, size: Math.hypot(...high.map((v, k) => v - low[k])), middle: high.map((v, k) => (v + low[k]) / 2) };
}

/** The parts that move are black, or of the kinds that only they have. */
const MOVES = /black|armparts|rubber|red|castG|tubing|tan|braid|sleeve|yellow|foil|zinc|bareplate|label|glass/;
/** Which moving part of the tower a piece belongs to; null = the other arm, which is left out. */
function partOfTower(name, { low, high, middle }) {
  const [x, y] = inTower(middle[0], middle[2]);
  const isInside = x > TOWER.west - 0.2 && x < TOWER.east + 0.2 && y > 0.1 && y < TOWER.north + 0.2;
  if (isInside) return 'tower';
  if (low[1] > LIFTED[0] && high[1] < LIFTED[1]) {
    const [along, off] = inArm([x, y], POST.north);
    // Beside the post runs the frame of the carriage
    if (along > 0.9 && off > -1.5 && (along > 2.4 || off < 1.8)) return 'arm';
    const [southAlong, southOff] = inArm([x, y], POST.south);
    if (southAlong > 0.9 && -southOff > -1.5) return null;
    return MOVES.test(name) ? 'carriage' : 'tower';
  }
  return low[1] > HOSE_ARM[0] && high[1] < HOSE_ARM[1] && y < 0.1 ? 'hose-arm' : 'tower';
}

/** part → colour and material → corners */
const collected = new Map();
function collect(part, name, colour, points, normals, indices) {
  const kind = STONE.test(name) ? 'stone' : METAL.test(name) ? 'metal' : 'paint';
  const key = `${part}|${kind}|${colour.join()}`;
  if (!collected.has(key)) collected.set(key, { part, kind, colour, positions: [], normals: [], indices: [] });
  const target = collected.get(key);
  const renumbered = new Map();
  for (const i of indices) {
    if (!renumbered.has(i)) { renumbered.set(i, target.positions.length / 3); target.positions.push(...points[i]); target.normals.push(...normals[i]); }
    target.indices.push(renumbered.get(i));
  }
}

/** Flat concrete that looks down in the original, where that does not matter. */
const UPSIDE_DOWN = 'site_pad';

/** The original shows both sides of every surface; here only the one that its normals point to. */
function facingOut(points, normals, indices) {
  const out = [...indices];
  for (let i = 0; i < out.length; i += 3) {
    const [a, b, c] = [points[out[i]], points[out[i + 1]], points[out[i + 2]]];
    const [u, v] = [b.map((x, k) => x - a[k]), c.map((x, k) => x - a[k])];
    const face = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const agrees = face.reduce((sum, x, k) => sum + x * (normals[out[i]][k] + normals[out[i + 1]][k] + normals[out[i + 2]][k]), 0);
    if (agrees < 0) [out[i + 1], out[i + 2]] = [out[i + 2], out[i + 1]];
  }
  return out;
}

/** The edges of a flat sheet as closed lines of [x, z], the longest first: its outline, then the holes in it. */
function edgesOf(points, indices) {
  const key = i => `${Math.round(points[i][0] * 100)},${Math.round(points[i][2] * 100)}`;
  const next = new Map();
  for (let i = 0; i < indices.length; i += 3) {
    const corners = [0, 1, 2].map(k => key(indices[i + k]));
    corners.forEach((from, k) => {
      const to = corners[(k + 1) % 3];
      if (next.get(to)?.has(from)) next.get(to).delete(from);
      else next.set(from, (next.get(from) ?? new Set()).add(to));
    });
  }
  const loops = [];
  for (const start of next.keys()) {
    const loop = [];
    for (let at = start; next.get(at)?.size; ) {
      const [to] = next.get(at);
      next.get(at).delete(to);
      loop.push(at.split(',').map(v => Number(v) / 100));
      at = to;
    }
    if (loop.length > 2) loops.push(loop);
  }
  const lengthOf = loop => loop.reduce((sum, [x, z], k) => sum + Math.hypot(x - loop[(k + 1) % loop.length][0], z - loop[(k + 1) % loop.length][1]), 0);
  return loops.sort((a, b) => lengthOf(b) - lengthOf(a));
}

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
io.registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const original = await io.readBinary(new Uint8Array(readFileSync(source)));

let left = 0;
let edges = [];
for (const node of original.getRoot().listNodes()) {
  const group = node.getName() === 'site_pad' ? 'ground' : GROUPS[node.getParentNode()?.getName()];
  if (!group || !node.getMesh()) continue;
  for (const primitive of node.getMesh().listPrimitives()) {
    const points = elements(primitive.getAttribute('POSITION'));
    const stated = elements(primitive.getAttribute('NORMAL'));
    const normals = node.getName() === UPSIDE_DOWN ? stated.map(([x, y, z]) => [x, Math.abs(y), z]) : stated;
    const indices = primitive.getIndices() ? [...primitive.getIndices().getArray()] : points.map((_, i) => i);
    const colour = primitive.getMaterial()?.getBaseColorFactor().slice(0, 3).map(v => Number(v.toFixed(3))) ?? [0.5, 0.5, 0.5];
    const pieces = piecesOf(points, indices);
    if (node.getName() === UPSIDE_DOWN) edges = edgesOf(points.map(p => apply(node.getWorldMatrix(), ...p, 1)), indices);
    for (const matrix of instancesOf(node)) {
      const [placed, facing] = [points.map(p => apply(matrix, ...p, 1)), normals.map(n => { const v = apply(matrix, ...n, 0); const d = Math.hypot(...v) || 1; return v.map(x => x / d); })];
      for (const piece of pieces) {
        const box = boxOf(placed, piece);
        const part = group === 'tower' ? partOfTower(node.getName(), box) : group;
        if (part === null) continue;
        if (box.size < PARTS[part].smallest) { left += piece.length / 3; continue; }
        collect(part, node.getName(), colour, placed, facing, facingOut(placed, facing, piece));
      }
    }
  }
}
console.log(`${Math.round(left)} triangles in small pieces left out`);

// ─── Fewer triangles ─────────────────────────────────────────

function simplified({ part, positions, normals, indices }) {
  const flat = Float32Array.from(positions);
  const scale = MeshoptSimplifier.getScale(flat, 3);
  const [kept] = MeshoptSimplifier.simplifyWithAttributes(
    Uint32Array.from(indices), flat, 3, Float32Array.from(normals), 3, [0.02, 0.02, 0.02], null, 0, PARTS[part].error / scale, ['Prune'],
  );
  const renumbered = new Map();
  const out = { positions: [], normals: [], indices: [] };
  for (const i of kept) {
    if (!renumbered.has(i)) {
      renumbered.set(i, out.positions.length / 3);
      out.positions.push(...positions.slice(i * 3, i * 3 + 3));
      out.normals.push(...normals.slice(i * 3, i * 3 + 3));
    }
    out.indices.push(renumbered.get(i));
  }
  return out;
}

const merged = new Map();
for (const piece of collected.values()) {
  const { positions, normals, indices } = simplified(piece);
  const key = `${piece.part}|${piece.kind}`;
  if (!merged.has(key)) merged.set(key, { part: piece.part, kind: piece.kind, positions: [], normals: [], colours: [], indices: [] });
  const target = merged.get(key);
  const first = target.positions.length / 3;
  for (const v of positions) target.positions.push(v);
  for (const v of normals) target.normals.push(v);
  for (let i = 0; i < positions.length / 3; i++) target.colours.push(...piece.colour);
  for (const i of indices) target.indices.push(first + i);
}

// ─── Writing ─────────────────────────────────────────────────

const document = new Document();
document.getRoot().getAsset().copyright = 'starship-blender, (c) 2026 CBL17 and contributors, MIT licence';
const buffer = document.createBuffer();
const scene = document.createScene();
const materials = Object.fromEntries(['paint', 'metal', 'stone'].map(kind => [kind, document.createMaterial(kind)]));
const nodes = new Map();
const accessor = (type, array) => document.createAccessor().setType(type).setArray(array).setBuffer(buffer);
for (const { part, kind, positions, normals, colours, indices } of merged.values()) {
  if (!nodes.has(part)) { const node = document.createNode(part).setMesh(document.createMesh(part)); nodes.set(part, node); scene.addChild(node); }
  nodes.get(part).getMesh().addPrimitive(document.createPrimitive().setMaterial(materials[kind])
    .setAttribute('POSITION', accessor('VEC3', Float32Array.from(positions)))
    .setAttribute('NORMAL', accessor('VEC3', Float32Array.from(normals)))
    .setAttribute('COLOR_0', accessor('VEC3', Uint8Array.from(colours, v => Math.round(v * 255))).setNormalized(true))
    .setIndices(accessor('SCALAR', Uint32Array.from(indices))));
  console.log(part.padEnd(10), kind.padEnd(6), Math.round(indices.length / 3), 'triangles');
}
// The app lowers the measured land under the concrete, and lower still where the trench is
nodes.get('ground').setExtras({ outline: edges[0], holes: edges.slice(1) });
console.log(`Outline of ${edges[0].length} points, holes of ${edges.slice(1).map(hole => hole.length).join(', ')}`);
await document.transform(quantize({ quantizePosition: 15, quantizeNormal: 8 }), reorder({ encoder: MeshoptEncoder }));
document.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
const file = await io.writeBinary(document);
writeFileSync(OUT, file);
console.log(`${(file.length / 1e6).toFixed(2)} MB`);
