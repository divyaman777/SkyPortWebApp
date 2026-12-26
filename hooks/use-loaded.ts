'use client';

import { useEffect, useState } from 'react';

interface Loaded<T> { key: string; value: T | null }

/** What `load` answers for `key`; null until it has, and after a failure. `load` must stay the same function. */
export function useLoaded<T>(key: string, load: (key: string) => Promise<T>): { value: T | null; hasFailed: boolean } {
  const [loaded, setLoaded] = useState<Loaded<T> | null>(null);
  useEffect(() => {
    let isGone = false;
    load(key)
      .then(value => { if (!isGone) setLoaded({ key, value }); })
      .catch(error => {
        console.warn(`[SKYPORT] ${key} unavailable:`, error);
        if (!isGone) setLoaded({ key, value: null });
      });
    return () => { isGone = true; };
  }, [key, load]);
  const isCurrent = loaded?.key === key;
  return { value: isCurrent ? loaded.value : null, hasFailed: isCurrent && loaded.value === null };
}
