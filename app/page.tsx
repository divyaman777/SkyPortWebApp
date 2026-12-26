'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AboveMeButton } from '@/components/above-me-button';
import { ArtemisDetail } from '@/components/artemis-detail';
import { BootScreen } from '@/components/boot-screen';
import { CupolaFrame } from '@/components/cupola-frame';
import { EarthGlobe } from '@/components/earth-globe';
import { FilterPanel } from '@/components/filter-panel';
import { MySkyPanel } from '@/components/my-sky-panel';
import { NavigationBar, SIMULATION_IDS } from '@/components/navigation-bar';
import { Notice } from '@/components/notice';
import { OnlineCount } from '@/components/online-count';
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
import { isCatalogSatellite, loadCatalog, useCatalog } from '@/lib/catalog';
import { createRegistrySatellites, withLivePosition } from '@/lib/live-satellites';
import { getObserver, getObserverLocation, useObserver } from '@/lib/observer-location';
import { categoryColors, getCategoryCounts, matchesAlias, type Satellite, type SatelliteCategory } from '@/lib/satellite-data';
import { initializeTLEs } from '@/lib/satellite-engine';
import { getClockSnapshot, getSimDate, resetClockToNow, setClockPaused } from '@/lib/sim-clock';
import { surveySky } from '@/lib/sky-watch';
import { isStarlink } from '@/lib/starlink-links';
import { getView, setView, useView } from '@/lib/view-store';

const ALL_CATEGORIES = Object.keys(categoryColors) as SatelliteCategory[];
const REFRESH_MS = 1000;

const refreshed = (satellite: Satellite): Satellite => withLivePosition(satellite, getSimDate(), getObserver());

export default function Skyport() {
  const [tracked, setTracked] = useState<Satellite[]>([]); // the registry, Moon included
  const [selectedSatellite, setSelectedSatellite] = useState<Satellite | null>(null);
  const [hover, setHover] = useState<{ satellite: Satellite; x: number; y: number } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterPanelOpen, setFilterPanelOpen] = useState(false);
  const [eventsPanelOpen, setEventsPanelOpen] = useState(false);
  const [isBooting, setIsBooting] = useState(true);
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

  const isArtemisActive = activeSimulations.includes('artemis-ii');
  const isStarlinkActive = activeSimulations.includes('starlink');

  // ── Loading ──
  useEffect(() => {
    let cancelled = false;
    getObserverLocation();
    import('@/components/earth-scene'); // fetch the 3D code while the boot screen plays
    initializeTLEs()
      .catch(err => console.error('[SKYPORT] Initialization failed:', err))
      .then(() => {
        if (cancelled) return;
        setTracked(createRegistrySatellites().map(refreshed));
        loadCatalog();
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
  const survey = useMemo(() => (observer && isLoaded ? surveySky(observer, getSimDate(), satellites) : null), [observer, isLoaded, satellites]);
  const overheadCount = survey && ALL_CATEGORIES.reduce((sum, category) => sum + (filters[category] ? survey.byCategory[category] ?? 0 : 0), 0);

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
    setIsArtemisPlayback(false); // the replay has a date of its own
    resetClockToNow();
    setSelectedSatellite(null);
    setShowArtemisDetail(false);
    setView({ cameraMode: 'sky' });
  };

  // ── Keyboard: space pauses, escape steps back ──
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (showSupportModal) {
        if (e.key === 'Escape') setShowSupportModal(false);
        return;
      }
      if (e.target !== document.body) return;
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

  const finishBoot = useCallback(() => setIsBooting(false), []);
  if (isBooting) return <BootScreen isReady={isLoaded} onFinished={finishBoot} />;

  const isStarlinkSelected = selectedSatellite !== null && isCatalogSatellite(selectedSatellite) && isStarlink(selectedSatellite.name);
  const hasPanel = selectedSatellite !== null || showArtemisDetail;

  return (
    <div className="min-h-screen bg-[#0a0a0f] overflow-hidden relative">
      <div className="scanlines" />

      <NavigationBar
        searchQuery={searchQuery}
        onSearchChange={handleSearchChange}
        tracked={tracked}
        onResultSelect={select}
        onFilterToggle={() => {
          trackFilterPanelToggle(!filterPanelOpen);
          setFilterPanelOpen(!filterPanelOpen);
        }}
        onSupportClick={() => setShowSupportModal(true)}
        activeSimulations={activeSimulations}
        onSimulationToggle={handleSimulationToggle}
      />

      <main
        className={`fixed inset-0 pt-14 pb-10 transition-all duration-300 ${filterPanelOpen ? 'md:pl-72' : ''} ${
          hasPanel ? 'md:pr-[380px] max-md:pb-[calc(45dvh_+_2.5rem)]' : ''
        }`}
      >
        <div className="@container relative w-full h-full">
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
          {cameraMode === 'cupola' && <CupolaFrame />}
          <DisplayOptions trackedCount={satellites.length} />
          <OnlineCount />
          {hasPanel && cameraMode !== 'sky' && (
            <CameraControls isIss={selectedSatellite?.id === 'iss'} isMission={showArtemisDetail}>
              <ShareButton title={selectedSatellite?.name ?? 'Artemis II'} getLink={getLink} className="glass-panel rounded px-2.5 py-2" />
            </CameraControls>
          )}
          {cameraMode === 'sky' && <MySkyPanel survey={survey} onSatelliteSelect={select} getLink={getLink} />}
          {cameraMode === 'globe' && !hasPanel && <AboveMeButton survey={survey} onClick={showWhatIsAbove} />}
          {notice && <Notice text={notice} onDismiss={dismissNotice} />}
          <TimeBar />
        </div>
      </main>

      <FilterPanel
        isOpen={filterPanelOpen}
        filters={filters}
        categoryCounts={categoryCounts}
        onFilterChange={handleFilterChange}
      />

      {isStarlinkSelected
        ? <StarlinkDetail satellite={selectedSatellite} onClose={deselect} />
        : <SatelliteDetail satellite={selectedSatellite} onClose={deselect} />}

      <ArtemisDetail
        isOpen={showArtemisDetail}
        onClose={closeArtemisPanel}
        elapsedHours={simElapsedHours}
        isPlayback={isArtemisPlayback}
        onPlaybackToggle={handlePlaybackToggle}
      />

      {hover && hover.satellite.id !== selectedSatellite?.id && (
        <SatelliteTooltip satellite={hover.satellite} x={hover.x} y={hover.y} />
      )}

      <StatusBar
        overheadCount={overheadCount}
        onOverheadClick={showWhatIsAbove}
        selectedSatellite={selectedSatellite}
        onSupportClick={() => setShowSupportModal(true)}
        onViewListClick={() => setFilterPanelOpen(previous => !previous)}
        onEventsClick={() => setEventsPanelOpen(previous => !previous)}
      />

      {/* Space Events Panel — launches, EVAs, conjunctions, live DSN */}
      <SpaceEventsPanel isOpen={eventsPanelOpen} onClose={() => setEventsPanelOpen(false)} />

      {showSupportModal && <SupportModal onClose={() => setShowSupportModal(false)} />}
    </div>
  );
}
