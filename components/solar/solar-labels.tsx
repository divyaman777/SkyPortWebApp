'use client';

/**
 * Names on the sky: one button per body, moved every frame. Real page elements
 * rather than 3D text, so they stay sharp, can be tapped and reach screen readers.
 */

import * as THREE from 'three';
import { isPhone } from '@/lib/phone/phone';
import { BODIES, framingRadiusKm, LANDED, getBody, radiusKm, type SolarBody } from '@/lib/solar/bodies';
import { DEEP_SKY, DEEP_SKY_KINDS, photoAxes } from '@/lib/solar/deep-sky';
import { arrival, hostOf } from '@/lib/solar/ephemeris';
import { getSolarView, useSolarView, viewDeepSky, visitBody } from '@/lib/solar/solar-store';
import { pixelRadius, shownPosition, SKY_TURN, solarFrame, toScene } from './solar-frame';
import { telescope } from './telescope';

const PRIORITY: Record<SolarBody['kind'], number> = { star: 0, planet: 1, dwarf: 3, moon: 4, interstellar: 5, comet: 6, asteroid: 7, craft: 5, landed: 8 };
const LABEL_HEIGHT = 16;
const CHARACTER_WIDTH = 6.6;
const MOON_APART_PX = 16;
/** On a phone, names of small things keep this far from others. */
const PHONE_CLEARANCE = [34, 20];
const LEFTWARD_SHIFT = 31; // px: puts the dot of a name turned to the left where it was
const GROUND_FROM_PX = 90; // radius of a globe on which single places can be told apart
const DECLUTTER_EVERY = 5; // frames
const NAMED = [...BODIES, ...LANDED];
const LARGE = new Set(NAMED.filter(({ kind }) => PRIORITY[kind] <= PRIORITY.moon).map(({ id }) => id));
const BY_PRIORITY = [...NAMED].sort((a, b) => PRIORITY[a.kind] - PRIORITY[b.kind]);
/** Where there is room for few names, home is always one of them. */
const PHONE_PRIORITY = [getBody('earth')!, ...BY_PRIORITY.filter(({ id }) => id !== 'earth')];

const HIDDEN_BEYOND = 0.3; // of the turn to the telescope

interface Placed { x: number; y: number; distance: number; discPx: number }
type Box = [x0: number, y0: number, x1: number, y1: number];

/** What a name needs to be placed: worlds and what lies far behind them. */
interface Named { id: string; name: string }

const DEEP_SKY_DIRECTIONS = DEEP_SKY.map(object => ({ id: object.id, direction: new THREE.Vector3(...photoAxes(object).towards).applyQuaternion(SKY_TURN) }));

const position = new THREE.Vector3();
const ahead = new THREE.Vector3();

/** Whether the options and the distance leave room for this body at all. */
function isWanted(body: SolarBody, placed: Map<string, Placed>): boolean {
  const { showSpacecraft, showAsteroids, focusId, selectedId } = getSolarView();
  if (body.id === focusId || body.id === selectedId) return true;
  if (body.kind === 'landed') return showSpacecraft && (placed.get(body.parent!)?.discPx ?? 0) > GROUND_FROM_PX;
  const host = hostOf(body.id, solarFrame.days);
  if (body.kind === 'craft' && (!showSpacecraft || arrival(body.id, solarFrame.days))) return false;
  if (body.kind === 'asteroid' || body.kind === 'comet' || body.kind === 'interstellar') return showAsteroids;
  if (!host) return true;
  const [own, parent] = [placed.get(body.id), placed.get(host)];
  return !!own && !!parent && Math.hypot(own.x - parent.x, own.y - parent.y) > Math.max(MOON_APART_PX, parent.discPx * 1.05);
}

export class LabelBoard {
  private readonly elements = new Map<string, HTMLButtonElement>();
  private readonly shown = new Set<string>();
  /** Names that stand left of their dot, because something is in the way on the right. */
  private readonly leftward = new Set<string>();
  private frame = 0;

  register = (id: string) => (element: HTMLButtonElement | null) => {
    if (element) this.elements.set(id, element);
    else this.elements.delete(id);
  };

  /** Called by the scene once the camera has settled for this frame. */
  update(camera: THREE.Camera, width: number, height: number): void {
    if (telescope.share > HIDDEN_BEYOND) {
      this.elements.forEach(element => { element.style.visibility = 'hidden'; });
      return;
    }
    camera.getWorldDirection(ahead);
    const placed = new Map<string, Placed>();
    const place = (id: string, distance: number, discPx: number) => {
      if (position.dot(ahead) <= 0) return;
      position.project(camera);
      const [x, y] = [((position.x + 1) / 2) * width, ((1 - position.y) / 2) * height];
      if (x < -20 || x > width + 20 || y < -20 || y > height + 20) return;
      placed.set(id, { x, y, distance, discPx });
    };
    for (const body of NAMED) {
      if (body.kind === 'landed' && (placed.get(body.parent!)?.discPx ?? 0) < GROUND_FROM_PX) continue;
      const at = shownPosition(body.id, solarFrame.days);
      if (!at) continue;
      toScene(at, position);
      const distance = position.length();
      place(body.id, distance, pixelRadius(body.model && body.kind === 'craft' ? framingRadiusKm(body) : radiusKm(body) ?? 0, distance));
    }
    if (getSolarView().showDeepSky) {
      for (const { id, direction } of DEEP_SKY_DIRECTIONS) {
        position.copy(direction);
        place(id, Infinity, 0);
      }
    }
    if (this.frame++ % DECLUTTER_EVERY === 0) this.declutter(placed);
    for (const [id, element] of this.elements) {
      const place = placed.get(id);
      const isShown = !!place && this.shown.has(id);
      element.style.visibility = isShown ? 'visible' : 'hidden';
      if (!isShown) continue;
      // Once a world is a globe, its name moves below it and the dot goes
      const isGlobe = place.discPx > 3;
      const isLeft = !isGlobe && this.leftward.has(id);
      const x = isLeft ? `calc(${(place.x + LEFTWARD_SHIFT).toFixed(1)}px - 100%)` : `${place.x.toFixed(1)}px`;
      element.style.transform = `translate3d(${x}, ${place.y.toFixed(1)}px, 0)`;
      element.dataset.left = String(isLeft);
      element.dataset.globe = String(isGlobe);
      element.style.setProperty('--below', `${isGlobe ? Math.min(place.discPx, height * 0.4) + 12 : 0}px`);
    }
  }

