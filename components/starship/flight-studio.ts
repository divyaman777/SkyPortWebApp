/** Posters and the short film of the Starship flight, drawn by the scene that is open already. */

import type * as THREE from 'three';
import { Dice } from '@/lib/dice';
import { loadPosterFont, SHEETS, type ShareFormat } from '@/lib/share/formats';
import type { MovieScript } from '@/lib/share/movie';
import { fetchMusic } from '@/lib/share/music';
import { cutAt, CUTS, dealTelling, MOMENTS, readings, SHORT_FILM_SECONDS, type PosterPose, type Telling } from '@/lib/starship/souvenir';
import { newPaper, type Ink } from '@/lib/tonight/paper';
import { FILM, type Look } from '../cinema/darkroom';
import { footRow, HOOK_ROWS, OVER_IT_ALL, printAddress, printHook, printLine, printOwn, Title, type Print } from '../cinema/lettering';
import { PictureLight } from '../cinema/picture-light';
import { openStage, type Stage } from '../cinema/stage';
import { stageCamera, stageFrame } from './stage-frame';
import type { GiantWord, StarshipStage } from './starship-scene';

const LOOK: Look = { ...FILM, contrast: 1.14, saturation: 1.12, bloom: 0.1, foot: 0.6 };
/** On the site the word stands in daylight. */
const TITLE_WHITE = { space: 0.95, site: 2.2 };
/** Daylight pictures get this much more light in the darkroom. */
const MORE_LIGHT_ON_SITE = 1.22;
/** What very bright parts lose behind the words at the foot: white clouds a lot, fire and smoke on the site only a little. */
const CALM = { space: { all: 0.15, head: 0, foot: 3, pale: 1 }, site: { all: 0.15, head: 0, foot: 0.7 } };
/** Metres from the rocket to the giant word: past the tower, too. */
const BEHIND_ROCKET = 60;
const CREDIT = 'Simulation. Land: USDA NAIP, EOX, Copernicus Sentinel';

interface Frame { time: number; clock: number; pose: PosterPose; telling: Telling; strength: number; light: number }

class FlightFinish {
  private readonly lab: Stage;
  private readonly title: Title;
  private readonly view: PictureLight;
  private readonly print: Print;

  constructor(private readonly stage: StarshipStage, private readonly format: ShareFormat, font: string, private readonly own: string) {
    const sheet = SHEETS[format];
    this.print = { font, sheet };
    this.lab = openStage(sheet, font, stage.gl.getPixelRatio());
    this.view = new PictureLight(this.lab.gl, stage.gl.domElement);
    this.title = new Title(stage.gl, sheet, font, OVER_IT_ALL[format], true);
  }

  async draw(ink: Ink, { time, clock, pose, telling, strength, light }: Frame): Promise<void> {
    const { stage, title, lab: { room, sheet: { width, height } }, print, format, own } = this;
    title.write(telling.word);
    const word: GiantWord = {
      draw: () => title.draw(TITLE_WHITE.space, strength),
      drawOnSite: solid => {
        const { eye, target } = stageFrame.shot!;
        title.drawAt(eye.distanceTo(target) + BEHIND_ROCKET, stageCamera, solid, TITLE_WHITE.site, strength);
      },
    };
    const shot = await stage.draw(time, clock, { pose, word });
    room.expose(() => this.view.draw(shot.isOnSite ? light * MORE_LIGHT_ON_SITE : light, shot.isOnSite ? CALM.site : CALM.space, shot.isOnSite));
    ink.drawImage(room.develop(LOOK, Math.round(clock * 30)), 0, 0, width, height);
    printAddress(ink, CREDIT, print);
    ink.globalAlpha = strength;
    printHook(ink, telling.hook, HOOK_ROWS[format], print);
    printLine(ink, telling.line, footRow(0, print), print);
    printLine(ink, readings(shot), footRow(1, print), print);
    printOwn(ink, own, footRow(2, print), print);
    ink.globalAlpha = 1;
  }

  close(): void {
    this.title.close();
    this.view.close();
    this.lab.close();
  }
}

export interface PosterOrder { time: number; pose: PosterPose; telling: Telling; own: string }

/** Two pictures: the first one lets everything that fades find its place. */
const SETTLE_SECONDS = 2;

export async function photographFlight(stage: StarshipStage, { time, pose, telling, own }: PosterOrder, format: ShareFormat): Promise<HTMLCanvasElement> {
  const [canvas, ink] = newPaper(SHEETS[format], { alpha: false });
  const finish = new FlightFinish(stage, format, await loadPosterFont(), own);
  try {
    await stage.draw(time, 0, { pose });
    await finish.draw(ink, { time, pose, telling, clock: SETTLE_SECONDS, strength: 1, light: 1 });
  } finally {
    finish.close();
  }
  return canvas;
}

const [FADE_IN, FADE_OUT] = [0.3, 0.25]; // seconds of the words in each cut
const BUILD_AHEAD = 0.5;

export async function filmFlight(stage: StarshipStage, { seed, own }: { seed: number; own: string }, format: ShareFormat): Promise<MovieScript> {
  const dice = new Dice(seed);
  const tellings = new Map(MOMENTS.map(moment => [moment.id, dealTelling(moment, dice)]));
  const [font, sound] = await Promise.all([loadPosterFont(), fetchMusic('/audio/starship-short.m4a'), ...CUTS.map(({ from, pose }) => stage.prepare(from, pose))]);
  const finish = new FlightFinish(stage, format, font, own);
  return {
    seconds: SHORT_FILM_SECONDS,
    sound,
    drawFrame: async (ink, seconds) => {
      const { cut, inside, time } = cutAt(seconds);
      const ahead = cutAt(seconds + BUILD_AHEAD);
      void stage.prepare(ahead.time, ahead.cut.pose);
      const strength = Math.min(1, inside / FADE_IN, Math.max(0, (cut.seconds - inside) / FADE_OUT));
      // The first picture is what a feed shows before the film runs: it has its words at once
      const isOpening = seconds < FADE_IN;
      const light = Math.min(1, Math.max(0, (SHORT_FILM_SECONDS - seconds) / 0.5));
      await finish.draw(ink, { time, pose: cut.pose, telling: tellings.get(cut.moment)!, clock: SETTLE_SECONDS + seconds, strength: isOpening ? 1 : strength, light });
    },
    close: () => finish.close(),
  };
}
