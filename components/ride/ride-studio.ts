'use client';

/**
 * Photos and the short film of a ride. They are drawn by the scene that is open
 * already, at the size of a story or a post in place of the size of the screen.
 */

import { useCallback, useRef, useState } from 'react';
import { Dice } from '@/lib/dice';
import type { RideFacts } from '@/lib/ride/captions';
import { actAt, cutFilm, shortFilmAt, SHORT_FILM_SECONDS, startOf, type Cut } from '@/lib/ride/film';
import { whenSkyIsOpen } from '@/lib/ride/edge';
import { creditAt, dealWords, EDGE_OF_SPACE, tellingAt, wordsStrength, type Telling } from '@/lib/ride/souvenir';
import { loadPosterFont, SHEETS, type ShareFormat } from '@/lib/share/formats';
import type { MovieScript } from '@/lib/share/movie';
import { fetchMusic } from '@/lib/share/music';
import { newPaper } from '@/lib/tonight/paper';
import { getView } from '@/lib/view-store';
import { OVER_IT_ALL } from '../cinema/lettering';
import { RideFinish } from './ride-finish';
import type { RideStage, StudioSize } from './ride-scene';

const WEAK_DEVICE_RATIO = 2 / 3;

/** Asks the scene for another size, and answers once it has it. */
export function useStudio() {
  const [studio, setStudio] = useState<StudioSize | null>(null);
  const latest = useRef<RideStage | null>(null);
  const waiting = useRef<{ size: StudioSize; resolve: (stage: RideStage) => void } | null>(null);

  const onStage = useCallback((stage: RideStage) => {
    latest.current = stage;
    const wish = waiting.current;
    if (!wish || wish.size.width !== stage.width || wish.size.height !== stage.height) return;
    waiting.current = null;
    wish.resolve(stage);
  }, []);

  const openStage = useCallback((format: ShareFormat): Promise<RideStage> => {
    const { width, height } = SHEETS[format];
    const stage = latest.current;
    if (stage?.width === width && stage.height === height) return Promise.resolve(stage);
    const size = { width, height, pixelRatio: getView().quality === 'high' ? 1 : WEAK_DEVICE_RATIO };
    setStudio(size);
    return new Promise(resolve => { waiting.current = { size, resolve }; });
  }, []);

  const closeStage = useCallback(() => setStudio(null), []);
  return { studio, onStage, openStage, closeStage };
}

export interface SouvenirOrder {
  facts: RideFacts;
  /** Null to keep it to oneself. */
  city: string | null;
  /** The visitor's own words. */
  own: string;
  /** Decides which words and which stretches of the ride are dealt. */
  seed: number;
}

/** Long enough for everything that fades in when it has loaded. */
const SETTLE_SECONDS = 2;

/** Of the picture, between the word "Space" and the edge of the Earth. */
const ROOM_BELOW_WORD = [0.02, 0.09] as const;

/** Our own moments are the same for all cities, but for the edge of space: it opens when Earth has sunk below the word. */
function posedTime({ director, width, height }: RideStage, format: ShareFormat, time: number, dice: Dice): number {
  if (time < EDGE_OF_SPACE || actAt(time).id !== 'launch') return time;
  return whenSkyIsOpen(director, width / height, OVER_IT_ALL[format].foot / SHEETS[format].height + dice.between(...ROOM_BELOW_WORD), time);
}

/** @param isPosed for one of our own moments. In any other view a world may stand before the word, so it comes to the front */
export async function photographRide(stage: RideStage, { facts, city, own, seed }: SouvenirOrder, format: ShareFormat, { time: wished, isPosed }: { time: number; isPosed: boolean }): Promise<HTMLCanvasElement> {
  const [canvas, ink] = newPaper(SHEETS[format], { alpha: false });
  const dice = new Dice(seed);
  const tellings = dealWords(facts, city, dice);
  const time = isPosed ? posedTime(stage, format, wished, dice) : wished;
  const dealt = tellingAt(tellings, time);
  const telling: Telling = isPosed ? dealt : { ...dealt, depth: 'near' };
  const finish = new RideFinish(stage, format, await loadPosterFont(), city, own);
  try {
    await stage.draw(time, 0);
    await finish.draw(ink, { time, clock: SETTLE_SECONDS, telling, strength: 1, light: 1, credit: creditAt(time, false) });
  } finally {
    finish.close();
  }
  return canvas;
}

// Seconds of the short film
const LAND_STEP = 0.1;
const BUILD_AHEAD = 0.6;

const momentsOverLand = (cuts: Cut[]): number[] =>
  Array.from({ length: Math.floor(SHORT_FILM_SECONDS / LAND_STEP) }, (_, k) => shortFilmAt(cuts, k * LAND_STEP).time).filter(time => time < startOf('saturn'));

export async function filmRide(stage: RideStage, { facts, city, own, seed }: SouvenirOrder, format: ShareFormat): Promise<MovieScript> {
  const dice = new Dice(seed);
  const [cuts, tellings] = [cutFilm(dice), dealWords(facts, city, dice)];
  void stage.fetch(momentsOverLand(cuts));
  const [font, sound] = await Promise.all([loadPosterFont(), fetchMusic('/audio/ride-short.m4a'), stage.draw(shortFilmAt(cuts, 0).time, 0)]);
  const finish = new RideFinish(stage, format, font, city, own);
  return {
    seconds: SHORT_FILM_SECONDS,
    sound,
    drawFrame: async (ink, seconds) => {
      const { time, light } = shortFilmAt(cuts, seconds);
      void stage.prepare(shortFilmAt(cuts, seconds + BUILD_AHEAD).time);
      await finish.draw(ink, {
        time, light, clock: SETTLE_SECONDS + seconds, telling: tellingAt(tellings, time), strength: wordsStrength(tellings, cuts, seconds), credit: creditAt(time, sound !== null),
      });
    },
    close: () => finish.close(),
  };
}
