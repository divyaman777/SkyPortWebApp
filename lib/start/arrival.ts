/**
 * arrival.ts
 *
 * How someone comes to the site. It must be known before anything is drawn, or
 * a returning visitor would see the start page flash by, so the answer is worked
 * out by a script in the document's head and left on the <html> element.
 */

import { SHARED_VIEW_PARAMS } from '@/lib/share-params';

export type Arrival =
  | 'first' // sees the start page
  | 'again' // has been past it before: straight to the globe
  | 'link'; // came for something in particular: straight to that

export const VISITED_KEY = 'skyport_visited';
/** Added to the address, this shows the start page to anyone. */
export const START_PAGE_HASH = '#start';

/** Runs as text in the document's head, so it must not use anything from outside. */
export function arrivalOf(query: string, hash: string, hasVisited: boolean, startPageHash: string, linkParams: readonly string[]): Arrival {
  if (hash === startPageHash) return 'first';
  const params = new URLSearchParams(query);
  if (linkParams.some(name => params.has(name))) return 'link';
  return hasVisited ? 'again' : 'first';
}

export const ARRIVAL_SCRIPT = `(function () {
  var hasVisited = false;
  try { hasVisited = !!localStorage.getItem(${JSON.stringify(VISITED_KEY)}); } catch (e) {}
  document.documentElement.dataset.arrival = (${arrivalOf.toString()})(
    location.search, location.hash, hasVisited, ${JSON.stringify(START_PAGE_HASH)}, ${JSON.stringify(SHARED_VIEW_PARAMS)});
})();`;
