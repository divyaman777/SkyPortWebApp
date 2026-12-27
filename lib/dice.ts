/** Chance that can be repeated: the same number always leads to the same choices, so a picture stays as it is while it is looked at. */

export class Dice {
  private state: number;

  constructor(readonly seed: number) {
    this.state = seed >>> 0;
  }

  /** 0 to 1, without 1 (mulberry32). */
  roll(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  }

  pick<T>(choices: readonly T[]): T {
    return choices[Math.floor(this.roll() * choices.length)];
  }

  /** Some of them, in their own order. */
  some<T>(choices: readonly T[], count: number): T[] {
    const left = choices.map((_, k) => k);
    while (left.length > count) left.splice(Math.floor(this.roll() * left.length), 1);
    return left.map(k => choices[k]);
  }

  between(from: number, to: number): number {
    return from + this.roll() * (to - from);
  }
}

/** Two people next to each other get different ones. */
export const newSeed = (): number => crypto.getRandomValues(new Uint32Array(1))[0];
