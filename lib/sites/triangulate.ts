/**
 * Few triangles where the ground is flat and many where it is not: a grid of
 * heights as right-angled triangles that are halved until none of them is off by
 * more than about `maxError` (Evans, Kirkpatrick and Townsend 1997).
 */

export interface Triangulation {
  /** Which point of the grid each vertex is. */
  points: Uint32Array;
  /** Three vertices for each triangle, counter-clockwise from above when rows run south. */
  triangles: Uint32Array;
}

/** `side` is the number of points along each edge: a power of two, plus one. */
export function triangulate(heights: Float32Array, side: number, maxError: number): Triangulation {
  const errors = errorsOf(heights, side);
  const vertexOf = new Uint32Array(side * side);
  const [points, triangles]: [number[], number[]] = [[], []];
  const vertex = (x: number, y: number): number => {
    const point = y * side + x;
    if (vertexOf[point] === 0) vertexOf[point] = points.push(point);
    return vertexOf[point] - 1;
  };
  const split = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number): void => {
    const [mx, my] = [(ax + bx) >> 1, (ay + by) >> 1];
    if (Math.abs(ax - cx) + Math.abs(ay - cy) > 1 && errors[my * side + mx] > maxError) {
      split(cx, cy, ax, ay, mx, my);
      split(bx, by, cx, cy, mx, my);
    } else {
      triangles.push(vertex(ax, ay), vertex(bx, by), vertex(cx, cy));
    }
  };
  const last = side - 1;
  split(0, 0, last, last, last, 0);
  split(last, last, 0, 0, 0, last);
  return { points: Uint32Array.from(points), triangles: Uint32Array.from(triangles) };
}

/** For the middle of every possible long edge: the most that leaving it out, and everything below it, would be off. */
function errorsOf(heights: Float32Array, side: number): Float32Array {
  const errors = new Float32Array(side * side);
  const last = side - 1;
  const count = last * last * 2 - 2;
  const smallest = count - last * last;
  for (let i = count - 1; i >= 0; i--) {
    // The number of a triangle spells out the halvings that lead to it
    let id = i + 2;
    let [ax, ay, bx, by, cx, cy] = id & 1 ? [last, last, 0, 0, 0, last] : [0, 0, last, last, last, 0];
    while ((id >>= 1) > 1) {
      const [mx, my] = [(ax + bx) >> 1, (ay + by) >> 1];
      if (id & 1) [bx, by, ax, ay] = [ax, ay, cx, cy];
      else [ax, ay, bx, by] = [bx, by, cx, cy];
      [cx, cy] = [mx, my];
    }
    const [mx, my] = [(ax + bx) >> 1, (ay + by) >> 1];
    const middle = my * side + mx;
    let error = Math.abs((heights[ay * side + ax] + heights[by * side + bx]) / 2 - heights[middle]);
    if (i < smallest) {
      error = Math.max(error, errors[((ay + cy) >> 1) * side + ((ax + cx) >> 1)], errors[((by + cy) >> 1) * side + ((bx + cx) >> 1)]);
    }
    errors[middle] = Math.max(errors[middle], error);
  }
  return errors;
}
