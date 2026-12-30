'use client';

/** The whole app behind the start page: the globe, its panels and the ways to the other worlds. */

import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import dynamic from 'next/dynamic';
import { AboveMeButton } from '@/components/above-me-button';
import { ArtemisDetail } from '@/components/artemis-detail';
import { CupolaFrame } from '@/components/cupola-frame';
import { EarthGlobe } from '@/components/earth-globe';
import { FilterPanel } from '@/components/filter-panel';
import { MeteorCaption } from '@/components/meteor-showers';
import { MySkyPanel } from '@/components/my-sky-panel';
import { NavigationBar, SIMULATION_IDS } from '@/components/navigation-bar';
import { Notice } from '@/components/notice';
import { OnlineCount } from '@/components/online-count';
import { PhoneChrome } from '@/components/phone/phone-chrome';
import { RideButton } from '@/components/ride-button';
import { SatelliteDetail } from '@/components/satellite-detail';
import { SatelliteTooltip } from '@/components/satellite-tooltip';
import { ShareButton } from '@/components/share-button';
import { SpaceEventsPanel } from '@/components/space-events-panel';
import { StarlinkDetail } from '@/components/starlink-detail';
import { StatusBar } from '@/components/status-bar';
import { SupportModal } from '@/components/support-modal';
import { TimeBar } from '@/components/time-bar';
import { CameraControls, DisplayOptions } from '@/components/view-controls';
import { useShareableView } from '@/hooks/use-shareable-view';
import { trackAboveMe, trackFilterPanelToggle, trackFilterToggle, trackMoonClick, trackSatelliteClick, trackSearch } from '@/lib/analytics';
import { isCatalogSatellite, isCatalogUsable, loadCatalog, toSatellite, useCatalog } from '@/lib/catalog';
import { loadFirstOrbits } from '@/lib/first-orbits';
import { createRegistrySatellites, withLivePosition } from '@/lib/live-satellites';
import { getObserver, getObserverLocation, useObserver } from '@/lib/observer-location';
import { usePhone } from '@/lib/phone/phone';
import { categoryColors, getCategoryCounts, matchesAlias, type Satellite, type SatelliteCategory } from '@/lib/satellite-data';
import { getClockSnapshot, getSimDate, resetClockToNow, setClockPaused } from '@/lib/sim-clock';
import { surveySky } from '@/lib/sky-watch';
import { isStarlink } from '@/lib/starlink-links';
import { openRide } from '@/lib/ride/ride-store';
import { openStarship } from '@/lib/starship/starship-store';
import { getStart, leaveStart, reportSatellites, useStart } from '@/lib/start/start-store';
import { useTonightOpen } from '@/lib/tonight/tonight-store';
import { getView, setView, useView } from '@/lib/view-store';
import { SEARCH_PLACES } from '@/lib/search-places';
import { getWorld, openWorld, useWorld } from '@/lib/world-store';
import { useLatest } from '@/hooks/use-latest';
import { WorldLoading } from '@/components/world-loading';

const SiteView = dynamic(() => import('@/components/worlds').then(worlds => worlds.loadSiteView()), { ssr: false, loading: () => <WorldLoading /> });
const LandingView = dynamic(() => import('@/components/worlds').then(worlds => worlds.loadLandingView()), { ssr: false, loading: () => <WorldLoading /> });
const SolarSystemView = dynamic(() => import('@/components/worlds').then(worlds => worlds.loadSolarSystemView()), { ssr: false, loading: () => <WorldLoading /> });
const RideView = dynamic(() => import('@/components/worlds').then(worlds => worlds.loadRideView()), { ssr: false, loading: () => <WorldLoading /> });
const StarshipView = dynamic(() => import('@/components/worlds').then(worlds => worlds.loadStarshipView()), { ssr: false, loading: () => <WorldLoading /> });
const PointView = dynamic(() => import('@/components/worlds').then(worlds => worlds.loadPointView()), { ssr: false, loading: () => <WorldLoading /> });
const TonightView = dynamic(() => import('@/components/worlds').then(worlds => worlds.loadTonightView()), { ssr: false, loading: () => <WorldLoading /> });

