'use client';

/**
 * Everything that lies over the views on a phone, in place of the bars and
 * panels of a computer: a search button, five tabs, and one sheet at a time.
 */

import { useEffect } from 'react';
import { ChevronRight, X } from 'lucide-react';
import { useObserver } from '@/lib/observer-location';
import { closeOverlay, useOverlay } from '@/lib/phone/phone-store';
import type { Satellite } from '@/lib/satellite-data';
import type { SkySurvey } from '@/lib/sky-watch';
import { useSolarView } from '@/lib/solar/solar-store';
import { useView } from '@/lib/view-store';
import { openWorld, useWorld } from '@/lib/world-store';
import type { SearchPlace } from '../search-box';
import { ArtemisSheet } from './artemis-sheet';
import { EarthClockPill, EarthClockSheet, SolarClockSheet } from './clock';
import { EventsSheet } from './events-sheet';
import { ExploreSheet } from './explore-sheet';
import { Leaving } from './leaving';
import { MySkySheet } from './my-sky-sheet';
import { SatelliteSheet } from './satellite-sheet';
import { SearchScreen } from './search-screen';
import { ShowSheet, type FilterProps } from './show-sheet';
import { TabBar } from './tab-bar';
import { TopBar } from './top-bar';

interface PhoneChromeProps extends FilterProps {
  tracked: Satellite[];
  places: SearchPlace[];
  searchQuery: string;
  onSearchChange: (query: string) => void;
  selected: Satellite | null;
  onSelect: (satellite: Satellite) => void;
  onDeselect: () => void;
  survey: SkySurvey | null;
  /** How many of the shown satellites are over the horizon; null while that is not known. */
  overheadCount: number | null;
  onSky: () => void;
  activeSimulations: string[];
  onSimulationToggle: (id: string) => void;
  onSupport: () => void;
  getLink: () => string;
  artemis: { isOpen: boolean; elapsedHours: number; isPlayback: boolean; onPlaybackToggle: () => void; onClose: () => void };
}

/** Lets the page reach under the notch and the home bar, where the app leaves room for them. */
function useWholeScreen(): void {
  useEffect(() => {
    const viewport = document.querySelector<HTMLMetaElement>('meta[name=viewport]');
    if (!viewport) return;
    const before = viewport.content;
    viewport.content = `${before}, viewport-fit=cover`;
    return () => { viewport.content = before; };
  }, []);
}

function OverheadChip({ count, onClick }: { count: number | null; onClick: () => void }) {
  const observer = useObserver();
  return (
    <button onClick={onClick} className="phone-float min-w-0 pl-4 pr-3 !gap-1.5 !font-medium">
      {count === null
        ? 'What is above me?'
        : <><span className="phone-digits font-semibold text-[#00FF41]">{count.toLocaleString('en-US')}</span><span className="truncate">above {observer?.city ?? 'you'}</span></>}
      <ChevronRight className="w-4 h-4 flex-shrink-0 text-white/50" />
    </button>
  );
}

/** Says that the globe shows the Starlink network, and puts it away. */
function StarlinkChip({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} aria-label="Hide the Starlink links" className="phone-float pl-4 pr-3">
      <span className="w-2 h-2 rounded-full bg-[#7fe9ff]" />
      Starlink links
      <X className="w-4 h-4 text-white/60" />
    </button>
  );
}

export function PhoneChrome(props: PhoneChromeProps) {
  const { tracked, places, searchQuery, onSearchChange, selected, onSelect, onDeselect, survey, overheadCount, onSky, activeSimulations, onSimulationToggle, artemis, getLink } = props;
  const world = useWorld();
  const overlay = useOverlay();
  const { cameraMode } = useView();
  const { selectedId, deepSkyId } = useSolarView();
  useWholeScreen();
  useEffect(() => closeOverlay, [world]); // whatever was open belongs to the world that was left

  const isEarth = world === 'earth';
  const isSky = isEarth && cameraMode === 'sky';
  const hasEarthSheet = isEarth && !isSky && (selected !== null || artemis.isOpen);
  const hasSheet = hasEarthSheet || (world === 'solar' && (selectedId ?? deepSkyId) !== null);
  const isGlobe = isEarth && !isSky && !hasEarthSheet;

  const goHome = () => {
    openWorld('earth');
    if (artemis.isOpen) artemis.onClose();
    onDeselect();
  };

  return (
    <>
      {(isEarth || world === 'solar') && (
        <>
          <TopBar onLogoClick={goHome} query={searchQuery} onQueryClear={() => onSearchChange('')} />
          <TabBar current={world === 'solar' ? 'planets' : isSky ? 'sky' : 'earth'} isAway={hasSheet} onEarth={goHome} onSky={onSky} />
        </>
      )}
      {isGlobe && (
        <div className="phone-ui phone-floats fade-in fixed inset-x-0 z-[43] bottom-[calc(env(safe-area-inset-bottom)+var(--phone-tab-height))]">
          {activeSimulations.includes('starlink')
            ? <StarlinkChip onClick={() => onSimulationToggle('starlink')} />
            : <OverheadChip count={overheadCount} onClick={onSky} />}
          <EarthClockPill />
        </div>
      )}
      <Leaving>{isSky && <MySkySheet survey={survey} onSatelliteSelect={onSelect} getLink={getLink} />}</Leaving>
      <Leaving>{hasEarthSheet && selected && <SatelliteSheet satellite={selected} onClose={onDeselect} getLink={getLink} />}</Leaving>
      <Leaving>{hasEarthSheet && !selected && <ArtemisSheet {...artemis} getLink={getLink} />}</Leaving>

      <Leaving>{overlay === 'explore' && <ExploreSheet {...props} />}</Leaving>
      <Leaving>{overlay === 'show' && <ShowSheet {...props} />}</Leaving>
      <Leaving>{overlay === 'events' && <EventsSheet />}</Leaving>
      <Leaving>{overlay === 'time' && (world === 'solar' ? <SolarClockSheet /> : <EarthClockSheet />)}</Leaving>
      {overlay === 'search' && <SearchScreen query={searchQuery} onQueryChange={onSearchChange} tracked={tracked} places={places} onSelect={onSelect} />}
    </>
  );
}
