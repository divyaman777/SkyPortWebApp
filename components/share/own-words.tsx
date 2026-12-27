'use client';

/** A name or a few words of the visitor's own, for the picture. They stay on the device. */

import { useEffect, useRef, useState } from 'react';

const MOST_CHARACTERS = 48;
/** The picture is drawn anew after a pause in the typing, not for every letter. */
const PAUSE_MS = 600;

export function OwnWords({ onChange }: { onChange: (words: string) => void }) {
  const [text, setText] = useState('');
  const report = useRef(onChange);
  report.current = onChange;
  useEffect(() => {
    const timer = setTimeout(() => report.current(text), PAUSE_MS);
    return () => clearTimeout(timer);
  }, [text]);
  return (
    <label className="studio-own">
      <span>Your own words on it</span>
      <input type="text" value={text} maxLength={MOST_CHARACTERS} placeholder="For example: Good night, Mum" autoComplete="off" enterKeyHint="done"
        onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
    </label>
  );
}
