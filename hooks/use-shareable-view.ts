'use client';

/**
 * Keeps the address bar and the app in step: opens what a shared link asks for,
 * then keeps the address pointing at whatever is on screen.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { trackSharedLinkOpen } from '@/lib/analytics';
import { loadCatalog, toSatellite } from '@/lib/catalog';
import type { Satellite } from '@/lib/satellite-data';
import { isDefaultView, nameOf, parseSharedView, toQuery, type SharedView } from '@/lib/share-link';
import { getClockSnapshot, getSimDate, MAX_OFFSET_MS, seekClock } from '@/lib/sim-clock';
import { setDestination } from '@/lib/start/start-store';
import { getView, setView, useView, type CameraMode } from '@/lib/view-store';
import { getOpenFeature, openFeature, useOpenFeature } from './use-open-feature';
import { getOpenPlace, openPlace, useOpenPlaceKey } from './use-open-place';

const opening = (view: SharedView): string => {
  const name = nameOf(view);
  return name ? `Opening ${name}…` : 'Finding this satellite…';
};
const NOT_FOUND = 'The satellite in this link was not found. It may have left orbit, or the link may be incomplete.';
const LIST_UNAVAILABLE = 'The satellite list did not load, so this link cannot be opened. Check your connection and try again.';
const TOO_FAR = 'This link is for a time more than 7 days away, too far to predict. Showing the sky as it is now.';

interface ShareableViewOptions {
  /** The hand-modelled satellites and the Moon; empty until their orbits are known. */
  tracked: Satellite[];
  selected: Satellite | null;
  simulations: string[];
  openSatellite: (satellite: Satellite) => void;
  openSimulation: (id: string) => void;
  knownSimulations: string[];
}

export function useShareableView(options: ShareableViewOptions) {
  const { cameraMode } = useView();
  const placeKey = useOpenPlaceKey();
  const feature = useOpenFeature();
  const latest = useRef(options);
  latest.current = options;
  const hasStarted = useRef(false);
  const keepsAddress = useRef(false); // a link that failed to load must survive a reload
  const [isLinkOpened, setIsLinkOpened] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // ── The link → the app, once ──
  const isLoaded = options.tracked.length > 0;
  useEffect(() => {
    if (hasStarted.current) return;
    const view = parseSharedView(window.location.search);
    const standsAlone = view.place !== null || view.feature !== null; // can be opened without the satellites
    if (!isLoaded && !standsAlone) {
      setDestination(nameOf(view));
      if (view.satellite) setNotice(opening(view)); // the globe may be there before them
      return;
    }
    hasStarted.current = true;
    setDestination(nameOf(view));
    if (hasMovedOn(latest.current.selected) && !standsAlone) {
      setNotice(null);
      setIsLinkOpened(true);
      return;
    }

    const openLink = async (view: SharedView): Promise<string | null> => {
      if (view.feature) {
        openFeature(view.feature);
        return null;
      }
      if (view.place) {
        openPlace(view.place, view.time);
        return null;
      }
      const { openSimulation, knownSimulations } = latest.current;
      view.simulations.filter(id => knownSimulations.includes(id)).forEach(openSimulation);
      const timeProblem = openMoment(view.time);
      if (view.satellite) {
        const satelliteProblem = await openSharedSatellite(view.satellite);
        if (satelliteProblem) return satelliteProblem;
      }
      if (view.cameraMode) setView({ cameraMode: view.cameraMode });
      return timeProblem;
    };

    const openSharedSatellite = async (token: string): Promise<string | null> => {
      const { tracked, openSatellite } = latest.current;
      const known = tracked.find(satellite => satellite.registryId === token);
      if (known) {
        openSatellite(known);
        return null;
      }
      setNotice(opening(view));
      const modeBefore = getView().cameraMode;
      const catalog = await loadCatalog();
      if (hasMovedOn(latest.current.selected, modeBefore)) return null;
      if (!catalog) {
        keepsAddress.current = true;
        return LIST_UNAVAILABLE;
      }
      const entry = catalog.entries.find(({ noradId }) => String(noradId) === token);
      if (!entry) return NOT_FOUND;
      openSatellite(toSatellite(entry));
      return null;
    };

    if (!isDefaultView(view)) trackSharedLinkOpen(view.feature ?? view.place?.id ?? view.satellite ?? view.cameraMode ?? 'moment');
    openLink(view)
      .then(setNotice)
      .finally(() => setIsLinkOpened(true));
  }, [isLoaded]);

  // ── The app → the address ──
  const currentQuery = useCallback((time: Date | null, existing?: string) => {
    const { selected, simulations } = latest.current;
    return toQuery({ place: getOpenPlace(), feature: getOpenFeature(), satellite: selected, cameraMode: getView().cameraMode, simulations }, time, existing);
  }, []);

  const { selected, simulations } = options;
  useEffect(() => {
    if (!isLinkOpened) return;
    if (keepsAddress.current) {
      keepsAddress.current = false;
      return;
    }
    const { pathname, search, hash } = window.location;
    const query = currentQuery(null, search);
    if (query === search) return;
    // Straight from the prototype: Google Analytics wraps history.replaceState,
    // and would count every satellite someone looks at as another page view
    History.prototype.replaceState.call(window.history, window.history.state, '', pathname + query + hash);
  }, [isLinkOpened, placeKey, feature, selected?.id, cameraMode, simulations, currentQuery]);

  /** A link to what is on screen, with the moment if the clock is not simply on now. */
  const getLink = useCallback(() => {
    const clock = getClockSnapshot();
    const time = clock.live || clock.replaying ? null : getSimDate();
    return window.location.origin + window.location.pathname + currentQuery(time);
  }, [currentQuery]);

  const dismissNotice = useCallback(() => setNotice(null), []);
  return { getLink, notice, dismissNotice };
}

/** Someone who has opened something else meanwhile must not be pulled back. */
const hasMovedOn = (selected: Satellite | null, modeBefore: CameraMode = 'globe'): boolean =>
  selected !== null || getView().cameraMode !== modeBefore || getOpenPlace() !== null;

/** Moves the clock to a shared moment; returns why it could not. */
function openMoment(time: Date | null): string | null {
  if (!time) return null;
  if (Math.abs(time.getTime() - Date.now()) > MAX_OFFSET_MS) return TOO_FAR;
  seekClock(time);
  return null;
}
