/** Whether the app has the size of a phone: narrow, or held sideways. Tablets and computers keep the layout with bars and panels. */

import { useSyncExternalStore } from 'react';

/** The `phone:` variant in app/globals.css says the same. */
export const PHONE_QUERY = '(max-width: 767px), (pointer: coarse) and (max-height: 500px) and (max-width: 1000px)';

let query: MediaQueryList | null = null;
const phoneQuery = (): MediaQueryList => (query ??= window.matchMedia(PHONE_QUERY));

export const isPhone = (): boolean => typeof window !== 'undefined' && phoneQuery().matches;

function subscribe(listener: () => void): () => void {
  phoneQuery().addEventListener('change', listener);
  return () => phoneQuery().removeEventListener('change', listener);
}

export const usePhone = (): boolean => useSyncExternalStore(subscribe, isPhone, () => false);
