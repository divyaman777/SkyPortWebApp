/** The sounds of a rocket, drawn from chance: for the film as it plays, and for the video that is shared (scripts/build-ride-music.mjs). */

/** Fills the samples. */
export type Maker = (samples: Float32Array, rate: number, random: () => number) => void;

/** Deep and even. */
export const roar: Maker = (samples, _, random) => {
  let level = 0;
  for (let k = 0; k < samples.length; k++) {
    level = level * 0.985 + (random() * 2 - 1) * 0.12;
    samples[k] = level;
  }
};

/** Many small shock waves: a jump up, then a slower fall. That is what crackles. */
export const crackle: Maker = (samples, rate, random) => {
  let pressure = 0;
  for (let k = 0; k < samples.length; k++) {
    if (random() < 320 / rate) pressure += random() ** 5 * 1.6;
    pressure *= 0.972;
    samples[k] = pressure - 0.045 + (random() * 2 - 1) * 0.02;
  }
};

export const hiss: Maker = (samples, _, random) => { for (let k = 0; k < samples.length; k++) samples[k] = (random() * 2 - 1) * 0.5; };

/** The two bangs of something that is slower than sound again: its nose and its tail. */
export const booms: Maker = (samples, rate, random) => {
  for (const [at, strength] of [[0, 1], [0.21, 0.85]] as const) {
    const from = Math.floor(at * rate);
    for (let k = from; k < samples.length; k++) {
      const age = (k - from) / rate;
      samples[k] += strength * (Math.sin(2 * Math.PI * 34 * age) * Math.exp(-age * 9) + (random() * 2 - 1) * 0.5 * Math.exp(-age * 38));
    }
  }
};
