/**
 * Craft that can be shown standing where they landed, as files in public/models/.
 * +X of a model is its front and +Y is up. Craft without an entry have no free
 * model that is true to the original: their place is only marked.
 */
export interface LandedModel {
  file: string;
  /** Metres: its widest side and its height. */
  size: [across: number, tall: number];
  /** What is left of it, where part of it flew home. */
  leftBehind?: { file: string; size: [across: number, tall: number] };
  /** Compass direction of its front, degrees; absent where it is not known. */
  heading?: number;
  /** Who made it and how exact it is; without it, the model is NASA's own. */
  note?: string;
}

/** The crews flew in from the east with the Sun behind them, and looked west on landing. The ladder is on that side. */
const WEST = 270;
const LUNAR_MODULE: LandedModel = { file: 'apollo-lm', size: [9.4, 7.3], leftBehind: { file: 'apollo-lm-descent', size: [9.4, 3.2] }, heading: WEST };
const LUNAR_ROVER: LandedModel = { file: 'lunar-rover', size: [3.7, 2.1], note: '3D model by Alex Maietta (CC0), made after NASA’s handbook of the rover.' };
const EXPLORATION_ROVER: LandedModel = { file: 'mer', size: [2.3, 1.6] };
const VIKING: LandedModel = { file: 'viking-lander', size: [3.9, 2.1] };

const OWN_NOTE = 'No exact 3D model of it is public. This one was built for SkyPort from its published size and from photos: the shape is right, small fittings are simplified.';
/** Made by scripts/models/landed-models.mjs. */
const own = (file: string, size: LandedModel['size']): LandedModel => ({ file, size, note: OWN_NOTE });
const SURVEYOR = own('surveyor', [4.2, 3]);
const CHANGE = own('change', [4.8, 2.8]);
const YUTU = own('yutu', [3.1, 1.5]);
const LUNA_SAMPLER = own('luna-sampler', [4.1, 2]);
const LUNA_RAMPS = own('luna-ramps', [6.3, 1.6]);

export const LANDED_MODELS: Readonly<Record<string, LandedModel>> = {
  'apollo-11-lm': LUNAR_MODULE,
  'apollo-12-lm': LUNAR_MODULE,
  'apollo-14-lm': LUNAR_MODULE,
  'apollo-15-lm': LUNAR_MODULE,
  'apollo-16-lm': LUNAR_MODULE,
  'apollo-17-lm': LUNAR_MODULE,
  'lrv-apollo-15': LUNAR_ROVER,
  'lrv-apollo-16': LUNAR_ROVER,
  'lrv-apollo-17': LUNAR_ROVER,
  'vikram-chandrayaan-3': { file: 'vikram', size: [4.6, 3.1], note: 'Simplified 3D model by Space Curiosity (CC BY 4.0).' },
  'luna-16': LUNA_SAMPLER,
  'luna-20': LUNA_SAMPLER,
  'luna-24': LUNA_SAMPLER,
  'luna-17': LUNA_RAMPS,
  'luna-21': LUNA_RAMPS,
  'lunokhod-1': own('lunokhod-1', [4.4, 1.9]),
  'lunokhod-2': own('lunokhod-2', [4.4, 1.9]),
  'pragyan-chandrayaan-3': { file: 'pragyan', size: [0.95, 0.9], note: 'Simplified 3D model by sohamr.sr (CC BY 4.0).' },
  'surveyor-3': SURVEYOR,
  'surveyor-7': SURVEYOR,
  'change-3': CHANGE,
  'change-4': CHANGE,
  yutu: YUTU,
  'yutu-2': YUTU,
  curiosity: { file: 'curiosity', size: [3.9, 2.2] },
  perseverance: { file: 'perseverance', size: [4.1, 2.2] },
  spirit: EXPLORATION_ROVER,
  opportunity: EXPLORATION_ROVER,
  insight: { file: 'insight', size: [6.1, 2.2] },
  zhurong: own('zhurong', [3, 1.85]),
  'viking-1': VIKING,
  'viking-2': VIKING,
};
