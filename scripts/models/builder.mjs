/** Building blocks for spacecraft without a public 3D model. Metres; colours are linear light. */

import * as THREE from 'three';

export const WHITE = [0.8, 0.79, 0.76];
export const GREY = [0.42, 0.42, 0.42];
export const DARK = [0.045, 0.045, 0.05];
export const SILVER = [0.72, 0.73, 0.75];
export const GOLD = [0.8, 0.53, 0.17];
export const CELLS = [0.02, 0.032, 0.085];
export const COPPER = [0.62, 0.33, 0.13];

/** Collects parts; every add() is one shape with a surface and a colour. */
export class Builder {
  parts = [];

  add(geometry, surface, colour, { at = [0, 0, 0], turn = [0, 0, 0], hinge = -1 } = {}) {
    const placed = geometry.clone().applyMatrix4(
      new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(1, 1, 1)));
    const count = placed.attributes.position.count;
    this.parts.push({
      name: surface,
      surface,
      colour,
      hinge,
      positions: Float32Array.from(placed.attributes.position.array),
      normals: Float32Array.from(placed.attributes.normal.array),
      indices: placed.index ? Uint32Array.from(placed.index.array) : Uint32Array.from({ length: count }, (_, i) => i),
    });
    return this;
  }

  box([x, y, z], surface, colour, options) {
    return this.add(new THREE.BoxGeometry(x, y, z), surface, colour, options);
  }

  /** A cylinder or cone along an axis. */
  tube(radius, length, surface, colour, { axis = 'x', endRadius = radius, sides = 40, ...options } = {}) {
    const geometry = new THREE.CylinderGeometry(endRadius, radius, length, sides);
    if (axis === 'x') geometry.rotateZ(-Math.PI / 2);
    if (axis === 'z') geometry.rotateX(Math.PI / 2);
    return this.add(geometry, surface, colour, options);
  }

  /** A body of revolution about X from [x, radius] pairs. */
  lathe(profile, surface, colour, { sides = 56, ...options } = {}) {
    const points = [];
    // Repeat each corner so that edges stay crisp
    profile.forEach(([x, r], i) => { points.push(new THREE.Vector2(r, x)); if (i && i < profile.length - 1) points.push(new THREE.Vector2(r, x)); });
    const segments = [];
    for (let i = 0; i < points.length; i += 2) segments.push(new THREE.LatheGeometry([points[i], points[i + 1]], sides));
    for (const segment of segments) this.add(segment.rotateZ(-Math.PI / 2), surface, colour, options);
    return this;
  }

  /** A straight rod between two points. */
  rod(from, to, radius, surface, colour, { hinge = -1, sides = 8 } = {}) {
    const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
    const direction = b.clone().sub(a);
    const geometry = new THREE.CylinderGeometry(radius, radius, direction.length(), sides);
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()));
    return this.add(geometry, surface, colour, { at: a.add(b).multiplyScalar(0.5).toArray(), hinge });
  }

  /** A parabolic dish with its feed, looking along +Y before `turn`. */
  dish(radius, { at, turn = [0, 0, 0], colour = WHITE }) {
    const depth = radius * 0.35;
    const curve = Array.from({ length: 9 }, (_, i) => new THREE.Vector2((radius * i) / 8, depth * (i / 8) ** 2));
    const move = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn));
    const place = offset => new THREE.Vector3(0, offset, 0).applyMatrix4(move).add(new THREE.Vector3(...at)).toArray();
    this.add(new THREE.LatheGeometry(curve, 36), 'paint', colour, { at, turn });
    this.add(new THREE.CylinderGeometry(radius * 0.07, radius * 0.12, radius * 0.3, 14), 'metal', SILVER, { at: place(radius * 0.75), turn });
    for (let i = 0; i < 3; i++) {
      const angle = (i * 2 * Math.PI) / 3;
      const rim = new THREE.Vector3(Math.cos(angle) * radius * 0.85, depth * 0.72, Math.sin(angle) * radius * 0.85).applyMatrix4(move).add(new THREE.Vector3(...at));
      this.rod(rim.toArray(), place(radius * 0.8), radius * 0.018, 'metal', SILVER);
    }
    return this;
  }

  /**
   * A solar wing lying flat (+Y sunward), made of separate panels.
   * `along` is the axis it stretches out on, from `from` to `to`.
   */
  wing({ along, from, to, width, panels, hinge, centre = 0, colour = CELLS, back = GREY, thickness = 0.03, height = 0 }) {
    const length = Math.abs(to - from) / panels;
    const sign = Math.sign(to - from);
    const gap = Math.min(0.06, length * 0.04);
    for (let i = 0; i < panels; i++) {
      const middle = from + sign * length * (i + 0.5);
      const size = along === 'z' ? [width, thickness, length - gap] : [length - gap, thickness, width];
      const at = y => (along === 'z' ? [centre, height + y, middle] : [middle, height + y, centre]);
      this.box(size, 'paint', back, { at: at(0), hinge });
      this.box([size[0] * 0.97, 0.012, size[2] * 0.97], 'cells', colour, { at: at(thickness / 2 + 0.012), hinge });
    }
    const [end, start] = [to, from];
    const line = (offset, radius) => {
      const point = p => (along === 'z' ? [centre + offset, height - thickness, p] : [p, height - thickness, centre + offset]);
      this.rod(point(start), point(end), radius, 'metal', SILVER, { hinge });
    };
    line(0, thickness * 1.1);
    return this;
  }
}
