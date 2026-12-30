'use client';

/** The place away from the globe that is on screen, and links to it. */

import { useSyncExternalStore } from 'react';
import { toQuery, type SharedPlace } from '@/lib/share-link';
import { getLandingView, subscribeLandingView, visitLanding } from '@/lib/landing/landing-store';
import { getLandingPlace, landingPlaceOf } from '@/lib/landing/places';
import { getSiteView, subscribeSiteView, visitSite } from '@/lib/sites/site-store';
import { getDeepSkyObject } from '@/lib/solar/deep-sky';
import { getSolarClock, getSolarTime, seekSolar } from '@/lib/solar/solar-clock';
import { getSolarView, subscribeSolarView, viewDeepSky, visitBody } from '@/lib/solar/solar-store';
import { getWorld, openWorld, subscribeWorld } from '@/lib/world-store';

const EARTH = '';

/** The place stands for its main craft. */
function landingId(): string {
  const { placeId, craftId } = getLandingView();
  return getLandingPlace(placeId)?.craft[0] === craftId ? placeId : craftId;
}

/** As text, so that the page only draws again when the place changes. */
function snapshot(): string {
  switch (getWorld()) {
    case 'solar': return `solar/${getSolarView().deepSkyId ?? getSolarView().focusId}`;
    case 'site': return `site/${getSiteView().siteId}`;
    case 'landing': return `landing/${landingId()}`;
    case 'earth':
    case 'ride':
    case 'starship':
    case 'point': return EARTH;
  }
}

function subscribe(listener: () => void): () => void {
  const stops = [subscribeWorld, subscribeSolarView, subscribeSiteView, subscribeLandingView].map(subscribeTo => subscribeTo(listener));
  return () => stops.forEach(stop => stop());
}

export function getOpenPlace(): SharedPlace | null {
  const [world, id] = snapshot().split('/');
  return world === 'solar' || world === 'site' || world === 'landing' ? { world, id } : null;
}

/** Changes whenever `getOpenPlace` does. */
export const useOpenPlaceKey = (): string => useSyncExternalStore(subscribe, snapshot, () => EARTH);

export function openPlace({ world, id }: SharedPlace, time: Date | null): void {
  if (world === 'solar') {
    if (time) seekSolar(time.getTime());
    if (getDeepSkyObject(id)) viewDeepSky(id);
    else visitBody(id);
  } else if (world === 'site') {
    visitSite(id);
  } else {
    const place = getLandingPlace(id);
    if (place) visitLanding(id);
    else visitLanding(landingPlaceOf(id)!.id, id);
  }
  openWorld(world);
}

/** With the moment, if the planets are not shown as they are now. */
export function getPlaceLink(): string {
  const place = getOpenPlace();
  const time = place?.world === 'solar' && !getSolarClock().live ? new Date(getSolarTime()) : null;
  return window.location.origin + window.location.pathname + toQuery({ place, satellite: null, cameraMode: 'globe', simulations: [] }, time);
}
