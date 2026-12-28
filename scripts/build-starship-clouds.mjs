/**
 * Computes the clouds of steam of Starship Flight 16 and writes them to public/data/starship-clouds/.
 *
 *   node scripts/build-starship-clouds.mjs <work-dir> [launch] [booster] [ship] [--light-only]
 *
 * Needs a C++17 compiler (clang++). First cloud/flow.cpp solves how the air moves, with the engines and the wind of
 * the day; then cloud/light.cpp follows the light through each moment. The work folder ends up with 4 GB, and
 * `--light-only` starts from what an earlier run left there. Run build-starship-flight first: the flames follow it.
 * If the linker calls the macOS SDK malformed, name an older one: SDKROOT=/Library/Developer/CommandLineTools/SDKs/MacOSX26.sdk
 */

import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PROGRAMS = join(ROOT, 'scripts/starship/cloud');
const OUT = join(ROOT, 'public/data/starship-clouds');
const CELL = 5; // metres
const QUALITY = 82;

const flags = process.argv.slice(2).filter(word => word.startsWith('--'));
const [work, ...chosen] = process.argv.slice(2).filter(word => !word.startsWith('--'));
const moments = JSON.parse(readFileSync(join(ROOT, 'lib/starship/cloud-times.json'), 'utf8'));
const names = chosen.length ? chosen : Object.keys(moments);
const unknown = names.filter(name => !moments[name]);
if (!work || unknown.length) {
  console.error(unknown.length ? `No such cloud: ${unknown.join(', ')}` : 'node scripts/build-starship-clouds.mjs <work-dir> [launch] [booster] [ship] [--light-only]');
  process.exit(1);
}
mkdirSync(work, { recursive: true });
mkdirSync(OUT, { recursive: true });

// ─── The rocket's path, as a table ───────────────────────────

const flight = JSON.parse(readFileSync(join(ROOT, 'public/data/starship-flight-16.json'), 'utf8'));

/** Same curve as `readTrack` in lib/starship/flight.ts. */
function stateOf(stage, time) {
  const isStacked = time < flight.times.hotStaging;
  const { time: times, at, speed, turn, throttle } = isStacked ? flight.tracks.stack : flight.tracks[stage];
  const i = Math.max(0, Math.min(times.findLastIndex(t => t <= time), times.length - 2));
  const width = times[i + 1] - times[i];
  const s = Math.min(1, Math.max(0, (time - times[i]) / width));
  const [s2, s3] = [s * s, s * s * s];
  const middle = [0, 1, 2].map(k => {
    const [a, b, va, vb] = [at[i * 3 + k], at[i * 3 + 3 + k], speed[i * 3 + k], speed[i * 3 + 3 + k]];
    return a * (2 * s3 - 3 * s2 + 1) + b * (3 * s2 - 2 * s3) + width * (va * (s3 - 2 * s2 + s) + vb * (s3 - s2));
  });
  const [x, y, z, w] = [0, 1, 2, 3].map(k => turn[i * 4 + k] + (turn[i * 4 + 4 + k] - turn[i * 4 + k]) * s);
  const long = Math.hypot(x, y, z, w) ** 2;
  const nose = [(2 * (x * y - w * z)) / long, 1 - (2 * (x * x + z * z)) / long, (2 * (y * z + w * x)) / long];
  const base = middle.map((value, k) => value - nose[k] * flight.balance[stage]);
  const engines = flight.engines[stage].reduce((count, [from, next]) => (time >= from ? next : count), 0);
  const starting = Math.min(1, Math.max(0, (time - flight.times.engineStart) / 2)) * throttle[0];
  const power = time < 0 ? starting : throttle[i] + (throttle[i + 1] - throttle[i]) * s;
  return [...base.map(v => v.toFixed(2)), ...nose.map(v => v.toFixed(4)), engines, (engines ? power : 0).toFixed(3)];
}

const rows = [['booster', -20, 50], ['booster', 355, 395], ['ship', 81_100, 81_135]].flatMap(([stage, from, to]) =>
  Array.from({ length: (to - from) * 4 + 1 }, (_, k) => [stage, (from + k / 4).toFixed(2), ...stateOf(stage, from + k / 4)].join(' ')));
const paths = join(work, 'paths.txt');
writeFileSync(paths, `${rows.join('\n')}\n`);

// ─── Flow, light and pictures ────────────────────────────────

const env = { ...process.env, CREW: String(Math.max(1, availableParallelism() - 2)) };
const run = (program, args) => execFileSync(join(work, program), args.map(String), { stdio: 'inherit', env });
for (const program of ['flow', 'light']) execFileSync('clang++', ['-O3', '-ffast-math', '-mcpu=native', '-std=c++17', '-o', join(work, program), join(PROGRAMS, `${program}.cpp`)], { stdio: 'inherit' });

/** The programs write PGM: three words, the largest value, and the pixels. */
function readPgm(file) {
  const bytes = readFileSync(file);
  const words = [];
  let at = 0;
  while (words.length < 4) {
    const end = bytes.findIndex((byte, k) => k >= at && byte <= 32);
    words.push(bytes.subarray(at, end).toString());
    at = end + 1;
  }
  return { pixels: bytes.subarray(at), width: Number(words[1]), height: Number(words[2]) };
}

for (const name of names) {
  const times = join(work, `${name}.txt`);
  writeFileSync(times, moments[name].join('\n'));
  if (!flags.includes('--light-only')) run('flow', [paths, name, CELL, work, times]);
  let size = 0;
  for (const [k, time] of moments[name].entries()) {
    const file = `${name}-${String(k).padStart(2, '0')}`;
    run('light', [paths, name, join(work, `${file}.raw`), time, join(work, `${file}.pgm`)]);
    const { pixels, width, height } = readPgm(join(work, `${file}.pgm`));
    const picture = await sharp(pixels, { raw: { width, height, channels: 1 } }).webp({ quality: QUALITY, effort: 5 }).toFile(join(OUT, `${file}.webp`));
    size += picture.size;
  }
  console.log(`${name}: ${moments[name].length} moments, ${(size / 1e6).toFixed(2)} MB`);
}
