'use client';

/** The flight of Artemis II around the Moon, to be watched again. */

import { Play, Square } from 'lucide-react';
import { ARTEMIS_COLOR, formatMET, getCurrentPhase, getDistanceFromEarth, getVelocity, MISSION_DURATION_HOURS } from '@/lib/artemis-data';
import { ArtemisTabs, LIGHT_SPEED_KM_S, RECONSTRUCTED_UNTIL_HOUR } from '../artemis-detail';
import { ShareButton } from '../share-button';
import { EarthClockPill } from './clock';
import { CloseButton, SheetTitle, Stats } from './controls';
import { CameraChips } from './satellite-sheet';
import { Sheet } from './sheet';

interface ArtemisSheetProps {
  elapsedHours: number;
  isPlayback: boolean;
  onPlaybackToggle: () => void;
  onClose: () => void;
  getLink: () => string;
}

export function ArtemisSheet({ elapsedHours, isPlayback, onPlaybackToggle, onClose, getLink }: ArtemisSheetProps) {
  const distance = getDistanceFromEarth(elapsedHours);
  return (
    <Sheet
      label="Artemis II mission"
      onClose={onClose}
      floats={
        <>
          <button onClick={onPlaybackToggle} className={`phone-float px-4 ${isPlayback ? '' : '!bg-[#00ff41] !text-[#021206]'}`}>
            {isPlayback ? <Square className="w-4 h-4" fill="currentColor" /> : <Play className="w-4 h-4" fill="currentColor" />}
            {isPlayback ? 'Stop the replay' : 'Replay the flight'}
          </button>
          {isPlayback ? <span className="phone-float phone-digits px-4">{formatMET(elapsedHours)}</span> : <EarthClockPill />}
        </>
      }
      head={
        <>
          <SheetTitle title="Artemis II" note={isPlayback ? `Replay: ${getCurrentPhase(elapsedHours).name}` : 'Around the Moon, April 2026'} color={ARTEMIS_COLOR}>
            <ShareButton title="Artemis II" getLink={getLink} isRound />
            <CloseButton onClick={onClose} />
          </SheetTitle>
          <div className="h-[3px] mx-[18px] mb-3 rounded bg-white/10 overflow-hidden">
            <div className="h-full rounded bg-[#448AFF]" style={{ width: `${(elapsedHours / MISSION_DURATION_HOURS) * 100}%` }} />
          </div>
          <CameraChips isIss={false} isMission />
          <Stats stats={[
            ['From Earth', `${Math.round(distance).toLocaleString('en-US')} km`],
            ['Speed', `${getVelocity(elapsedHours).toFixed(1)} km/s`],
            ['Radio delay', `${(distance / LIGHT_SPEED_KM_S).toFixed(2)} s`],
          ]} />
        </>
      }
    >
      <p className="mb-4 text-[14px] leading-snug text-muted-foreground">
        {elapsedHours < RECONSTRUCTED_UNTIL_HOUR
          ? 'NASA’s recorded path starts 3 h 25 min after launch. The path before that is our reconstruction.'
          : 'The path is the one NASA recorded (JPL Horizons).'}
        {isPlayback && ' Two mission hours pass every second. Earth, Moon and Sun are where they really were.'}
      </p>
      <ArtemisTabs elapsedHours={elapsedHours} />
    </Sheet>
  );
}
