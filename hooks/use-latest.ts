import { useState } from 'react';

/** `value` while `isCurrent`; afterwards the last one from before it stopped being so. */
export function useLatest<T>(value: T, isCurrent: boolean): T {
  const [latest, setLatest] = useState(value);
  if (isCurrent && latest !== value) setLatest(value);
  return isCurrent ? value : latest;
}
