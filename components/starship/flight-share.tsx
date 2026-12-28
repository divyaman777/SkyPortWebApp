'use client';

/** The window in which a moment of the flight becomes a picture or a video. */

import { useCallback, useRef, useState } from 'react';
import { OwnWords } from '@/components/share/own-words';
import { ShareStudio } from '@/components/share/share-studio';
import { SubjectChip, SubjectChips } from '@/components/share/subject-chips';
import { Dice, newSeed } from '@/lib/dice';
import type { ShareFormat } from '@/lib/share/formats';
import { dealTelling, MOMENTS, OWN_VIEW, SHORT_FILM_SECONDS, type Moment, type PosterPose } from '@/lib/starship/souvenir';
import { filmFlight, photographFlight } from './flight-studio';
import type { StarshipStage } from './starship-scene';

const LINK = 'https://skyport.space/starship';
const THIS_VIEW = 'this-view';

/** What the visitor saw when they pressed the camera. */
export interface Snapshot { time: number; pose: PosterPose }

type Subject = Pick<Moment, 'time' | 'pose' | 'titles' | 'lines'> & { id: string };
interface Choice { subject: Subject; seed: number }

interface FlightShareProps {
  openStage: (format: ShareFormat) => Promise<StarshipStage>;
  snapshot: Snapshot | null;
  onClose: () => void;
}

export function FlightShare({ openStage, snapshot, onClose }: FlightShareProps) {
  const shown = useRef(new Set<string>());
  /** One that has not been shown yet; when all have, it begins anew. */
  const another = (): Choice => {
    if (shown.current.size >= MOMENTS.length) shown.current.clear();
    const seed = newSeed();
    const subject = new Dice(seed).pick(MOMENTS.filter(({ id }) => !shown.current.has(id)));
    shown.current.add(subject.id);
    return { subject, seed };
  };
  const ownView = snapshot && { id: THIS_VIEW, ...snapshot, ...OWN_VIEW };
  const [{ subject, seed }, setChoice] = useState<Choice>(() => (ownView ? { subject: ownView, seed: newSeed() } : another()));
  const [own, setOwn] = useState('');

  const paint = useCallback(async (format: ShareFormat) => {
    const { time, pose } = subject;
    return photographFlight(await openStage(format), { time, pose, telling: dealTelling(subject, new Dice(seed)), own }, format);
  }, [openStage, subject, seed, own]);
  const film = useCallback(async (format: ShareFormat) => filmFlight(await openStage(format), { seed, own }, format), [openStage, seed, own]);
  const choose = (next: Subject) => {
    shown.current.add(next.id);
    setChoice({ subject: next, seed: newSeed() });
  };

  return (
    <ShareStudio
      kind="starship" heading="Share the flight" paint={paint} film={film} filmSeconds={SHORT_FILM_SECONDS} fileName="starship"
      message="Starship Flight 16 in 3D, from the launch pad to orbit and back into the arms of the tower:" link={LINK} onClose={onClose}
    >
      {medium => (
        <>
          <div className="studio-subjects">
            <SubjectChips label={medium === 'picture' ? 'Which moment of the flight' : 'Your video'} onAnother={() => setChoice(another())}>
              {medium === 'picture' && ownView && <SubjectChip isChosen={subject.id === THIS_VIEW} onChoose={() => choose(ownView)}>This view</SubjectChip>}
              {medium === 'picture' && MOMENTS.map(moment => <SubjectChip key={moment.id} isChosen={subject.id === moment.id} onChoose={() => choose(moment)}>{moment.label}</SubjectChip>)}
            </SubjectChips>
          </div>
          <OwnWords onChange={setOwn} />
        </>
      )}
    </ShareStudio>
  );
}
