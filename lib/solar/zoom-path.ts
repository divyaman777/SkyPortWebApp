/**
 * zoom-path.ts
 *
 * A smooth flight between two views of very different scale: out far enough to
 * see both, across, and in again. After van Wijk & Nuij 2003, "Smooth and
 * efficient zooming and panning".
 */

const RHO = 1.4;

export interface ZoomPath {
  /** Length of the flight: even steps along it look evenly fast. */
  length: number;
  /** After the share `k` of the flight: distance still to go, and how much of the scene is in view. */
  at: (k: number) => { remaining: number; width: number };
}

/** One direction of the flight; `across` is exact near its start. */
function oneWay(distance: number, from: number, to: number) {
  const b = (to ** 2 - from ** 2 + RHO ** 4 * distance ** 2) / (2 * from * RHO ** 2 * distance);
  const start = -Math.asinh(b);
  return (s: number) => ({
    across: (from / RHO ** 2) * (Math.cosh(start) * Math.tanh(RHO * s + start) - Math.sinh(start)),
    width: (from * Math.cosh(start)) / Math.cosh(RHO * s + start),
  });
}

/** From a view `from` wide to one `to` wide, whose centres are `distance` apart. */
export function zoomPath(distance: number, from: number, to: number): ZoomPath {
  if (distance < Math.min(from, to) * 1e-3) {
    return {
      length: Math.abs(Math.log(to / from)) / RHO,
      at: k => ({ remaining: distance * (1 - k), width: from * (to / from) ** k }),
    };
  }
  const end = -Math.asinh((to ** 2 - from ** 2 - RHO ** 4 * distance ** 2) / (2 * to * RHO ** 2 * distance));
  const begin = -Math.asinh((to ** 2 - from ** 2 + RHO ** 4 * distance ** 2) / (2 * from * RHO ** 2 * distance));
  const length = (end - begin) / RHO;
  const [there, back] = [oneWay(distance, from, to), oneWay(distance, to, from)];
  return {
    length,
    // The second half is computed from the far end, where every metre counts
    at: k => {
      if (k < 0.5) {
        const { across, width } = there(k * length);
        return { remaining: distance - across, width };
      }
      const { across, width } = back((1 - k) * length);
      return { remaining: across, width };
    },
  };
}
