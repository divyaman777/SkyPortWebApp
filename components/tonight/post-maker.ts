/**
 * post-maker.ts
 *
 * Makes the posters and films of "My sky tonight". A film is one single shot
 * that comes to rest on the poster, so both are made by the same few lines.
 */

import { HOOK_ROWS, printAddress, printFoot, printHook, Title } from '@/components/cinema/lettering';
import { openStage, type Stage } from '@/components/cinema/stage';
import { Dice } from '@/lib/dice';
import { smoothSteps } from '@/lib/ride/curves';
import { SHEETS, type ShareFormat } from '@/lib/share/formats';
import type { MovieScript } from '@/lib/share/movie';
import { fetchMusic } from '@/lib/share/music';
import { newPaper, type Ink } from '@/lib/tonight/paper';
import { wordsFor, type Post, type Tonight } from '@/lib/tonight/tonight';
import { getView } from '@/lib/view-store';
import { ARRIVAL, openTake, TONIGHT_FILM_SECONDS, type Take } from './takes';

export { TONIGHT_FILM_SECONDS };

const WEAK_DEVICE_SCALE = 2 / 3;

// Seconds of a film
const [HOOK_FROM, HOOK_UNTIL] = [0.3, 1.1];
const [WORD_FROM, WORD_UNTIL] = [ARRIVAL - 0.9, ARRIVAL + 0.7];
const [LINES_FROM, LINES_UNTIL] = [ARRIVAL + 0.7, ARRIVAL + 1.7];
/** So far below its place the word begins, as a share of the picture's height. */
const RISE = 0.11;

/** For somebody's birthday the years run back to the one in which the light set out. */
const [YEARS_FROM, YEARS_UNTIL] = [1.6, ARRIVAL];

class Production {
  private readonly title: Title;
  private readonly foot: HTMLCanvasElement;
  private readonly head: HTMLCanvasElement;
  private readonly word: string;

  constructor(private readonly stage: Stage, private readonly take: Take, private readonly tonight: Tonight, private readonly post: Post, format: ShareFormat) {
    const { gl, sheet, font } = stage;
    const words = wordsFor(tonight, post);
    const layer = (print: (ink: Ink) => void): HTMLCanvasElement => {
      const [canvas, ink] = newPaper(sheet);
      print(ink);
      return canvas;
    };
    this.word = words.word;
    this.title = new Title(gl, sheet, font, take.title);
    this.head = layer(ink => {
      printHook(ink, words.hook, HOOK_ROWS[format], { font, sheet });
      printAddress(ink, null, { font, sheet });
    });
    this.foot = layer(ink => printFoot(ink, words, { font, sheet }));
  }

  private wordAt(seconds: number): string {
    const { evening } = this.post;
    if (evening.kind !== 'birth-star') return this.word;
    const now = this.tonight.now.getUTCFullYear();
    return String(Math.round(now + (evening.leftIn - now) * smoothSteps(seconds, YEARS_FROM, YEARS_UNTIL)));
  }

  private titleStrength(seconds: number): number {
    return this.post.evening.kind === 'birth-star' ? smoothSteps(seconds, HOOK_FROM, HOOK_UNTIL) : smoothSteps(seconds, WORD_FROM, WORD_UNTIL);
  }

  draw(ink: Ink, seconds: number): void {
    const { stage: { room, sheet }, take } = this;
    const strength = this.titleStrength(seconds);
    this.title.write(this.wordAt(seconds));
    room.expose(() => take.expose(seconds, () => this.title.draw(take.title.power, strength, take.rises ? RISE * (strength - 1) : 0)));
    ink.drawImage(room.develop(take.look, Math.round(seconds * 30)), 0, 0, sheet.width, sheet.height);
    ink.globalAlpha = smoothSteps(seconds, HOOK_FROM, HOOK_UNTIL);
    ink.drawImage(this.head, 0, 0);
    ink.globalAlpha = smoothSteps(seconds, LINES_FROM, LINES_UNTIL);
    ink.drawImage(this.foot, 0, 0);
    ink.globalAlpha = 1;
  }

  close(): void {
    this.title.close();
    this.take.close();
    this.stage.close();
  }
}

async function openProduction(tonight: Tonight, post: Post, format: ShareFormat): Promise<Production> {
  const stage = openStage(SHEETS[format], tonight.font, getView().quality === 'high' ? 1 : WEAK_DEVICE_SCALE);
  try {
    const take = await openTake({ stage, tonight, post, format, dice: new Dice(post.seed) });
    if (!take) throw new Error(`There is nothing to film for ${post.evening.kind}`);
    return new Production(stage, take, tonight, post, format);
  } catch (err) {
    stage.close();
    throw err;
  }
}

export async function paintPost(tonight: Tonight, post: Post, format: ShareFormat): Promise<HTMLCanvasElement> {
  const [canvas, ink] = newPaper(SHEETS[format], { alpha: false });
  const production = await openProduction(tonight, post, format);
  try {
    production.draw(ink, TONIGHT_FILM_SECONDS);
  } finally {
    production.close();
  }
  return canvas;
}

export async function filmPost(tonight: Tonight, post: Post, format: ShareFormat): Promise<MovieScript> {
  const [sound, production] = await Promise.all([fetchMusic('/audio/tonight.m4a'), openProduction(tonight, post, format)]);
  return { seconds: TONIGHT_FILM_SECONDS, sound, drawFrame: (ink, seconds) => production.draw(ink, seconds), close: () => production.close() };
}
