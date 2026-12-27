/** Steerable radio dishes: which design stands for which antenna is decided in scripts/sites/models.mjs. */

import { antennaFromFile } from './antenna-file';
import { alma, ata, gmrt, meerkat, vla } from './antennas/arrays';
import { beamWaveguide, dsnHef, esa35, turningHead35 } from './antennas/deep-space';
import { effelsberg, jiamusi, misasa, nobeyama, parkes, sardinia, tianma, usuda } from './antennas/giants';
import { iram30 } from './antennas/millimetre';
import type { AntennaSizes } from './antennas/sizes';
import { crossedAxes, flaredCylinder, hornFed, onBuilding, roundTower, slimPedestal, stoutPedestal, stubPedestal, taperedTower } from './antennas/stations';
import type { SteerableModel } from './steerable';

const DESIGNS = {
  // NASA's own models, true to scale
  'dsn-34m': () => antennaFromFile('dsn-34m'),
  'dsn-70m': () => antennaFromFile('dsn-70m'),
  alma, ata, effelsberg, gmrt, jiamusi, meerkat, misasa, nobeyama, parkes, sardinia, tianma, usuda, vla,
  'beam-waveguide': beamWaveguide,
  'dsn-hef': dsnHef,
  'esa-35m': esa35,
  'iram-30m': iram30,
  'turning-head-35m': turningHead35,
  'crossed-axes': crossedAxes,
  'flared-cylinder': flaredCylinder,
  'horn-fed': hornFed,
  'on-building': onBuilding,
  'round-tower': roundTower,
  'slim-pedestal': slimPedestal,
  'stout-pedestal': stoutPedestal,
  'stub-pedestal': stubPedestal,
  'tapered-tower': taperedTower,
} satisfies Record<string, (sizes: AntennaSizes) => SteerableModel>;

export interface DishSpec extends AntennaSizes { design: keyof typeof DESIGNS }

export const buildDish = ({ design, ...sizes }: DishSpec): SteerableModel => DESIGNS[design](sizes);