  private declutter(placed: Map<string, Placed>): void {
    const { focusId, selectedId, showLabels } = getSolarView();
    const isNarrow = isPhone();
    const important = [selectedId, focusId].flatMap(id => (id ? [getBody(id)!] : []));
    const discs = [...placed.entries()].filter(([, { discPx }]) => discPx > 4);
    const taken: Box[] = [];
    this.shown.clear();
    const wanted: Named[] = [...[...important, ...(isNarrow ? PHONE_PRIORITY : BY_PRIORITY)].filter(body => isWanted(body, placed)), ...DEEP_SKY];
    for (const body of wanted) {
      const place = placed.get(body.id);
      if (!place || this.shown.has(body.id)) continue;
      if (place.discPx > solarFrame.pixelsPerTangent * 0.9) continue; // it fills the view: no name on top of it
      const isHidden = discs.some(([id, disc]) => id !== body.id && disc.distance < place.distance && Math.hypot(disc.x - place.x, disc.y - place.y) < disc.discPx);
      if (isHidden) continue;
      const width = showLabels ? body.name.length * CHARACTER_WIDTH + 16 : 8;
      const [top, bottom] = [place.y - LABEL_HEIGHT / 2, place.y + LABEL_HEIGHT / 2];
      const right: Box = [place.x - 6, top, place.x + width, bottom];
      const left: Box = [place.x - width + 8, top, place.x + 14, bottom];
      const isLarge = LARGE.has(body.id);
      const [apartX, apartY] = isNarrow && !isLarge ? PHONE_CLEARANCE : [0, 0];
      const isFree = (box: Box) => !taken.some(([x0, y0, x1, y1]) => box[0] - apartX < x1 && box[2] + apartX > x0 && box[1] - apartY < y1 && box[3] + apartY > y0);
      const sides = !isNarrow || !isLarge ? [right] : this.leftward.has(body.id) ? [left, right] : [right, left]; // where it was, if it can
      const free = sides.find(isFree);
      if (!free && body.id !== focusId && body.id !== selectedId) continue;
      if (free === left) this.leftward.add(body.id);
      else this.leftward.delete(body.id);
      taken.push(free ?? right);
      this.shown.add(body.id);
    }
  }
}

/** Beside its dot, or under the globe once there is one (LabelBoard sets --below). */
const BELOW_GLOBE = 'group-data-[globe=true]:absolute group-data-[globe=true]:left-4 group-data-[globe=true]:top-2 group-data-[globe=true]:[transform:translate(-50%,var(--below))]';

export function SolarLabels({ board }: { board: LabelBoard }) {
  const { showLabels, selectedId } = useSolarView();
  return (
    <div className="absolute inset-0 overflow-hidden [contain:strict] pointer-events-none font-mono" aria-label="Worlds in view">
      {NAMED.map(body => (
        <button
          key={body.id}
          ref={board.register(body.id)}
          onClick={() => visitBody(body.id)}
          title={`Fly to ${body.name}`}
          style={{ visibility: 'hidden', color: body.color }}
          className="group solar-label [text-shadow:0_0_4px_#000,0_0_8px_#000] absolute left-0 top-0 h-8 -mt-4 -ml-4 pl-4 pr-2 flex items-center gap-2 data-[left=true]:flex-row-reverse pointer-events-auto whitespace-nowrap text-[11px] will-change-transform"
        >
          <span
            className={`group-data-[globe=true]:hidden rounded-full flex-shrink-0 ${body.kind === 'planet' || body.kind === 'star' ? 'w-[7px] h-[7px]' : 'w-[5px] h-[5px]'} ${body.kind === 'craft' || body.kind === 'landed' ? 'rotate-45 !rounded-none' : ''} ${selectedId === body.id ? 'ring-2 ring-white/70' : ''}`}
            style={{ backgroundColor: body.color }}
          />
          <span className={`${BELOW_GLOBE} ${showLabels || selectedId === body.id ? '' : 'sr-only'} ${body.kind === 'planet' || body.kind === 'star' ? 'text-[12px]' : 'opacity-85'} group-hover:opacity-100 group-hover:underline`}>
            {body.name}
          </span>
        </button>
      ))}
      {DEEP_SKY.map(({ id, name, kind }) => (
        <button
          key={id}
          ref={board.register(id)}
          onClick={() => viewDeepSky(id)}
          title={`Look at the ${name}`}
          style={{ visibility: 'hidden', color: DEEP_SKY_KINDS[kind].color }}
          className="group solar-label [text-shadow:0_0_4px_#000,0_0_8px_#000] absolute left-0 top-0 h-8 -mt-4 -ml-4 pl-4 pr-2 flex items-center gap-2 pointer-events-auto whitespace-nowrap text-[10px] opacity-60 hover:opacity-100 will-change-transform"
        >
          <span className="w-[7px] h-[7px] rounded-full border border-current flex-shrink-0" />
          <span className={`${showLabels ? '' : 'sr-only'} group-hover:underline`}>{name}</span>
        </button>
      ))}
    </div>
  );
}
