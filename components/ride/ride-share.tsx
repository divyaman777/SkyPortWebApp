'use client';

/** The window in which a ride becomes a picture or a video: a different one for everybody who has flown it. */

import { useCallback, useMemo, useRef, useState } from 'react';
import { CitySwitch } from '@/components/share/city-switch';
import { OwnWords } from '@/components/share/own-words';
import { ShareStudio } from '@/components/share/share-studio';
import { SubjectChip, SubjectChips } from '@/components/share/subject-chips';
import { Dice, newSeed } from '@/lib/dice';
import type { RideFacts } from '@/lib/ride/captions';
import { SHORT_FILM_SECONDS } from '@/lib/ride/film';
import { dealMoment, MOMENTS } from '@/lib/ride/moments';
import type { ShareFormat } from '@/lib/share/formats';
import type { RideStage } from './ride-scene';
import { filmRide, photographRide } from './ride-studio';

const RIDE_LINK = 'https://skyport.space/ride';
const THIS_VIEW = 'this-view';

interface Choice { id: string; time: number; seed: number }

function dealAnother(shown: Set<string>): Choice {
  const seed = newSeed();
  const dice = new Dice(seed);
  const { id, times } = dealMoment(shown, dice);
  return { id, time: dice.pick(times), seed };
}

interface RideShareProps {
  facts: RideFacts;
  openStage: (format: ShareFormat) => Promise<RideStage>;
  /** The film time at which the visitor pressed the camera, if they did. */
  snappedAt: number | null;
  onClose: () => void;
}

export function RideShare({ facts, openStage, snappedAt, onClose }: RideShareProps) {
  const shown = useRef(new Set<string>());
  const [choice, setChoice] = useState<Choice>(() => (snappedAt === null ? dealAnother(shown.current) : { id: THIS_VIEW, time: snappedAt, seed: newSeed() }));
  const [showsCity, setShowsCity] = useState(true);
  const [own, setOwn] = useState('');
  const city = facts.plan.city.name;
  const { id: chosen, time, seed } = choice;
  const souvenir = useMemo(() => ({ facts, seed, own, city: showsCity ? city : null }), [facts, seed, own, showsCity, city]);

  const paint = useCallback(async (format: ShareFormat) => photographRide(await openStage(format), souvenir, format, { time, isPosed: chosen !== THIS_VIEW }), [openStage, souvenir, time, chosen]);
  const film = useCallback(async (format: ShareFormat) => filmRide(await openStage(format), souvenir, format), [openStage, souvenir]);

  const choose = (id: string, times: number[]) => {
    const next = newSeed();
    shown.current.add(id);
    setChoice({ id, time: new Dice(next).pick(times), seed: next });
  };

  return (
    <ShareStudio
      kind="ride"
      heading="Share your ride"
      paint={paint}
      film={film}
      filmSeconds={SHORT_FILM_SECONDS}
      fileName="ride-to-space"
      message={`I just flew from ${showsCity ? city : 'home'} to Saturn and back in 100 seconds. Take your own ride:`}
      link={RIDE_LINK}
      onClose={onClose}
    >
      {medium => (
        <>
          <div className="studio-subjects">
            <SubjectChips label={medium === 'picture' ? 'Which moment of your ride' : 'Your video'} onAnother={() => setChoice(dealAnother(shown.current))}>
              {medium === 'picture' && snappedAt !== null && <SubjectChip isChosen={chosen === THIS_VIEW} onChoose={() => choose(THIS_VIEW, [snappedAt])}>This view</SubjectChip>}
              {medium === 'picture' && MOMENTS.map(({ id, label, times }) => <SubjectChip key={id} isChosen={chosen === id} onChoose={() => choose(id, times)}>{label}</SubjectChip>)}
            </SubjectChips>
          </div>
          <OwnWords onChange={setOwn} />
          <CitySwitch city={city} isShown={showsCity} onChange={setShowsCity} />
        </>
      )}
    </ShareStudio>
  );
}
