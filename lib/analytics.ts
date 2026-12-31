/**
 * GA4 event tracking for Skyport.
 * Wraps gtag() with typed helpers for each trackable interaction.
 */

type GtagEvent = {
  event_category?: string;
  event_label?: string;
  [key: string]: string | number | boolean | undefined;
};

function trackEvent(eventName: string, params?: GtagEvent) {
  if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
    window.gtag('event', eventName, params);
  }
}

// ─── Start Page ─────────────────────────────────────────────

/** How someone left the start page: to the globe, to their own sky, or on the ride to space. */
export function trackStart(choice: 'globe' | 'sky' | 'ride') {
  trackEvent('start_choice', { event_category: 'start', choice });
}

// ─── The ride and the picture of tonight's sky ──────────────

/** How far people get on the ride to space. */
export function trackRide(step: 'open' | 'depart' | 'arrive') {
  trackEvent('ride', { event_category: 'ride', step });
}

/** How far people get on the flight of Starship. */
export function trackStarship(step: 'open' | 'launch' | 'home') {
  trackEvent('starship', { event_category: 'starship', step });
}

/** The same flight in VR: behind the lenses of a viewer, or with the phone as a window. */
export function trackVr(step: 'choose' | 'start' | 'home', mode?: 'viewer' | 'window') {
  trackEvent('vr', { event_category: 'starship', step, mode });
}

/** How far people get when they point their phone at the sky. */
export function trackPoint(step: 'open' | 'start' | 'camera' | 'found') {
  trackEvent('point', { event_category: 'point', step });
}

/** What people do on the page of a city. */
export function trackCity(step: 'calendar' | 'google' | 'follow', city: string) {
  trackEvent('city_page', { event_category: 'city', step, city });
}

/** A picture or video that was made to be shared, and what became of it. */
export function trackCreation(kind: 'ride' | 'tonight' | 'starship', medium: 'picture' | 'video', outcome: string) {
  trackEvent('creation', { event_category: 'share', kind, medium, outcome });
}

// ─── Satellite Interactions ─────────────────────────────────

export function trackSatelliteClick(name: string, category: string, orbit: string, registryId?: string) {
  trackEvent('satellite_click', {
    event_category: 'satellite',
    satellite_name: name,
    satellite_category: category,
    orbit_type: orbit,
    registry_id: registryId || 'generic',
  });
}

export function trackMoonClick() {
  trackEvent('moon_click', { event_category: 'celestial' });
}

// ─── Orbit Zone Interactions ────────────────────────────────

export function trackOrbitZoneClick(zone: string) {
  trackEvent('orbit_zone_click', {
    event_category: 'orbit_zone',
    zone_name: zone,
  });
}

// ─── Filter Interactions ────────────────────────────────────

export function trackFilterToggle(category: string, enabled: boolean) {
  trackEvent('filter_toggle', {
    event_category: 'filter',
    filter_category: category,
    filter_enabled: enabled,
  });
}

export function trackFilterPanelToggle(open: boolean) {
  trackEvent('filter_panel_toggle', {
    event_category: 'filter',
    panel_open: open,
  });
}

// ─── Satellite Data Feed Interactions ───────────────────────

export function trackDataFeedConnect(satellite: string, feedType: string, feedLabel: string) {
  trackEvent('data_feed_connect', {
    event_category: 'data_feed',
    satellite_name: satellite,
    feed_type: feedType,
    feed_label: feedLabel,
  });
}

export function trackAudioPlay(satellite: string, frequency?: string) {
  trackEvent('audio_play', {
    event_category: 'audio',
    satellite_name: satellite,
    frequency: frequency || 'unknown',
  });
}

export function trackAudioStop(satellite: string) {
  trackEvent('audio_stop', {
    event_category: 'audio',
    satellite_name: satellite,
  });
}

// ─── Search ─────────────────────────────────────────────────

export function trackSearch(query: string) {
  trackEvent('search', {
    event_category: 'search',
    search_term: query,
  });
}

// ─── YouTube / Video Stream ─────────────────────────────────

export function trackVideoStream(satellite: string, action: 'play' | 'next' | 'fallback') {
  trackEvent('video_stream', {
    event_category: 'video',
    satellite_name: satellite,
    video_action: action,
  });
}

// ─── Sharing, the first button and alerts ───────────────────

export function trackShare(title: string) {
  trackEvent('share', { event_category: 'share', item_name: title });
}

export function trackSharedLinkOpen(target: string) {
  trackEvent('shared_link_open', { event_category: 'share', item_name: target });
}

export function trackAboveMe() {
  trackEvent('above_me_click', { event_category: 'my_sky' });
}

export function trackPassAlerts(enabled: boolean) {
  trackEvent('pass_alerts', { event_category: 'my_sky', alerts_enabled: enabled });
}
