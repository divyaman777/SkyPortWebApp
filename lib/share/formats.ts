/** Sizes of what can be shared, and which part of them stays free for the buttons of the apps. */

export type ShareFormat = 'story' | 'post';

export interface Sheet {
  width: number;
  height: number;
  /** Rows between which words may stand: Instagram, WhatsApp and TikTok cover the rest of a story. */
  top: number;
  bottom: number;
  side: number;
}

export const SHEETS: Record<ShareFormat, Sheet> = {
  story: { width: 1080, height: 1920, top: 268, bottom: 1580, side: 76 },
  post: { width: 1080, height: 1350, top: 76, bottom: 1274, side: 76 },
};

/** The typeface of the posters (app/layout.tsx), with the device's own for scripts that it does not have. */
function posterFont(): string {
  const name = typeof document === 'undefined' ? '' : getComputedStyle(document.body).getPropertyValue('--font-jost').trim();
  return name ? `${name}, sans-serif` : 'sans-serif';
}

/** Letters that make the browser fetch both of its files: names of cities need the second one. */
const SAMPLE = 'Aő';

/** A canvas draws with a fallback, without a word, when a typeface has not loaded yet. */
export async function loadPosterFont(): Promise<string> {
  const font = posterFont();
  await Promise.all([300, 400, 500].map(weight => document.fonts.load(`${weight} 40px ${font}`, SAMPLE))).catch(() => {});
  return font;
}

/** Breaks a text into lines that fit. */
export function wrapWords(context: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const longer = line ? `${line} ${word}` : word;
    if (line && context.measureText(longer).width > width) {
      lines.push(line);
      line = word;
    } else {
      line = longer;
    }
  }
  return line ? [...lines, line] : lines;
}

export const SITE_NAME = 'skyport.space';
