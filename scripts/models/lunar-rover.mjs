/**
 * The Lunar Roving Vehicle, put together from the 350 parts of a model that
 * follows NASA's Systems Handbook of the third one.
 *
 * "Apollo LRV model" by Alex Maietta, CC0 1.0,
 * https://github.com/alexmaietta/apollo-lrv-asset
 */

import { execFileSync } from 'child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { resolve } from 'path';
import sharp from 'sharp';
import * as THREE from 'three';

const SOURCE = 'https://github.com/alexmaietta/apollo-lrv-asset/releases/download/v1.0.1/lrv-mjcf.zip';

/** Only Apollo 17 mended a fender with maps; the tools went home or lie somewhere else. Decals need their pictures. */
const SKIP = /a17_|repair_|collision|gnomon|hammer|rake|scoop|tongs|extension_handle|sep_|gravimeter|decal/;

/** Kinds of surface, by the name of the part's material. */
const SURFACES = [
  [/kapton|copper/, 'foil'],
  [/chrome/, 'mirror'],
  [/alumin|titanium|steel|brass|anodized|wire|knit|clamp|housing/, 'metal'],
];
const surfaceOf = material => SURFACES.find(([names]) => names.test(material))?.[1] ?? 'paint';

async function unpacked(cacheDir) {
  const folder = resolve(cacheDir, 'apollo-lrv');
  if (existsSync(resolve(folder, 'mjcf', 'lrv.xml'))) return resolve(folder, 'mjcf');
  const response = await fetch(SOURCE);
  if (!response.ok) throw new Error(`${SOURCE} returned ${response.status}`);
  mkdirSync(folder, { recursive: true });
  const archive = resolve(folder, 'lrv.zip');
  writeFileSync(archive, Buffer.from(await response.arrayBuffer()));
  execFileSync('unzip', ['-qo', archive, '-d', folder]);
  return resolve(folder, 'mjcf');
}

const toLinear = byte => { const c = byte / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };

async function averageColour(file) {
  const { channels } = await sharp(file).stats();
  return channels.slice(0, 3).map(({ mean }) => toLinear(mean));
}

function readObj(text) {
  const [places, directions] = [[], []];
  const [positions, normals, indices, numbers] = [[], [], [], new Map()];
  for (const line of text.split('\n')) {
    const [kind, ...values] = line.trim().split(/\s+/);
    if (kind === 'v') places.push(values.map(Number));
    if (kind === 'vn') directions.push(values.map(Number));
    if (kind !== 'f') continue;
    const corners = values.map(corner => {
      if (!numbers.has(corner)) {
        const [place, , direction] = corner.split('/').map(Number);
        numbers.set(corner, numbers.size);
        positions.push(...places[place - 1]);
        normals.push(...directions[direction - 1]);
      }
      return numbers.get(corner);
    });
    for (let i = 2; i < corners.length; i++) indices.push(corners[0], corners[i - 1], corners[i]);
  }
  return { positions, normals, indices: Uint32Array.from(indices) };
}

const attribute = (tag, name) => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];
const numbersIn = text => (text ?? '').split(/\s+/).filter(Boolean).map(Number);

/** Every shape with its material and where it stands; bodies stand on the ones around them. */
function shapesIn(xml) {
  const [shapes, frames] = [[], [new THREE.Matrix4()]];
  for (const [tag] of xml.slice(xml.indexOf('<worldbody>')).matchAll(/<body\b[^>]*>|<\/body>|<geom\b[^>]*>/g)) {
    if (tag === '</body>') { frames.pop(); continue; }
    const [x = 0, y = 0, z = 0] = numbersIn(attribute(tag, 'pos'));
    const [w = 1, i = 0, j = 0, k = 0] = numbersIn(attribute(tag, 'quat'));
    const frame = frames.at(-1).clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(i, j, k, w), new THREE.Vector3(1, 1, 1)));
    if (tag.startsWith('<body')) frames.push(frame);
    else if (attribute(tag, 'mesh')) shapes.push({ mesh: attribute(tag, 'mesh'), material: attribute(tag, 'material'), frame });
  }
  return shapes;
}

/** Theirs: +X forward, +Z up. Ours: +X forward, +Y up. */
const UPRIGHT = new THREE.Matrix4().makeRotationX(-Math.PI / 2);

function placed(values, move, isDirection) {
  const v = new THREE.Vector3();
  const out = new Float32Array(values.length);
  for (let i = 0; i < values.length; i += 3) {
    v.fromArray(values, i);
    (isDirection ? v.transformDirection(move) : v.applyMatrix4(move)).toArray(out, i);
  }
  return out;
}

export async function buildLunarRover(cacheDir) {
  const folder = await unpacked(cacheDir);
  const xml = readFileSync(resolve(folder, 'lrv.xml'), 'utf8');
  const fileOf = (kind, name) => attribute(xml.match(new RegExp(`<${kind} name="${name}"[^>]*>`))?.[0] ?? '', 'file');
  const colourOf = new Map();
  for (const [tag] of xml.matchAll(/<material\b[^>]*>/g)) {
    const [name, texture] = [attribute(tag, 'name'), attribute(tag, 'texture')];
    colourOf.set(name, texture ? await averageColour(resolve(folder, fileOf('texture', texture))) : numbersIn(attribute(tag, 'rgba')).slice(0, 3));
  }
  return shapesIn(xml).filter(({ mesh, material }) => !SKIP.test(`${mesh} ${material}`)).map(({ mesh, material, frame }) => {
    const { positions, normals, indices } = readObj(readFileSync(resolve(folder, fileOf('mesh', mesh)), 'utf8'));
    const move = UPRIGHT.clone().multiply(frame);
    return {
      name: mesh, surface: surfaceOf(material), colour: colourOf.get(material), hinge: -1,
      positions: placed(positions, move, false), normals: placed(normals, move, true), indices,
    };
  });
}
