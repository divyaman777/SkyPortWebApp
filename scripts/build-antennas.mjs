#!/usr/bin/env node
/**
 * Turns NASA's public-domain models of its own Deep Space Network antennas into
 * small web models: public/models/dsn-34m.glb and dsn-70m.glb.
 *
 * NASA drew them in metres and from photos of the real ones, with the parts that
 * stay ('base'), turn ('azimuth') and tip ('elevation') apart. That is kept: the
 * three nodes in the result stand where the joints are, so that
 * components/sites/models/antenna-file.ts can aim them.
 *
 * Usage: node scripts/build-antennas.mjs
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP } from '@gltf-transform/extensions';
import { quantize, reorder, weld } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE_DIR = resolve(ROOT, 'node_modules/.cache/nasa-models');
const SOURCE = 'https://raw.githubusercontent.com/nasa/NASA-3D-Resources/master/3D%20Models';
const JOINTS = ['base', 'azimuth', 'elevation'];

/** `turn`: about the vertical, degrees, so that the dish tips towards -z, as every dish of ours does. */
const ANTENNAS = {
  'dsn-34m': { source: `${SOURCE}/Deep%20Space%20Network%2034-meter/Deep%20Space%20Network%2034-meter.glb`, turn: 0 },
  'dsn-70m': { source: `${SOURCE}/Deep%20Space%20Network%2070-meter/Deep%20Space%20Network%2070-meter.glb`, turn: 0 },
};

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(),
  'meshopt.decoder': MeshoptDecoder,
  'meshopt.encoder': MeshoptEncoder,
});

async function readSource(name, url) {
  const file = resolve(CACHE_DIR, `${name}.glb`);
  if (!existsSync(file)) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url} returned ${response.status}`);
    mkdirSync(CACHE_DIR, { recursive: true });
    writeFileSync(file, Buffer.from(await response.arrayBuffer()));
  }
  return io.readBinary(new Uint8Array(readFileSync(file)));
}

const apply = (m, [x, y, z], w) => [0, 1, 2].map(k => m[k] * x + m[4 + k] * y + m[8 + k] * z + m[12 + k] * w);
const unit = v => v.map(x => x / (Math.hypot(...v) || 1));

/** Column-major inverse transpose of the upper 3x3, as a 4x4: turns normals of a stretched part. */
function normalMatrix(m) {
  const c = (a, b, d, e) => m[a] * m[b] - m[d] * m[e];
  const sign = Math.sign(m[0] * c(5, 10, 6, 9) - m[4] * c(1, 10, 2, 9) + m[8] * c(1, 6, 2, 5)) || 1;
  return [c(5, 10, 6, 9), c(6, 8, 4, 10), c(4, 9, 5, 8), 0, c(2, 9, 1, 10), c(0, 10, 2, 8), c(1, 8, 0, 9), 0, c(1, 6, 2, 5), c(2, 4, 0, 6), c(0, 5, 1, 4), 0, 0, 0, 0, 0].map(v => v * sign);
}

/** The joint a node belongs to: itself or the nearest one above it. */
const jointOf = node => (node ? (JOINTS.includes(node.getName()) ? node.getName() : jointOf(node.getParentNode())) : null);

async function convert(name, { source, turn }) {
  const nasa = await readSource(name, source);
  const nodes = nasa.getRoot().listNodes();
  const named = title => nodes.find(node => node.getName() === title);
  const [axisX, , axisZ] = named('azimuth').getWorldTranslation();
  const axisHeight = named('elevation').getWorldTranslation()[1];
  const [cos, sin] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];

  const out = new Document();
  const buffer = out.createBuffer();
  const joints = Object.fromEntries(JOINTS.map(joint => [joint, out.createNode(joint)]));
  out.createScene().addChild(joints.base).addChild(joints.azimuth);
  joints.azimuth.addChild(joints.elevation);
  joints.elevation.setTranslation([0, axisHeight, 0]);

  const materials = new Map();
  const materialOf = async original => {
    if (!materials.has(original)) {
      const material = out.createMaterial(original.getName()).setBaseColorFactor(original.getBaseColorFactor()).setRoughnessFactor(0.55).setMetallicFactor(0).setDoubleSided(true);
      const texture = original.getBaseColorTexture();
      if (texture) {
        const image = await sharp(Buffer.from(texture.getImage())).webp({ quality: 86 }).toBuffer();
        material.setBaseColorTexture(out.createTexture(original.getName()).setImage(new Uint8Array(image)).setMimeType('image/webp'));
      }
      materials.set(original, material);
    }
    return materials.get(original);
  };

  for (const node of nodes) {
    // Unpainted cubes mark the joints in NASA's file
    const primitives = node.getMesh()?.listPrimitives().filter(primitive => primitive.getMaterial()) ?? [];
    const joint = jointOf(node);
    if (!joint) continue;
    const world = node.getWorldMatrix();
    const normals = normalMatrix(world);
    const lift = joint === 'elevation' ? axisHeight : 0;
    for (const [k, primitive] of primitives.entries()) {
      const [position, normal, uv] = ['POSITION', 'NORMAL', 'TEXCOORD_0'].map(semantic => primitive.getAttribute(semantic));
      const count = position.getCount();
      const [p, n, t] = [new Float32Array(count * 3), new Float32Array(count * 3), new Float32Array(count * 2)];
      for (let i = 0; i < count; i++) {
        const [x, y, z] = apply(world, position.getElement(i, []), 1);
        p.set([(x - axisX) * cos + (z - axisZ) * sin, y - lift, (z - axisZ) * cos - (x - axisX) * sin], i * 3);
        const [nx, ny, nz] = unit(apply(normals, normal.getElement(i, []), 0));
        n.set([nx * cos + nz * sin, ny, nz * cos - nx * sin], i * 3);
        if (uv) t.set(uv.getElement(i, []), i * 2);
      }
      const accessor = (type, array) => out.createAccessor().setType(type).setArray(array).setBuffer(buffer);
      const copy = out.createPrimitive().setMaterial(await materialOf(primitive.getMaterial()))
        .setIndices(accessor('SCALAR', Uint32Array.from(primitive.getIndices().getArray())))
        .setAttribute('POSITION', accessor('VEC3', p)).setAttribute('NORMAL', accessor('VEC3', n)).setAttribute('TEXCOORD_0', accessor('VEC2', t));
      // One node per material: packed positions are unpacked by the node they hang on
      joints[joint].addChild(out.createNode(`${node.getName()}-${k}`).setMesh(out.createMesh().addPrimitive(copy)));
    }
  }

  out.createExtension(EXTTextureWebP).setRequired(true);
  await out.transform(weld(), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12 }));
  out.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  const binary = await io.writeBinary(out);
  writeFileSync(resolve(ROOT, 'public/models', `${name}.glb`), binary);
  console.log(`  ${name}: ${(binary.byteLength / 1024).toFixed(0)} KB, axis ${axisHeight.toFixed(2)} m above the ground`);
}

await MeshoptEncoder.ready;
for (const [name, config] of Object.entries(ANTENNAS)) await convert(name, config);
