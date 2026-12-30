'use client';

/** The 3D scene. Its parts live in components/scene/; this wires them together. */

import { Suspense, useCallback, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import type * as THREE from 'three';
import { getOrionState } from '@/lib/artemis-data';
import { catalogId, toSatellite, useCatalog } from '@/lib/catalog';
import type { Satellite, SatelliteCategory } from '@/lib/satellite-data';
import { getGMST, getStateVector } from '@/lib/satellite-engine';
import { getFrameDate } from '@/lib/sim-clock';
import { getStart } from '@/lib/start/start-store';
import { getView, setView, useView } from '@/lib/view-store';
import { visitSite } from '@/lib/sites/site-store';
import { useTonightOpen } from '@/lib/tonight/tonight-store';
import { openWorld, useWorld } from '@/lib/world-store';
import { ArtemisSimulation, ORION_SIZE } from '@/components/simulations/artemis-ii-simulation';
import { Aurora } from './scene/aurora';
import { CameraRig, type CameraFocus } from './scene/camera-rig';
import { CatalogLayer, type CatalogPicker } from './scene/catalog-layer';
import { OVERVIEW_EXPOSURE } from './scene/earth-glsl';
import { advanceFrame } from './scene/frame-state';
import { isTap } from './scene/pointer';
import { HorizonLabels } from './scene/horizon-labels';
import { HoloEarth } from './scene/holo-earth';
import { Lights } from './scene/lights';
import { Meteors } from './scene/meteors';
import { Moon } from './scene/moon';
import { OrbitZones } from './scene/orbit-zones';
import { PostEffects } from './scene/post-effects';
import { Atmosphere, EarthSurface } from './scene/realistic-earth';
import { closeUpSize, Satellites } from './scene/satellites';
import { SiteMarkers, type SitePicker } from './scene/site-markers';
import { Sky } from './scene/sky';
import { BordersAndGrid, ObserverMarker, UserPresenceDots } from './scene/surface-markers';

export interface EarthSceneProps {
  satellites: Satellite[];
  selectedSatellite: Satellite | null;
  onSatelliteClick: (satellite: Satellite) => void;
  onSatelliteHover: (satellite: Satellite | null, x: number, y: number) => void;
  onMoonClick: () => void;
  onBackgroundClick: () => void;
  filters: Record<SatelliteCategory, boolean>;
  /** Search text applied to the full catalogue. */
  searchQuery: string;
  isArtemisActive: boolean;
  onSimElapsedUpdate: (hours: number) => void;
  onOrionClick: () => void;
  isOrionSelected: boolean;
  isPlayback: boolean;
  isStarlinkActive: boolean;
}

/** Latches the time and Sun before anything else in the frame reads them. */
function FrameClock() {
  useFrame((_, delta) => advanceFrame(delta), -100);
  return null;
}

/** In 'auto' quality, settle for the lighter mode if frames come too slowly. */
const SLOW_FPS = 28;
const PATIENCE_SECONDS = 6;

function QualityGuard() {
  const slowFor = useRef(0);
  useFrame((_, delta) => {
    const view = getView();
    if (view.qualityPreference !== 'auto' || view.quality === 'low' || delta > 0.5) return;
    slowFor.current = Math.max(0, slowFor.current + (delta > 1 / SLOW_FPS ? delta : -delta));
    if (slowFor.current > PATIENCE_SECONDS) setView({ quality: 'low' });
  });
  return null;
}

function Earth({ onClick, sitePicker }: { onClick: (x: number, y: number) => void; sitePicker: { current: SitePicker | null } }) {
  const ground = useRef<THREE.Group>(null);
  const { earthStyle } = useView();
  const isReal = earthStyle === 'real';

  useFrame(() => {
    if (ground.current) ground.current.rotation.y = getGMST(getFrameDate());
  });

  return (
    <>
      {/* Having handlers makes the globe solid: nothing behind it can be clicked */}
      <group
        ref={ground}
        onClick={e => { e.stopPropagation(); if (isTap(e)) onClick(e.nativeEvent.clientX, e.nativeEvent.clientY); }}
        onPointerOver={e => e.stopPropagation()}
      >
        {isReal ? <EarthSurface /> : <HoloEarth />}
      </group>
      <GroundFixed sitePicker={sitePicker} />
      {isReal && <Atmosphere />}
    </>
  );
}

/** Overlays that turn with the Earth but never intercept the pointer. */
function GroundFixed({ sitePicker }: { sitePicker: { current: SitePicker | null } }) {
  const ground = useRef<THREE.Group>(null);
  useFrame(() => {
    if (ground.current) ground.current.rotation.y = getGMST(getFrameDate());
  });
  return (
    <group ref={ground}>
      <BordersAndGrid />
      <Aurora />
      <UserPresenceDots />
      <ObserverMarker />
      <SiteMarkers picker={sitePicker} />
    </group>
  );
}

/** Hover feedback for catalogue points, which are too many for R3F events, and for the sites below them. */
const HOVER_INTERVAL_MS = 90;
const HOVER_RADIUS_PX = 7;
const CLICK_RADIUS_PX = 12;
const SITE_RADIUS_PX = 8;
const TOUCH_CLICK_RADIUS_PX = 16;
const TOUCH_SITE_RADIUS_PX = 15;
const isTouchScreen = () => window.matchMedia('(pointer: coarse)').matches;

function CatalogHover({ picker, sitePicker, onHover }: {
  picker: { current: CatalogPicker | null };
  sitePicker: { current: SitePicker | null };
  onHover: EarthSceneProps['onSatelliteHover'];
}) {
  const canvas = useThree(state => state.gl.domElement);
  useEffect(() => {
    let last = 0;
    let hoveredId: number | null = null;
    let hoveredPlace: string | undefined;
    const onMove = (e: PointerEvent) => {
      const now = performance.now();
      if (getStart().isWelcoming || e.buttons || e.pointerType === 'touch' || now - last < HOVER_INTERVAL_MS) return;
      last = now;
      const place = sitePicker.current?.pick(e.clientX, e.clientY, SITE_RADIUS_PX) ?? null;
      if (place?.id !== hoveredPlace) {
        hoveredPlace = place?.id;
        sitePicker.current?.hover(place);
        canvas.style.cursor = place ? 'pointer' : '';
      }
      const entry = place ? null : picker.current?.pick(e.clientX, e.clientY, HOVER_RADIUS_PX) ?? null;
      if ((entry?.noradId ?? null) === hoveredId) return;
      hoveredId = entry?.noradId ?? null;
      canvas.style.cursor = entry || place ? 'pointer' : '';
      if (entry) onHover(toSatellite(entry), e.clientX, e.clientY);
      else onHover(null, 0, 0);
    };
    canvas.addEventListener('pointermove', onMove);
    return () => canvas.removeEventListener('pointermove', onMove);
  }, [canvas, picker, sitePicker, onHover]);
  return null;
}

export function EarthScene({
  satellites, selectedSatellite, onSatelliteClick, onSatelliteHover, onMoonClick, onBackgroundClick,
  filters, searchQuery, isArtemisActive, onSimElapsedUpdate, onOrionClick, isOrionSelected, isPlayback,
  isStarlinkActive,
}: EarthSceneProps) {
  const { quality } = useView();
  const isElsewhere = useWorld() !== 'earth';
  const isTonightOpen = useTonightOpen();
  const catalog = useCatalog();
  const picker = useRef<CatalogPicker | null>(null);
  const sitePicker = useRef<SitePicker | null>(null);

  const matches = useMemo(() => {
    const query = searchQuery.trim().toUpperCase();
    if (!catalog || query.length < 2) return null;
    const found = new Set<number>();
    catalog.entries.forEach((entry, i) => {
      if (entry.name.includes(query) || String(entry.noradId).startsWith(query)) found.add(i);
    });
    return found;
  }, [catalog, searchQuery]);

  const handleBackground = useCallback((x: number, y: number) => {
    const isTouch = isTouchScreen();
    const place = sitePicker.current?.pick(x, y, isTouch ? TOUCH_SITE_RADIUS_PX : SITE_RADIUS_PX);
    if (place) {
      visitSite(place.sites[0].id);
      openWorld('site');
      return;
    }
    const entry = picker.current?.pick(x, y, isTouch ? TOUCH_CLICK_RADIUS_PX : CLICK_RADIUS_PX);
    if (entry && catalogId(entry.noradId) !== selectedSatellite?.id) onSatelliteClick(toSatellite(entry));
    else onBackgroundClick();
  }, [selectedSatellite, onSatelliteClick, onBackgroundClick]);

  const focus = useMemo<CameraFocus | null>(() => {
    if (isOrionSelected) return { id: 'orion', kind: 'deep-space', size: ORION_SIZE, getState: getOrionState };
    if (!selectedSatellite) return null;
    const { id, noradId, special } = selectedSatellite;
    const kind = special === 'MOON' ? 'moon' : special === 'L2_POINT' ? 'deep-space' : 'satellite';
    const isWide = selectedSatellite.category === 'SPACE_STATION';
    return { id, kind, size: closeUpSize(selectedSatellite), isWide, getState: date => getStateVector({ noradId, special }, date) };
  }, [isOrionSelected, selectedSatellite?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Canvas
      frameloop={isElsewhere || isTonightOpen ? 'never' : 'always'} // rest while something covers it
      camera={{ position: [0, 3, 10], fov: 45, far: 3000 }}
      dpr={quality === 'high' ? [1, 2] : [1, 1.5]}
      shadows={quality === 'high'}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMappingExposure: OVERVIEW_EXPOSURE }}
      onPointerMissed={e => handleBackground(e.clientX, e.clientY)}
    >
      <color attach="background" args={['#000000']} />
      <FrameClock />
      <CameraRig focus={focus} />
      <QualityGuard />
      <Lights />

      <Suspense fallback={null}>
        <Sky />
        <Earth onClick={handleBackground} sitePicker={sitePicker} />
        <Moon isSelected={selectedSatellite?.special === 'MOON'} onClick={onMoonClick} />
        <OrbitZones />
        <HorizonLabels />
        <Meteors />
        <Satellites
          satellites={satellites}
          selectedSatellite={selectedSatellite}
          onSatelliteClick={onSatelliteClick}
          onSatelliteHover={onSatelliteHover}
          filters={filters}
        />
        {catalog && (
          <CatalogLayer
            catalog={catalog}
            filters={filters}
            isStarlinkMode={isStarlinkActive}
            matches={matches}
            isAnySelected={selectedSatellite !== null}
            picker={picker}
          />
        )}
        <CatalogHover picker={picker} sitePicker={sitePicker} onHover={onSatelliteHover} />
        {isArtemisActive && (
          <ArtemisSimulation
            onElapsedUpdate={onSimElapsedUpdate}
            onOrionClick={onOrionClick}
            isOrionSelected={isOrionSelected}
            isPlayback={isPlayback}
          />
        )}
      </Suspense>

      {quality === 'high' && <PostEffects />}
    </Canvas>
  );
}
