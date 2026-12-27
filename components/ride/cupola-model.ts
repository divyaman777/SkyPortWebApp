/**
 * The inside of the station's Cupola, built in metres from its real size: 2.95 m
 * across, 1.5 m high, a round window of 80 cm with six others around it.
 * The origin is the middle of the round window, y points up into the station.
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const SIDES = 6;
const SIXTH = Math.PI / 3;
const TAN_30 = Math.tan(Math.PI / 6);
const ROUND_WINDOW = 0.4;
/** From the axis to the middle of an edge of the lower and the upper hexagon, and the height between the two. */
const [LOWER, UPPER, RISE] = [0.52, 1.2, 0.7];
const TOP = 1.5;
const SLOPE = Math.hypot(UPPER - LOWER, RISE);
const THICK = 0.055;
const FRAME = { side: 0.085, bottom: 0.075, top: 0.1, corner: 0.075 };

type Corner = [x: number, y: number];

/** Follows the corners with rounded turns. */
function rounded<T extends THREE.Path>(path: T, corners: Corner[], radius: number): T {
  corners.forEach((corner, i) => {
    const point = new THREE.Vector2(...corner);
    const [before, after] = [corners.at(i - 1)!, corners[(i + 1) % corners.length]].map(next => new THREE.Vector2(...next).sub(point).setLength(radius).add(point));
    if (i === 0) path.moveTo(before.x, before.y);
    else path.lineTo(before.x, before.y);
    path.quadraticCurveTo(point.x, point.y, after.x, after.y);
  });
  path.closePath();
  return path;
}

const halfWidthAt = (height: number): number => THREE.MathUtils.lerp(LOWER, UPPER, height / SLOPE) * TAN_30;

/** The outline of a side window, `inset` metres inside its panel's opening. */
function windowCorners(inset: number): Corner[] {
  const [low, high] = [FRAME.bottom + inset, SLOPE - FRAME.top - inset];
  const slant = (FRAME.side + inset) / Math.cos(Math.atan((halfWidthAt(SLOPE) - halfWidthAt(0)) / SLOPE));
  const [narrow, wide] = [halfWidthAt(low) - slant, halfWidthAt(high) - slant];
  return [[-narrow, low], [narrow, low], [wide, high], [-wide, high]];
}

const extrude = (shape: THREE.Shape, depth: number, bevel: number, curveSegments = 10): THREE.BufferGeometry => (
  new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments })
);

/** From a side panel's own axes (x along the edge, y up its slope, z inwards) to its place. */
function panelPlace(side: number): THREE.Matrix4 {
  const along = new THREE.Vector3(0, 0, 1);
  const upwards = new THREE.Vector3(UPPER - LOWER, RISE, 0).normalize();
  const inwards = new THREE.Vector3().crossVectors(along, upwards);
  return new THREE.Matrix4().makeRotationY(side * SIXTH).multiply(new THREE.Matrix4().makeBasis(along, upwards, inwards).setPosition(LOWER, 0, 0));
}

const onEachSide = (make: () => THREE.BufferGeometry): THREE.BufferGeometry[] => (
  Array.from({ length: SIDES }, (_, side) => make().applyMatrix4(panelPlace(side)))
);

function sidePanel(): THREE.BufferGeometry {
  const [low, high] = [halfWidthAt(0), halfWidthAt(SLOPE)];
  const shape = new THREE.Shape([[-low, 0], [low, 0], [high, SLOPE], [-high, SLOPE]].map(corner => new THREE.Vector2(...corner)));
  shape.holes.push(rounded(new THREE.Path(), windowCorners(0), FRAME.corner));
  return extrude(shape, THICK, 0.008).translate(0, 0, -THICK);
}

/** The clamp that holds the glass, standing out from the panel. */
function sideClamp(): THREE.BufferGeometry {
  const shape = rounded(new THREE.Shape(), windowCorners(-0.036), FRAME.corner + 0.03);
  shape.holes.push(rounded(new THREE.Path(), windowCorners(0.006), FRAME.corner - 0.004));
  return extrude(shape, 0.012, 0.005).translate(0, 0, 0.006);
}

