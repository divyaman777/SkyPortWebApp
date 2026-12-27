'use client';

/** One row of subjects for the picture, led by a button that surprises. */

import type { ReactNode } from 'react';
import { Shuffle } from 'lucide-react';

interface SubjectChipsProps {
  label: string;
  onAnother: () => void;
  /** `SubjectChip`s. */
  children?: ReactNode;
}

export function SubjectChips({ label, onAnother, children }: SubjectChipsProps) {
  return (
    <div className="studio-chips" role="group" aria-label={label}>
      <button className="studio-another" onClick={onAnother}><Shuffle aria-hidden /> Show me another</button>
      {children}
    </div>
  );
}

export function SubjectChip({ isChosen, onChoose, children }: { isChosen: boolean; onChoose: () => void; children: ReactNode }) {
  return <button aria-pressed={isChosen} onClick={onChoose}>{children}</button>;
}
