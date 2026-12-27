/** Buildings that protect telescopes: which design stands for which building is decided in scripts/sites/models.mjs. */

import { bta } from './observatories/bta';
import { elt, ntt, vlt } from './observatories/chile';
import { aat, eso36, gtc, hale, mayall } from './observatories/classic';
import { het, salt } from './observatories/fixed-tilt';
import { growthIndia, hct } from './observatories/hanle';
import { devasthal, lbt, uh88 } from './observatories/highlands';
import { lamost } from './observatories/lamost';
import { baade, clay } from './observatories/magellan';
import { cfht, gemini, geminiNorth, irtf, jcmt, keck, subaru, ukirt } from './observatories/maunakea';
import type { EnclosureModel, EnclosureSizes } from './observatories/observatory';

const DESIGNS = {
  aat, baade, bta, cfht, clay, devasthal, elt, eso36, gemini, gtc, hale, hct, het, irtf, jcmt, keck, lamost, lbt, mayall, ntt, salt,
  subaru, uh88, ukirt, vlt, 'gemini-north': geminiNorth, 'growth-india': growthIndia,
} satisfies Record<string, (sizes: EnclosureSizes) => EnclosureModel>;

export interface EnclosureSpec extends EnclosureSizes { design: keyof typeof DESIGNS }

export const buildEnclosure = ({ design, ...sizes }: EnclosureSpec): EnclosureModel => DESIGNS[design](sizes);
