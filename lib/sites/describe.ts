/** Fact-sheet sizes in plain words. */

import type { Hardware, Rocket } from './site-data';

/** The sizes worth reading, most telling first. */
const DIMENSIONS: Record<string, string> = {
  dishDiameterM: 'dish', reflectorDiameterM: 'dish', apertureDiameterM: 'dish', reflectorLongAxisM: 'dish, long side', reflectorShortAxisM: 'dish, short side',
  primaryMirrorM: 'main mirror', ringDiameterM: 'ring', armLengthM: 'each arm', cylinderLengthM: 'each trough, length', cylinderWidthM: 'each trough, width',
  overallHeightM: 'height', maxHeightM: 'height', totalBuildingHeightM: 'height', domeTopHeightM: 'height', enclosureHeightM: 'building height', buildingHeightM: 'building height',
  heightM: 'height', tallestHeightM: 'tallest', lengthM: 'length', widthM: 'width', depthM: 'depth', towerHeightM: 'tower',
  domeDiameterM: 'dome', enclosureDiameterM: 'building width', enclosureBaseDiameterM: 'base width', subreflectorDiameterM: 'second mirror', secondaryMirrorM: 'second mirror', secondaryDiameterM: 'second mirror',
  stationDiameterM: 'each station', tileWidthM: 'each tile', elementHeightM: 'panel height', maxDistanceFromCentreM: 'farthest from the centre', maxBaselineM: 'farthest apart',
};
const SHOWN = 4;

function metres(value: number): string {
  if (value >= 1000) return `${(value / 1000).toLocaleString('en-US', { maximumFractionDigits: 1 })} km`;
  if (value < 1) return `${(value * 100).toLocaleString('en-US', { maximumFractionDigits: 1 })} cm`;
  return `${value.toLocaleString('en-US', { maximumFractionDigits: 1 })} m`;
}

/** "dish 70 m, height 73 m"; empty when no size is published. */
export function describeSize({ dims }: Pick<Hardware, 'dims'>): string {
  const seen = new Set<string>();
  const parts = Object.entries(DIMENSIONS).flatMap(([key, label]) => {
    const value = dims[key];
    if (value == null || seen.has(label)) return [];
    seen.add(label);
    return [`${label} ${metres(value)}`];
  });
  return parts.slice(0, SHOWN).join(', ');
}

const TONNE_FORCE_KN = 9.80665;
const number = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: 1 });

export function rocketRows({ dims, massAtLiftoffT, thrustAtLiftoffKN, payloadLeoKg, firstFlight, stages, maker }: Rocket): [label: string, value: string][] {
  const engines = stages.map(({ engines: name, engineCount }) => (engineCount ? `${engineCount} × ${name}` : name));
  const rows: [string, string | null | false][] = [
    ['Built by', maker],
    ['First flight', firstFlight],
    ['Height', dims.heightM !== null && metres(dims.heightM)],
    ['Weight at launch', massAtLiftoffT !== null && `${number(massAtLiftoffT)} tonnes`],
    ['Thrust at launch', thrustAtLiftoffKN !== null && `${number(thrustAtLiftoffKN)} kN, enough to lift ${number(Math.round(thrustAtLiftoffKN / TONNE_FORCE_KN))} tonnes`],
    ['Can carry to low orbit', payloadLeoKg !== null && `${number(payloadLeoKg / 1000)} tonnes`],
    ['Engines, bottom to top', engines.join('; ')],
  ];
  return rows.filter((row): row is [string, string] => !!row[1]);
}
