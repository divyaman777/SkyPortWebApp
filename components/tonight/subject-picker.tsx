'use client';

/** What the picture is to be about: another subject for everybody who has the same sky. */

import { useState } from 'react';
import { SubjectChip, SubjectChips } from '@/components/share/subject-chips';
import { EARLIEST_BIRTH, latestBirth, type Card } from '@/lib/tonight/cards';

export const BIRTH_STAR = 'birth-star';

interface SubjectPickerProps {
  cards: Card[];
  chosen: string;
  onChoose: (id: string) => void;
  onAnother: () => void;
  /** False if no star fits. */
  onBirthYear: (year: number) => boolean;
}

export function SubjectPicker({ cards, chosen, onChoose, onAnother, onBirthYear }: SubjectPickerProps) {
  const [isAsking, setIsAsking] = useState(false);
  const choose = (id: string) => {
    setIsAsking(false);
    onChoose(id);
  };
  const current = isAsking ? BIRTH_STAR : chosen;
  return (
    <div className="studio-subjects">
      <SubjectChips label="What your picture is about" onAnother={() => { setIsAsking(false); onAnother(); }}>
        <SubjectChip isChosen={current === BIRTH_STAR} onChoose={() => setIsAsking(true)}>My birthday star</SubjectChip>
        {cards.map(({ id, label }) => <SubjectChip key={id} isChosen={current === id} onChoose={() => choose(id)}>{label}</SubjectChip>)}
      </SubjectChips>
      {current === BIRTH_STAR && <BirthYear isFirst={isAsking && chosen !== BIRTH_STAR} onBirthYear={year => { const found = onBirthYear(year); if (found) setIsAsking(false); return found; }} />}
    </div>
  );
}

function BirthYear({ isFirst, onBirthYear }: { isFirst: boolean; onBirthYear: (year: number) => boolean }) {
  const [year, setYear] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const latest = latestBirth(new Date());
  const find = () => {
    const wanted = Number(year);
    if (!(wanted >= EARLIEST_BIRTH && wanted <= latest)) return setProblem(`Type a year from ${EARLIEST_BIRTH} to ${latest}.`);
    setProblem(onBirthYear(wanted) ? null : 'No star of that age is up tonight.');
  };
  return (
    <form className="studio-birth" onSubmit={e => { e.preventDefault(); find(); }}>
      <label htmlFor="birth-year">The year you were born. We find a star whose light set out then.</label>
      <div>
        <input id="birth-year" type="text" inputMode="numeric" pattern="[0-9]*" maxLength={4} autoComplete="off" placeholder="1995" autoFocus={isFirst}
          value={year} onChange={e => setYear(e.target.value.replace(/\D/g, ''))} />
        <button type="submit" disabled={year.length !== 4}>Find my star</button>
      </div>
      <p>{problem ? <span role="alert">{problem}</span> : 'It stays on your device.'}</p>
    </form>
  );
}