const ALL_CATEGORIES = Object.keys(categoryColors) as SatelliteCategory[];
const REFRESH_MS = 1000;

const refreshed = (satellite: Satellite): Satellite => withLivePosition(satellite, getSimDate(), getObserver());

export function SkyportApp() {
  const [tracked, setTracked] = useState<Satellite[]>([]); // the registry, Moon included
  const [selectedSatellite, setSelectedSatellite] = useState<Satellite | null>(null);
  const [hover, setHover] = useState<{ satellite: Satellite; x: number; y: number } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterPanelOpen, setFilterPanelOpen] = useState(false);
  const [eventsPanelOpen, setEventsPanelOpen] = useState(false);
  const [showSupportModal, setShowSupportModal] = useState(false);
  const [activeSimulations, setActiveSimulations] = useState<string[]>([]);
  const [simElapsedHours, setSimElapsedHours] = useState(0);
  const [showArtemisDetail, setShowArtemisDetail] = useState(false);
  const [isArtemisPlayback, setIsArtemisPlayback] = useState(false);
  const [filters, setFilters] = useState(
    () => Object.fromEntries(ALL_CATEGORIES.map(category => [category, true])) as Record<SatelliteCategory, boolean>,
  );
  const catalog = useCatalog();
  const observer = useObserver();
  const { cameraMode } = useView();
  const world = useWorld();
  const isTonightOpen = useTonightOpen();
  const { isWelcoming, choice, loaded } = useStart();
  const isPhone = usePhone();

  const isArtemisActive = activeSimulations.includes('artemis-ii');
  const isStarlinkActive = activeSimulations.includes('starlink');

  // ── Loading ──
  useEffect(() => {
    let cancelled = false;
    getObserverLocation();
    loadFirstOrbits().then(async () => {
      if (cancelled) return;
      const first = createRegistrySatellites().map(refreshed);
      setTracked(first);
      const list = await loadCatalog();
      // It can be missing, or too old to say where anything is
      const listed = list && isCatalogUsable(list, Date.now()) ? list.entries.length : 0;
      reportSatellites(first.filter(satellite => satellite.special !== 'MOON').length + listed);
    });
    return () => { cancelled = true; };
  }, []);

  // ── Live values, on the same clock as the scene ──
  const isLoaded = tracked.length > 0;
  useEffect(() => {
    if (!isLoaded) return;
    const interval = setInterval(() => {
      setTracked(previous => previous.map(refreshed));
      setSelectedSatellite(previous => previous && refreshed(previous));
    }, REFRESH_MS);
    return () => clearInterval(interval);
  }, [isLoaded]);

  // ── Search and filters ──
  const satellites = useMemo(() => tracked.filter(satellite => satellite.special !== 'MOON'), [tracked]);
  const filteredSatellites = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return satellites;
    return satellites.filter(satellite =>
      matchesAlias(satellite, query) ||
      satellite.name.toLowerCase().includes(query) ||
      satellite.noradId.toString().includes(query) ||
      satellite.category.toLowerCase().includes(query));
  }, [satellites, searchQuery]);

  const categoryCounts = useMemo(() => {
    const counts = getCategoryCounts(satellites);
    catalog?.entries.forEach(({ category }) => { counts[category] = (counts[category] ?? 0) + 1; });
    return counts;
  }, [satellites, catalog]);

  // `satellites` is renewed every second, and the survey with it
  const isEarthOpen = world === 'earth';
  const currentSurvey = useMemo(
    () => (isEarthOpen && observer && isLoaded ? surveySky(observer, getSimDate(), satellites) : null),
    [isEarthOpen, observer, isLoaded, satellites],
  );
  const survey = useLatest(currentSurvey, isEarthOpen); // satellites rest while another world is open
  // Until the full list is in, only the few hand-modelled satellites are checked: that is no count
  const isListMissing = loaded.satellites && !(catalog && isCatalogUsable(catalog, Date.now()));
  const isCounted = !!survey?.isComplete || (isEarthOpen && isListMissing);
  const overheadCount = survey && isCounted ? ALL_CATEGORIES.reduce((sum, category) => sum + (filters[category] ? survey.byCategory[category] ?? 0 : 0), 0) : null;

  const handleSearchChange = (query: string) => {
    setSearchQuery(query);
    if (query.length >= 3) trackSearch(query);
  };
  const handleFilterChange = (category: SatelliteCategory, enabled: boolean) => {
    setFilters(previous => ({ ...previous, [category]: enabled }));
    trackFilterToggle(category, enabled);
  };

  // ── Selection ──
  const deselect = useCallback(() => {
    setSelectedSatellite(null);
    if (getView().cameraMode !== 'sky') setView({ cameraMode: 'globe' });
  }, []);

  const flyTo = useCallback((satellite: Satellite) => {
    openWorld('earth');
    setHover(null);
    setShowArtemisDetail(false);
    setSelectedSatellite(refreshed(satellite));
    setView({ cameraMode: 'orbit' });
  }, []);

  const select = useCallback((satellite: Satellite) => {
    flyTo(satellite);
    if (satellite.special === 'MOON') {
      trackMoonClick();
      return;
    }
    const orbit = satellite.altitude > 35000 ? 'GEO' : satellite.altitude > 2000 ? 'MEO' : 'LEO';
    trackSatelliteClick(satellite.name, satellite.category, orbit, satellite.registryId);
  }, [flyTo]);

  const handleSatelliteClick = useCallback((satellite: Satellite) => {
    if (selectedSatellite?.id !== satellite.id) select(satellite);
    else if (getView().cameraMode === 'globe') deselect(); // up close, it would send the user back home
  }, [selectedSatellite?.id, select, deselect]);

  /** For the sky finder, which knows satellites by their catalogue number. */
  const showByNumber = (noradId: number) => {
    const entry = catalog?.entries.find(other => other.noradId === noradId);
    const satellite = tracked.find(other => other.noradId === noradId) ?? (entry && toSatellite(entry));
    if (satellite) select(satellite);
  };

  const handleMoonClick = () => {
    const moon = tracked.find(satellite => satellite.special === 'MOON');
    if (moon) handleSatelliteClick(moon);
  };

  /** Close to a spacecraft, a stray click must not send the user back home. */
  const handleBackgroundClick = useCallback(() => {
    if (getView().cameraMode === 'globe') setSelectedSatellite(null);
  }, []);

  const handleHover = useCallback((satellite: Satellite | null, x: number, y: number) => {
    setHover(satellite && { satellite, x, y });
  }, []);

  // ── Simulations ──
  const closeArtemisPanel = useCallback(() => {
    setShowArtemisDetail(false);
    setView({ cameraMode: 'globe' });
  }, []);

  const handleSimulationToggle = (id: string) => {
    if (id === 'starship') {
      openStarship(false);
      return;
    }
    openWorld('earth');
    const isActive = activeSimulations.includes(id);
    setActiveSimulations(previous => (isActive ? previous.filter(active => active !== id) : [...previous, id]));
    if (id !== 'artemis-ii') return;
    setIsArtemisPlayback(false);
    if (isActive) {
      closeArtemisPanel();
    } else {
      setSelectedSatellite(null);
      setShowArtemisDetail(true);
      setView({ cameraMode: 'mission' });
    }
  };

  const handleOrionClick = () => {
    setSelectedSatellite(null);
    setShowArtemisDetail(true);
    setView({ cameraMode: 'orbit' });
  };

  const handlePlaybackToggle = () => {
    setIsArtemisPlayback(previous => !previous);
    setView({ cameraMode: 'mission' });
  };

  // ── Links and the first button ──
  const { getLink, notice, dismissNotice } = useShareableView({
    tracked,
    selected: selectedSatellite,
    simulations: activeSimulations,
    openSatellite: flyTo,
    openSimulation: handleSimulationToggle,
    knownSimulations: SIMULATION_IDS,
  });

  const showWhatIsAbove = () => {
    trackAboveMe();
    openWorld('earth');
    setIsArtemisPlayback(false); // the replay has a date of its own
    resetClockToNow();
    setSelectedSatellite(null);
    setShowArtemisDetail(false);
    setView({ cameraMode: 'sky' });
  };

  // ── Keyboard: space pauses, escape steps back ──
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (getStart().isWelcoming) return;
      if (showSupportModal) {
        if (e.key === 'Escape') setShowSupportModal(false);
        return;
      }
      if (e.target !== document.body || getWorld() !== 'earth') return;
      if (e.code === 'Space' && !getClockSnapshot().replaying) {
        e.preventDefault();
        setClockPaused(!getClockSnapshot().paused);
      } else if (e.key === 'Escape') {
        if (getView().cameraMode === 'globe') setSelectedSatellite(null);
        else setView({ cameraMode: 'globe' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showSupportModal]);

  // "What's above me?" may have been pressed before any of this had loaded
  const openAbove = useRef(showWhatIsAbove);
  openAbove.current = showWhatIsAbove;
  useEffect(() => {
    if (choice === 'sky') openAbove.current();
    if (choice === 'ride') openRide(true);
  }, [choice]);

  // Touching the globe also leaves the start page. That touch can turn it, but
  // must not open whichever of the 17,000 satellites happens to be under it
  const isEntering = useRef(false);
  const enterByTouch = () => {
    isEntering.current = isWelcoming;
    if (isWelcoming) leaveStart('globe');
  };
  const ignoreEnteringClick = (e: MouseEvent) => {
    if (isEntering.current) e.stopPropagation();
  };

  const isStarlinkSelected = selectedSatellite !== null && isCatalogSatellite(selectedSatellite) && isStarlink(selectedSatellite.name);
  const hasPanel = selectedSatellite !== null || showArtemisDetail;
  /** The layout for computers and tablets. Phones have a chrome of their own. */
  const hasBars = !isWelcoming && !isPhone;

  return (
    <div className="skyport min-h-screen bg-[#0a0a0f] overflow-hidden relative">
      {hasBars && (
        <div className="fade-in">
          {world !== 'site' && world !== 'ride' && world !== 'starship' && world !== 'point' && <div className="scanlines" />}
          <NavigationBar
            searchQuery={searchQuery}
            onSearchChange={handleSearchChange}
            tracked={tracked}
            places={SEARCH_PLACES}
            onResultSelect={select}
            onFilterToggle={() => {
              // Filters belong to the globe, so from anywhere else the button leads back to it
              const isOpen = world !== 'earth' || !filterPanelOpen;
              openWorld('earth');
              trackFilterPanelToggle(isOpen);
              setFilterPanelOpen(isOpen);
            }}
            onSupportClick={() => setShowSupportModal(true)}
            activeSimulations={activeSimulations}
            onSimulationToggle={handleSimulationToggle}
          />
        </div>
      )}

      <main
        inert={!isEarthOpen} // still there for a quick return, but covered: no use to the keyboard or a screen reader
        className={`fixed inset-0 pt-14 pb-10 transition-all duration-300 ${filterPanelOpen ? 'pl-72' : ''} ${hasPanel ? 'pr-[380px]' : ''} phone:!p-0`}
      >
        {/* The start page has no bars, so there the globe has the whole window */}
        <div
          className={`@container ${isWelcoming ? 'absolute inset-0' : 'relative w-full h-full'}`}
          onPointerDownCapture={enterByTouch}
          onWheelCapture={() => leaveStart('globe')}
          onClickCapture={ignoreEnteringClick}
        >
          <EarthGlobe
            satellites={filteredSatellites}
            selectedSatellite={selectedSatellite}
            onSatelliteClick={handleSatelliteClick}
            onSatelliteHover={handleHover}
            onMoonClick={handleMoonClick}
            onBackgroundClick={handleBackgroundClick}
            filters={filters}
            searchQuery={searchQuery}
            isArtemisActive={isArtemisActive}
            onSimElapsedUpdate={setSimElapsedHours}
            onOrionClick={handleOrionClick}
            isOrionSelected={showArtemisDetail}
            isPlayback={isArtemisPlayback}
            isStarlinkActive={isStarlinkActive}
          />
          {!isWelcoming && cameraMode === 'cupola' && <CupolaFrame />}
          {!isWelcoming && notice && <Notice text={notice} onDismiss={dismissNotice} />}
          {hasBars && (
            <div className="fade-in">
              <DisplayOptions trackedCount={satellites.length} />
              <OnlineCount />
              {hasPanel && cameraMode !== 'sky' && (
                <CameraControls isIss={selectedSatellite?.id === 'iss'} isMission={showArtemisDetail}>
                  <ShareButton title={selectedSatellite?.name ?? 'Artemis II'} getLink={getLink} className="glass-panel rounded px-2.5 py-2" />
                </CameraControls>
              )}
              {cameraMode === 'sky' && <MySkyPanel survey={survey} onSatelliteSelect={select} getLink={getLink} />}
              {cameraMode === 'sky' && <MeteorCaption />}
              {cameraMode === 'globe' && !hasPanel && (
                <div className="globe-ways">
                  <AboveMeButton survey={survey} onClick={showWhatIsAbove} />
                  <RideButton />
                </div>
              )}
              <TimeBar />
            </div>
          )}
        </div>
      </main>

      {isPhone ? (
        !isWelcoming && (
          <PhoneChrome
            tracked={tracked}
            places={SEARCH_PLACES}
            searchQuery={searchQuery}
            onSearchChange={handleSearchChange}
            selected={selectedSatellite}
            onSelect={select}
            onDeselect={deselect}
            survey={survey}
            overheadCount={overheadCount}
            onSky={showWhatIsAbove}
            filters={filters}
            categoryCounts={categoryCounts}
            onFilterChange={handleFilterChange}
            activeSimulations={activeSimulations}
            onSimulationToggle={handleSimulationToggle}
            onSupport={() => setShowSupportModal(true)}
            getLink={getLink}
            artemis={{ isOpen: showArtemisDetail, elapsedHours: simElapsedHours, isPlayback: isArtemisPlayback, onPlaybackToggle: handlePlaybackToggle, onClose: closeArtemisPanel }}
          />
        )
      ) : (
        <>
          <FilterPanel
            isOpen={filterPanelOpen}
            filters={filters}
            categoryCounts={categoryCounts}
            onFilterChange={handleFilterChange}
          />
          {world === 'earth' && (isStarlinkSelected
            ? <StarlinkDetail satellite={selectedSatellite} onClose={deselect} />
            : <SatelliteDetail satellite={selectedSatellite} onClose={deselect} />)}
          <ArtemisDetail
            isOpen={showArtemisDetail && world === 'earth'}
            onClose={closeArtemisPanel}
            elapsedHours={simElapsedHours}
            isPlayback={isArtemisPlayback}
            onPlaybackToggle={handlePlaybackToggle}
          />
        </>
      )}

      {world === 'solar' && <SolarSystemView />}
      {world === 'site' && <SiteView />}
      {world === 'landing' && <LandingView />}
      {world === 'ride' && <RideView />}
      {world === 'starship' && <StarshipView />}
      {world === 'point' && <PointView onShowSatellite={showByNumber} />}
      {isTonightOpen && <TonightView />}

      {hover && hasBars && world === 'earth' && hover.satellite.id !== selectedSatellite?.id && (
        <SatelliteTooltip satellite={hover.satellite} x={hover.x} y={hover.y} />
      )}

      {hasBars && (
        <div className="fade-in">
          <StatusBar
            overheadCount={overheadCount}
            showOverhead={isEarthOpen || overheadCount !== null}
            onOverheadClick={showWhatIsAbove}
            selectedSatellite={selectedSatellite}
            onSupportClick={() => setShowSupportModal(true)}
            onViewListClick={() => setFilterPanelOpen(previous => !previous)}
            onEventsClick={() => setEventsPanelOpen(previous => !previous)}
          />
        </div>
      )}

      {/* Space Events Panel — launches, EVAs, conjunctions, live DSN */}
      {eventsPanelOpen && !isPhone && <SpaceEventsPanel onClose={() => setEventsPanelOpen(false)} />}

      {showSupportModal && <SupportModal onClose={() => setShowSupportModal(false)} />}
    </div>
  );
}
