/**
 * ride-finish.ts
 *
 * Makes a poster, or one frame of the short film, of what the ride draws: the
 * giant word stands inside the scene, the darkroom gives it the look of a film,
 * and the small lines are printed on top.
 */

import { FILM, type Look } from '../cinema/darkroom';
import { HOOK_ROWS, OVER_IT_ALL, footRow, printAddress, printFoot, printHook, printLine, printOwn, Title, type Print } from '../cinema/lettering';
import { PictureLight } from '../cinema/picture-light';
import { openStage, type Stage } from '../cinema/stage';
import { formatDistance } from '@/lib/distance-words';
import { smoothSteps } from '@/lib/ride/curves';
import { actAt, type ActId } from '@/lib/ride/film';
import type { Telling } from '@/lib/ride/souvenir';
import { SHEETS, type ShareFormat } from '@/lib/share/formats';
import { newPaper, type Ink } from '@/lib/tonight/paper';
import type { RideStage } from './ride-scene';

const BASE: Look = { ...FILM, contrast: 1.12, bloom: 0.1, foot: 0.55, saturation: 1.1 };
/** Land under a whole sky of air needs more contrast than a planet in the black. */
const LOOKS: Record<ActId, Look> = {
  launch: { ...BASE, contrast: 1.28, saturation: 1.18, foot: 0.7 },
  station: { ...BASE, contrast: 1.18, foot: 0.62 },
  moon: { ...BASE, contrast: 1.2, exposure: 0.92, foot: 0.6 },
  saturn: { ...BASE, bloom: 0.16 },
  nebula: { ...BASE, contrast: 1.35, exposure: 0.72, saturation: 1.25, foot: 0.7 },
  home: { ...BASE, bloom: 0.14 },
};

/** What very bright land and clouds lose behind the words. */
const CALM = 4;
/** And everywhere above the clouds of a sunny day, which are more than a screen can show. */
const CALM_CLOUDS = 0.5;
const TITLE_WHITE = 0.95; // among what the ride draws: of the white of a screen
const TITLE_LIGHT = 2.6; // in front of it: in the light of the darkroom

const [DUSK, FULL_DAY] = [0, 0.14]; // sine of the Sun's height
const LONGER_IN_DUSK = 1.8;

/** Over a winter's city, the edge of space needs a longer exposure. */
function lookAt({ director }: RideStage, time: number): Look {
  const { id } = actAt(time);
  if (id !== 'launch') return LOOKS[id];
  const { eye, sun } = director.at(time);
  const dusk = 1 - smoothSteps(eye.dot(sun) / eye.length(), DUSK, FULL_DAY);
  return { ...LOOKS.launch, exposure: LOOKS.launch.exposure * (1 + LONGER_IN_DUSK * dusk * smoothSteps(time, 10, 15)) };
}

export interface RideFrame {
  /** Film time of the ride. */
  time: number;
  /** Seconds that grow from picture to picture. */
  clock: number;
  telling: Telling;
  /** Of the words, 0 to 1. */
  strength: number;
  /** Of the picture, 0 to 1. */
  light: number;
  credit: string | null;
}

export class RideFinish {
  private readonly lab: Stage;
  /** One inside the scene, and one in front of it: each belongs to its own canvas. */
  private readonly inside: Title;
  private readonly front: Title;
  private readonly view: PictureLight;
  private readonly print: Print;
  /** The lines that stay the same during a telling. */
  private readonly lines: { canvas: HTMLCanvasElement; ink: Ink; of: Telling | null };

  /** @param city null to keep it to oneself; @param own the visitor's own words */
  constructor(private readonly ride: RideStage, private readonly format: ShareFormat, font: string, private readonly city: string | null, private readonly own: string) {
    const sheet = SHEETS[format];
    this.print = { font, sheet };
    this.lab = openStage(sheet, font, ride.gl.getPixelRatio());
    this.view = new PictureLight(this.lab.gl, ride.gl.domElement);
    this.inside = new Title(ride.gl, sheet, font, OVER_IT_ALL[format]);
    this.front = new Title(this.lab.gl, sheet, font, OVER_IT_ALL[format]);
    const [canvas, ink] = newPaper(sheet);
    this.lines = { canvas, ink, of: null };
  }

  async draw(ink: Ink, { time, clock, telling, strength, light, credit }: RideFrame): Promise<void> {
    const { ride, lab: { room, sheet: { width, height } }, print } = this;
    const { depth } = telling;
    const isInFront = depth === 'near';
    const title = isInFront ? this.front : this.inside;
    title.write(telling.word);
    await ride.draw(time, clock, isInFront ? undefined : { depth, draw: () => title.draw(TITLE_WHITE, strength) });
    room.expose(() => {
      this.view.draw(light, { all: actAt(time).id === 'launch' ? CALM_CLOUDS : 0, head: isInFront ? CALM * strength : 0, foot: CALM });
      if (isInFront) title.draw(TITLE_LIGHT, strength);
    });
    ink.drawImage(room.develop(lookAt(ride, time), Math.round(clock * 30)), 0, 0, width, height);
    printAddress(ink, credit, print);
    ink.globalAlpha = strength;
    ink.drawImage(this.linesOf(telling), 0, 0);
    printLine(ink, `${formatDistance(ride.director.distanceFromHome(time))} from ${this.city ?? 'home'}`, footRow(1, print), print);
    ink.globalAlpha = 1;
  }

  private linesOf(telling: Telling): HTMLCanvasElement {
    const { lines: { canvas, ink, of }, print, format, own } = this;
    if (of === telling) return canvas;
    this.lines.of = telling;
    ink.clearRect(0, 0, canvas.width, canvas.height);
    printHook(ink, telling.hook, HOOK_ROWS[format], print);
    printFoot(ink, { lines: [telling.line], own: '' }, print);
    printOwn(ink, own, footRow(2, print), print);
    return canvas;
  }

  close(): void {
    this.inside.close();
    this.front.close();
    this.view.close();
    this.lab.close();
  }
}
