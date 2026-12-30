/**
 * share-link.ts
 *
 * What the user is looking at, as the query of a link:
 *   ?sat=iss&view=cupola            a satellite, by registry id or catalogue number, and the camera
 *   ?view=sky                       the visitor's own sky; never the sender's location
 *   ?sim=artemis-ii                 a simulation
 *   ?sat=101512&t=20261226T143000Z  a moment (UTC) other than now
 *   ?world=saturn                   a world or a craft in the solar system, with or without a moment
 *   ?world=m42                      a nebula, a star cluster or another galaxy
 *   ?site=ksc-lc-39b                a space site on the ground
 *   ?open=ride                      the ride to space; ?open=tonight is the picture of tonight's sky
 *   ?open=starship                  the flight of Starship; ?open=point is the sky finder
 *   ?landing=apollo-11              a landing place on the Moon or Mars, or a craft there (yutu)
 * Views that are the default for what is selected are left out.
 */

import { getLandingPlace, landingPlaceOf } from './landing/places';
import { REGISTRY_BY_NORAD, REGISTRY_MAP } from './satellite-registry';
import { FEATURE_PARAM, FEATURES, PLACE_PARAMS, SHARED_VIEW_PARAMS, type Feature, type PlaceWorld } from './share-params';
import { getBody } from './solar/bodies';
import { getDeepSkyObject } from './solar/deep-sky';
import { getSite } from './sites/places';
import { CAMERA_MODES, type CameraMode } from './view-store';

/** Somewhere away from the globe. */
export interface SharedPlace {
  world: PlaceWorld;
  /** Of a solar system body, a deep sky object, a site, a landing place or what stands on one. */
  id: string;
}

export interface SharedView {
  /** Null for the Earth view, which the other fields describe. */
  place: SharedPlace | null;
  feature: Feature | null;
  /** A registry id such as 'iss', or a catalogue number. */
  satellite: string | null;
  /** Null for the default view of whatever is selected. */
  cameraMode: CameraMode | null;
  simulations: string[];
  /** Null for now. */
  time: Date | null;
}

const ARTEMIS = 'artemis-ii';

// ─── Reading ─────────────────────────────────────────────────

/** "ISS", "iss" and "25544" all mean the registry's 'iss'. */
function normalizeSatellite(value: string): string | null {
  const id = value.trim().toLowerCase();
  if (!/^\d+$/.test(id)) return id || null;
  const noradId = Number(id);
  return REGISTRY_BY_NORAD.get(noradId)?.id ?? String(noradId);
}

function parseTime(value: string | null): Date | null {
  const match = value?.match(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/);
  if (!match) return null;
  const [, year, month, day, hour, minute, second] = match;
  const date = new Date(`${year}-${month}-${day}T${hour}:${minute}:${second}Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Can this view be opened, given what else the link selects? */
function isViewPossible(mode: CameraMode, satellite: string | null, isArtemis: boolean): boolean {
  switch (mode) {
    case 'globe':
    case 'sky': return true;
    case 'mission': return isArtemis && !satellite;
    case 'cupola': return satellite === 'iss';
    default: return satellite !== null || isArtemis;
  }
}

function parsePlace(params: URLSearchParams): SharedPlace | null {
  const idIn = (world: SharedPlace['world']) => params.get(PLACE_PARAMS[world])?.toLowerCase() ?? '';
  const places: [SharedPlace['world'], boolean][] = [
    ['solar', !!getBody(idIn('solar')) || !!getDeepSkyObject(idIn('solar'))],
    ['site', !!getSite(idIn('site'))],
    ['landing', !!(getLandingPlace(idIn('landing')) ?? landingPlaceOf(idIn('landing')))],
  ];
  const world = places.find(([, isKnown]) => isKnown)?.[0];
  return world ? { world, id: idIn(world) } : null;
}

/** Links get cut short and mistyped, so whatever makes no sense is left out. */
export function parseSharedView(query: string): SharedView {
  const params = new URLSearchParams(query);
  const feature = FEATURES.find(known => known === params.get(FEATURE_PARAM)?.toLowerCase()) ?? null;
  if (feature) return { place: null, feature, satellite: null, cameraMode: null, simulations: [], time: null };
  const place = parsePlace(params);
  if (place) return { place, feature: null, satellite: null, cameraMode: null, simulations: [], time: place.world === 'solar' ? parseTime(params.get('t')) : null };
  const mode = CAMERA_MODES.find(known => known === params.get('view')?.toLowerCase()) ?? null;
  const simulations = [...new Set(params.getAll('sim').map(id => id.toLowerCase()))];
  const isArtemis = simulations.includes(ARTEMIS);
  const satellite = normalizeSatellite(params.get('sat') ?? '') ?? (mode === 'cupola' ? 'iss' : null);
  return {
    place: null,
    feature: null,
    satellite,
    cameraMode: mode && isViewPossible(mode, satellite, isArtemis) ? mode : null,
    simulations,
    time: isArtemis ? null : parseTime(params.get('t')), // the replay sets its own dates
  };
}

export const isDefaultView = (view: SharedView): boolean =>
  !view.place && !view.feature && !view.satellite && !view.cameraMode && view.simulations.length === 0 && !view.time;

const FEATURE_NAMES: Record<Feature, string> = { ride: 'the ride to space', tonight: 'your sky tonight', starship: 'the flight of Starship', point: 'the sky finder' };

/** What a link leads to, if that has a name we know without the catalogue. */
export function nameOf({ place, feature, satellite }: SharedView): string | null {
  if (feature) return FEATURE_NAMES[feature];
  if (!place) return (satellite && REGISTRY_MAP.get(satellite)?.name) ?? null;
  const { world, id } = place;
  switch (world) {
    case 'solar': return (getBody(id) ?? getDeepSkyObject(id))?.name ?? null;
    case 'site': return getSite(id)?.name ?? null;
    case 'landing': return (getLandingPlace(id) ?? getBody(id))?.name ?? null;
  }
}

// ─── Writing ─────────────────────────────────────────────────

export interface CurrentView {
  /** Covers everything else while open. */
  place?: SharedPlace | null;
  /** Lies over the globe while open. */
  feature?: Feature | null;
  satellite: { registryId?: string; noradId: number } | null;
  cameraMode: CameraMode;
  simulations: string[];
}

function defaultMode(view: CurrentView): CameraMode {
  if (view.satellite) return 'orbit';
  return view.simulations.includes(ARTEMIS) ? 'mission' : 'globe';
}

const compactTime = (date: Date): string => date.toISOString().slice(0, 19).replace(/[-:]/g, '') + 'Z';

/**
 * The query for `view`, "" if there is nothing to say. Parameters in `existing`
 * that are not ours, such as campaign tags, are kept.
 */
export function toQuery(view: CurrentView, time: Date | null = null, existing = ''): string {
  const params = new URLSearchParams(existing);
  SHARED_VIEW_PARAMS.forEach(name => params.delete(name));
  if (view.feature) {
    params.set(FEATURE_PARAM, view.feature);
  } else if (view.place) {
    params.set(PLACE_PARAMS[view.place.world], view.place.id);
  } else {
    if (view.satellite) params.set('sat', view.satellite.registryId ?? String(view.satellite.noradId));
    if (view.cameraMode !== defaultMode(view)) params.set('view', view.cameraMode);
    view.simulations.forEach(id => params.append('sim', id));
  }
  if (time) params.set('t', compactTime(time));
  const query = params.toString();
  return query && `?${query}`;
}