function floorPanel(): THREE.BufferGeometry {
  const corner = LOWER / Math.cos(SIXTH / 2);
  const shape = new THREE.Shape(Array.from({ length: SIDES }, (_, i) => new THREE.Vector2(Math.cos((i + 0.5) * SIXTH), Math.sin((i + 0.5) * SIXTH)).multiplyScalar(corner)));
  shape.holes.push(new THREE.Path().absarc(0, 0, ROUND_WINDOW, 0, Math.PI * 2, true) as THREE.Path);
  return extrude(shape, THICK, 0.008, 64).translate(0, 0, -THICK).rotateX(-Math.PI / 2);
}

function roundClamp(): THREE.BufferGeometry {
  const profile: Corner[] = [[0.394, 0], [0.394, 0.02], [0.4, 0.027], [0.442, 0.027], [0.45, 0.02], [0.45, 0]];
  return new THREE.LatheGeometry(profile.map(corner => new THREE.Vector2(...corner)), 96);
}

/** The bars between two side windows. */
function cornerBars(): THREE.BufferGeometry[] {
  const [low, high] = [LOWER, UPPER].map(apothem => apothem / Math.cos(SIXTH / 2));
  const length = Math.hypot(high - low, RISE);
  return Array.from({ length: SIDES }, (_, i) => new THREE.CapsuleGeometry(0.03, length, 6, 14)
    .rotateZ(-Math.atan2(high - low, RISE))
    .translate((low + high) / 2, RISE / 2, 0)
    .rotateY((i + 0.5) * SIXTH));
}

/** The wall above the windows, with a step where it meets them. */
function upperWall(): THREE.BufferGeometry {
  const [edge, wall] = [UPPER / Math.cos(SIXTH / 2), 1.36];
  const profile: Corner[] = [[edge + 0.03, RISE - 0.05], [edge - 0.045, RISE - 0.005], [edge - 0.05, RISE + 0.05], [edge, RISE + 0.07], [wall, RISE + 0.12], [wall, TOP]];
  return new THREE.LatheGeometry(profile.map(corner => new THREE.Vector2(...corner)), SIDES, Math.PI / 6 + Math.PI / 2).toNonIndexed();
}

/** Bolt heads: around the round window and along the clamps of the others. */
function boltPlaces(): THREE.Matrix4[] {
  const places: THREE.Matrix4[] = [];
  const count = 30;
  for (let i = 0; i < count; i++) {
    const angle = ((i + 0.5) / count) * Math.PI * 2;
    places.push(new THREE.Matrix4().makeTranslation(Math.cos(angle) * 0.421, 0.028, Math.sin(angle) * 0.421));
  }
  const outline = rounded(new THREE.Path(), windowCorners(-0.016), FRAME.corner + 0.014).getSpacedPoints(26).slice(1);
  const upright = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  for (let side = 0; side < SIDES; side++) {
    for (const { x, y } of outline) {
      places.push(panelPlace(side).multiply(new THREE.Matrix4().makeTranslation(x, y, 0.024)).multiply(upright));
    }
  }
  return places;
}

/** The handles above three of the windows, and the cranks that open and close the shutters. */
function handles(): THREE.BufferGeometry[] {
  return [0, 2, 4].map(side => {
    const bow = new THREE.CatmullRomCurve3([[-0.24, 0], [-0.235, 0.055], [-0.19, 0.075], [0.19, 0.075], [0.235, 0.055], [0.24, 0]].map(([x, z]) => new THREE.Vector3(x, SLOPE - 0.035, z)));
    return new THREE.TubeGeometry(bow, 48, 0.011, 10).applyMatrix4(panelPlace(side));
  });
}

function knobs(): THREE.BufferGeometry[] {
  return onEachSide(() => {
    const x = halfWidthAt(0.12) - 0.035;
    const stem = new THREE.CylinderGeometry(0.013, 0.016, 0.045, 18).rotateX(Math.PI / 2).translate(x, 0.12, 0.024);
    const grip = new THREE.CylinderGeometry(0.03, 0.028, 0.02, 10).rotateX(Math.PI / 2).translate(x, 0.12, 0.052);
    return mergeGeometries([stem, grip])!;
  });
}

function panes(): THREE.BufferGeometry[] {
  const side = onEachSide(() => new THREE.ShapeGeometry(rounded(new THREE.Shape(), windowCorners(-0.01), FRAME.corner)).translate(0, 0, -0.02));
  return [new THREE.CircleGeometry(ROUND_WINDOW + 0.01, 64).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...side];
}

