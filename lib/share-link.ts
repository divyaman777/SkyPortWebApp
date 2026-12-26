/**
 * share-link.ts
 *
 * What the user is looking at, as the query of a link:
 *   ?sat=iss&view=cupola            a satellite, by registry id or catalogue number, and the camera
 *   ?view=sky                       the visitor's own sky; never the sender's location
 *   ?sim=artemis-ii                 a simulation
 *   ?sat=101512&t=20261226T143000Z  a moment (UTC) other than now
 * Views that are the default for what is selected are left out.
 */

import { REGISTRY_BY_NORAD } from './satellite-registry';
import { CAMERA_MODES, type CameraMode } from './view-store';

export interface SharedView {
  /** A registry id such as 'iss', or a catalogue number. */
  satellite: string | null;
  /** Null for the default view of whatever is selected. */
  cameraMode: CameraMode | null;
  simulations: string[];
  /** Null for now. */
  time: Date | null;
}

const PARAMS = ['sat', 'view', 'sim', 't'];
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

/** Links get cut short and mistyped, so whatever makes no sense is left out. */
export function parseSharedView(query: string): SharedView {
  const params = new URLSearchParams(query);
  const mode = CAMERA_MODES.find(known => known === params.get('view')?.toLowerCase()) ?? null;
  const simulations = [...new Set(params.getAll('sim').map(id => id.toLowerCase()))];
  const isArtemis = simulations.includes(ARTEMIS);
  const satellite = normalizeSatellite(params.get('sat') ?? '') ?? (mode === 'cupola' ? 'iss' : null);
  return {
    satellite,
    cameraMode: mode && isViewPossible(mode, satellite, isArtemis) ? mode : null,
    simulations,
    time: isArtemis ? null : parseTime(params.get('t')), // the replay sets its own dates
  };
}

export const isDefaultView = (view: SharedView): boolean =>
  !view.satellite && !view.cameraMode && view.simulations.length === 0 && !view.time;

// ─── Writing ─────────────────────────────────────────────────

export interface CurrentView {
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
  PARAMS.forEach(name => params.delete(name));
  if (view.satellite) params.set('sat', view.satellite.registryId ?? String(view.satellite.noradId));
  if (view.cameraMode !== defaultMode(view)) params.set('view', view.cameraMode);
  view.simulations.forEach(id => params.append('sim', id));
  if (time) params.set('t', compactTime(time));
  const query = params.toString();
  return query && `?${query}`;
}
