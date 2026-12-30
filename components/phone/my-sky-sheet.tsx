'use client';

/** The sky over the visitor: how much is up there, what can be seen next, and when. */

import { Image as ImageIcon, MapPin, Star, Telescope } from 'lucide-react';
import { useObserver } from '@/lib/observer-location';
import { openPoint } from '@/lib/point/point-store';
import type { Satellite } from '@/lib/satellite-data';
import type { SkySurvey } from '@/lib/sky-watch';
import { setTonightOpen } from '@/lib/tonight/tonight-store';
import { LocationPicker } from '../location-picker';
import { MeteorShowers, useMeteorsShown } from '../meteor-showers';
import { Highlights, Passes, Sightings } from '../my-sky-panel';
import { ShareButton } from '../share-button';
import { EarthClockPill } from './clock';
import { SheetTitle } from './controls';
import { Sheet } from './sheet';

interface MySkySheetProps {
  survey: SkySurvey | null;
  onSatelliteSelect: (satellite: Satellite) => void;
  getLink: () => string;
}

export function MySkySheet({ survey, onSatelliteSelect, getLink }: MySkySheetProps) {
  const observer = useObserver();
  const areMeteorsShown = useMeteorsShown();

  if (!observer) {
    return (
      <Sheet key="where" label="My sky" isAboveTabs startsAt="half" head={<SheetTitle title="My sky" note="The satellites over your head" />}>
        <div className="text-[15px]"><LocationPicker /></div>
      </Sheet>
    );
  }
  const count = survey?.total.toLocaleString('en-US');
  return (
    <Sheet
      key="sky"
      label="My sky"
      isAboveTabs
      floats={
        <>
          {areMeteorsShown ? <span className="max-w-[60%] rounded-lg bg-black/60 px-2.5 py-1.5 text-[12px] leading-snug text-[#a9d2ff]">Meteors: simulated, and far more often than in the real sky</span> : <span />}
          <EarthClockPill />
        </>
      }
      head={
        <>
          <SheetTitle
            title={survey?.isComplete ? <><span className="phone-digits text-[#00FF41]">{count}</span> satellites above you</> : 'My sky'}
            note={<><MapPin aria-hidden className="inline w-[14px] h-[14px] -mt-0.5 mr-1" />{observer.city ?? 'Your place'}</>}
          >
            <ShareButton title="My sky" getLink={getLink} isRound />
          </SheetTitle>
          <p className="flex gap-2.5 px-[18px] pb-4 text-[14px] leading-snug">
            <Star aria-hidden className="w-4 h-4 mt-0.5 flex-shrink-0 text-[#FFB300]" fill="currentColor" />
            <span><Sightings observer={observer} /></span>
          </p>
        </>
      }
    >
      <button onClick={openPoint} className="phone-main-button"><Telescope className="w-5 h-5" aria-hidden /> Point your phone at the sky</button>
      <button onClick={() => setTonightOpen(true)} className="phone-main-button mt-2.5" data-quiet><ImageIcon className="w-5 h-5" aria-hidden /> Picture of my sky tonight</button>
      <div className="mt-4 text-[14px]"><LocationPicker /></div>
      {survey && (
        <>
          <h3 className="phone-heading">Best known, above you now</h3>
          <div className="text-[15px]"><Highlights survey={survey} onSatelliteSelect={onSatelliteSelect} /></div>
        </>
      )}
      <div className="mt-6 text-[15px]"><Passes observer={observer} /></div>
      <div className="mt-6 text-[14px]"><MeteorShowers observer={observer} /></div>
    </Sheet>
  );
}
