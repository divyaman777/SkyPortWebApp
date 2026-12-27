'use client';

/** "My sky tonight": pictures and videos of what can be seen from the visitor's place this evening, made to be shared. */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CitySearch } from '@/components/share/city-search';
import { CitySwitch } from '@/components/share/city-switch';
import { OwnWords } from '@/components/share/own-words';
import { ShareStudio } from '@/components/share/share-studio';
import { loadCityIndex, type City } from '@/lib/cities';
import { useObserver } from '@/lib/observer-location';
import { findHomeCity } from '@/lib/ride/home-city';
import type { ShareFormat } from '@/lib/share/formats';
import { findBirthStar, firstCard, type Card } from '@/lib/tonight/cards';
import { Dice, newSeed } from '@/lib/dice';
import type { Evening, Place } from '@/lib/tonight/evening';
import { prepareCrowd, prepareTonight, wordsFor, type Post, type Tonight } from '@/lib/tonight/tonight';
import { setTonightOpen } from '@/lib/tonight/tonight-store';
import { setView } from '@/lib/view-store';
import { openWorld } from '@/lib/world-store';
import { filmPost, paintPost, TONIGHT_FILM_SECONDS } from './post-maker';
import { BIRTH_STAR, SubjectPicker } from './subject-picker';

const TONIGHT_LINK = 'https://skyport.space/tonight';

interface Spot { place: Place; city: City }

/** Where to look from: the city that was picked, or else where the visitor is. */
function useSpot(picked: City | null): { spot: Spot | null; hasFailed: boolean } {
  const observer = useObserver();
  const [spot, setSpot] = useState<Spot | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  useEffect(() => {
    let isCurrent = true;
    const find = async () => {
      if (picked) return { place: picked, city: picked };
      if (observer) {
        const city = (await loadCityIndex())?.nearest(observer.lat, observer.lon);
        return city ? { place: { lat: observer.lat, lon: observer.lon }, city } : null;
      }
      const home = await findHomeCity();
      return home && { place: home, city: home };
    };
    find().then(found => {
      if (!isCurrent) return;
      setSpot(found);
      setHasFailed(!found);
    });
    return () => { isCurrent = false; };
  }, [picked, observer]);
  return { spot, hasFailed };
}

/** What the picture is about just now, and the number that decides how it is told. */
interface Choice { id: string; evening: Evening; seed: number }

/** Another one than those that have been shown, as long as there are any. */
function dealAnother(cards: Card[], shown: Set<string>): Choice {
  const seed = newSeed();
  if (cards.every(({ id }) => shown.has(id))) shown.clear();
  const { id, evening } = firstCard(cards.filter(card => !shown.has(card.id)), new Dice(seed));
  shown.add(id);
  return { id, evening, seed };
}

/** The subjects of this evening, and which one is chosen. */
function useTonight(spot: Spot | null) {
  const [tonight, setTonight] = useState<Tonight | null>(null);
  const [choice, setChoice] = useState<Choice | null>(null);
  const [hasNoSky, setHasNoSky] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const shown = useRef(new Set<string>());

  useEffect(() => {
    if (!spot) return;
    let isCurrent = true;
    setHasNoSky(false);
    prepareTonight(spot.place, spot.city, new Date(), newSeed()).then(
      ready => {
        if (!isCurrent) return;
        shown.current.clear();
        setTonight(ready);
        setChoice(dealAnother(ready.cards, shown.current));
        void prepareCrowd(ready).then(crowd => {
          if (isCurrent && crowd) setTonight({ ...ready, cards: [...ready.cards, crowd] });
        }, err => console.warn('[SKYPORT] No picture of all satellites:', err));
      },
      err => {
        console.error('[SKYPORT] Tonight’s sky could not be worked out:', err);
        if (isCurrent) setHasNoSky(true);
      },
    );
    return () => { isCurrent = false; };
  }, [spot, attempt]);

  const choose = (id: string) => {
    const card = tonight?.cards.find(other => other.id === id);
    if (!card) return;
    shown.current.add(id);
    setChoice({ id, evening: card.evening, seed: newSeed() });
  };
  const another = () => { if (tonight) setChoice(dealAnother(tonight.cards, shown.current)); };
  const chooseBirthStar = (year: number): boolean => {
    const seed = newSeed();
    const star = tonight && findBirthStar(tonight.place, tonight.now, tonight.distances, year, new Dice(seed));
    if (star) setChoice({ id: BIRTH_STAR, evening: star, seed });
    return !!star;
  };
  return { tonight, choice, hasNoSky, retry: () => setAttempt(count => count + 1), choose, another, chooseBirthStar };
}

export default function TonightView() {
  const [picked, setPicked] = useState<City | null>(null);
  const [isPicking, setIsPicking] = useState(false);
  const [showsCity, setShowsCity] = useState(true);
  const [own, setOwn] = useState('');
  const { spot, hasFailed: hasNoSpot } = useSpot(picked);
  const { tonight, choice, hasNoSky, retry, choose, another, chooseBirthStar } = useTonight(spot);
  const post = useMemo<Post | null>(() => choice && { evening: choice.evening, seed: choice.seed, showsCity, own }, [choice, showsCity, own]);
  // More satellites on the list are no reason to paint the same picture again
  const latest = useRef(tonight);
  latest.current = tonight;

  const paint = useCallback((format: ShareFormat) => paintPost(latest.current!, post!, format), [post]);
  const film = useCallback((format: ShareFormat) => filmPost(latest.current!, post!, format), [post]);

  const close = () => setTonightOpen(false);
  const openMySky = () => {
    close();
    openWorld('earth');
    setView({ cameraMode: 'sky' });
  };

  if (!tonight || !choice || !post) {
    const hasFailed = hasNoSpot || hasNoSky;
    return (
      <div className="tonight-waiting" role={hasFailed ? 'alert' : 'status'}>
        <p>{hasFailed ? 'Your sky did not load. Check your connection.' : 'Working out what is in your sky tonight…'}</p>
        {hasFailed && <button onClick={() => (hasNoSpot ? setPicked(null) : retry())}>Try again</button>}
        <button onClick={close}>Close</button>
      </div>
    );
  }

  const { city } = tonight;
  const next = spot && spot.city !== city ? spot.city.name : null;
  const { message } = wordsFor(tonight, post);
  return (
    <ShareStudio
      kind="tonight"
      heading="My sky tonight"
      paint={paint}
      film={film}
      filmSeconds={TONIGHT_FILM_SECONDS}
      fileName="my-sky-tonight"
      message={`${message} What is in your sky?`}
      link={TONIGHT_LINK}
      onClose={close}
    >
      {() => (
        <>
          <SubjectPicker cards={tonight.cards} chosen={choice.id} onChoose={choose} onAnother={another} onBirthYear={chooseBirthStar} />
          <OwnWords onChange={setOwn} />
          <div className="studio-options">
            {isPicking ? (
              <CitySearch label="The sky over another city" onPick={found => { setPicked(found); setIsPicking(false); }} onCancel={() => setIsPicking(false)} />
            ) : next ? (
              hasNoSky
                ? <p role="alert">The sky over {next} did not load. <button onClick={retry}>Try again</button></p>
                : <p role="status">Working out what is in the sky over {next}…</p>
            ) : (
              <p>Seen from {city.name}. <button onClick={() => setIsPicking(true)}>Change city</button></p>
            )}
            <p><button onClick={openMySky}>See every pass in My Sky, and get alerts</button></p>
          </div>
          <CitySwitch city={city.name} isShown={showsCity} onChange={setShowsCity} />
        </>
      )}
    </ShareStudio>
  );
}