const plain = (geometry: THREE.BufferGeometry): THREE.BufferGeometry => (geometry.index ? geometry.toNonIndexed() : geometry);
const merge = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(parts.map(part => {
  const flat = plain(part);
  for (const name of Object.keys(flat.attributes)) if (!['position', 'normal', 'uv'].includes(name)) flat.deleteAttribute(name);
  return flat;
}))!;

export interface CupolaModel { root: THREE.Group; glass: THREE.ShaderMaterial; dispose: () => void }

const GLASS_VERTEX = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vToEye;
  varying vec3 vPlace;
  void main() {
    vNormal = normal;
    vPlace = position;
    vToEye = cameraPosition - position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/** Four panes thick: a mirror at a flat angle, and small scratches that light up against the Sun. */
const GLASS_FRAGMENT = /* glsl */ `
  uniform vec3 uSun;
  uniform vec3 uEarthlight;
  varying vec3 vNormal;
  varying vec3 vToEye;
  varying vec3 vPlace;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float scratches(vec2 p) {
    vec2 cell = floor(p);
    float angle = hash(cell) * 6.283;
    vec2 q = fract(p) - 0.5;
    float along = dot(q, vec2(cos(angle), sin(angle)));
    float across = dot(q, vec2(-sin(angle), cos(angle))) + along * along * 0.4;
    return step(0.72, hash(cell + 7.0)) * smoothstep(0.011, 0.0, abs(across)) * smoothstep(0.42, 0.1, abs(along));
  }
  void main() {
    vec3 toEye = normalize(vToEye);
    float facing = abs(dot(normalize(vNormal), toEye));
    float mirror = 0.03 + 0.5 * pow(1.0 - facing, 5.0);
    float towardsSun = max(0.0, dot(-toEye, uSun));
    float marks = scratches(vPlace.xz * 17.0) + scratches(vPlace.zx * 31.0 + 4.0);
    vec3 light = uEarthlight * mirror * 0.35 + vec3(1.0, 0.95, 0.88) * marks * (0.004 + 0.4 * pow(towardsSun, 14.0));
    gl_FragColor = vec4(light, mirror * 0.4);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createCupola(): CupolaModel {
  const metal = new THREE.MeshStandardMaterial({ color: '#b9b6ac', roughness: 0.52, metalness: 0.18, side: THREE.DoubleSide });
  const clamp = new THREE.MeshStandardMaterial({ color: '#8f9094', roughness: 0.36, metalness: 0.62 });
  const steel = new THREE.MeshStandardMaterial({ color: '#c9c9c9', roughness: 0.28, metalness: 0.9 });
  const blue = new THREE.MeshStandardMaterial({ color: '#3a6fc0', roughness: 0.45, metalness: 0.15 });
  const black = new THREE.MeshStandardMaterial({ color: '#17181a', roughness: 0.6, metalness: 0.1 });
  const glass = new THREE.ShaderMaterial({
    vertexShader: GLASS_VERTEX, fragmentShader: GLASS_FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uSun: { value: new THREE.Vector3(0, 1, 0) }, uEarthlight: { value: new THREE.Color(0.5, 0.7, 1) } },
  });

  const root = new THREE.Group();
  const add = (parts: THREE.BufferGeometry[], material: THREE.Material) => {
    const mesh = new THREE.Mesh(merge(parts), material);
    mesh.castShadow = mesh.receiveShadow = material !== glass;
    mesh.frustumCulled = false;
    root.add(mesh);
  };
  add([floorPanel(), ...onEachSide(sidePanel), ...cornerBars(), upperWall()], metal);
  add([roundClamp(), ...onEachSide(sideClamp)], clamp);
  add(handles(), blue);
  add(knobs(), black);
  add([new THREE.CircleGeometry(1.6, 24).rotateX(Math.PI / 2).translate(0, TOP, 0)], black);
  add(panes(), glass);

  const places = boltPlaces();
  const bolts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0062, 0.0068, 0.007, 6), steel, places.length);
  places.forEach((place, i) => bolts.setMatrixAt(i, place));
  bolts.receiveShadow = true;
  bolts.frustumCulled = false;
  root.add(bolts);

  const dispose = () => {
    root.traverse(part => {
      if (!(part instanceof THREE.Mesh)) return;
      part.geometry.dispose();
      (part.material as THREE.Material).dispose();
    });
    bolts.dispose();
  };
  return { root, glass, dispose };
}
