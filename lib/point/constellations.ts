/** Which constellation a spot belongs to, by the borders that astronomers have agreed on, and what its name means. */

import * as Astronomy from 'astronomy-engine';

/** The spelling of the International Astronomical Union, where the library that knows the borders has another one. */
const SPELLING: Record<string, string> = {
  Antila: 'Antlia', Bootes: 'Boötes', Camelopardis: 'Camelopardalis', 'Pisces Austrinus': 'Piscis Austrinus',
  // And where the drawn figures have
  'Corona Austrina': 'Corona Australis', 'Serpens Cauda': 'Serpens', 'Serpens Caput': 'Serpens',
};

export const officialName = (name: string): string => SPELLING[name] ?? name;

/** @param ra hours @param dec degrees, both of J2000 */
export const constellationOf = (ra: number, dec: number): string => officialName(Astronomy.Constellation((ra + 24) % 24, dec).name);

export const MEANINGS: Record<string, string> = {
  Andromeda: 'The Chained Princess', Antlia: 'The Air Pump', Apus: 'The Bird of Paradise', Aquarius: 'The Water Bearer', Aquila: 'The Eagle', Ara: 'The Altar',
  Aries: 'The Ram', Auriga: 'The Charioteer', Boötes: 'The Herdsman', Caelum: 'The Chisel', Camelopardalis: 'The Giraffe', Cancer: 'The Crab',
  'Canes Venatici': 'The Hunting Dogs', 'Canis Major': 'The Great Dog', 'Canis Minor': 'The Little Dog', Capricornus: 'The Sea Goat', Carina: 'The Keel',
  Cassiopeia: 'The Queen', Centaurus: 'The Centaur', Cepheus: 'The King', Cetus: 'The Whale', Chamaeleon: 'The Chameleon', Circinus: 'The Compasses',
  Columba: 'The Dove', 'Coma Berenices': 'Berenice’s Hair', 'Corona Australis': 'The Southern Crown', 'Corona Borealis': 'The Northern Crown', Corvus: 'The Crow',
  Crater: 'The Cup', Crux: 'The Southern Cross', Cygnus: 'The Swan', Delphinus: 'The Dolphin', Dorado: 'The Dolphinfish', Draco: 'The Dragon',
  Equuleus: 'The Little Horse', Eridanus: 'The River', Fornax: 'The Furnace', Gemini: 'The Twins', Grus: 'The Crane', Hercules: 'The Hero Hercules',
  Horologium: 'The Clock', Hydra: 'The Female Water Snake', Hydrus: 'The Male Water Snake', Indus: 'The Indian', Lacerta: 'The Lizard', Leo: 'The Lion',
  'Leo Minor': 'The Little Lion', Lepus: 'The Hare', Libra: 'The Scales', Lupus: 'The Wolf', Lynx: 'The Lynx', Lyra: 'The Lyre', Mensa: 'The Table Mountain',
  Microscopium: 'The Microscope', Monoceros: 'The Unicorn', Musca: 'The Fly', Norma: 'The Set Square', Octans: 'The Octant', Ophiuchus: 'The Serpent Bearer',
  Orion: 'The Hunter', Pavo: 'The Peacock', Pegasus: 'The Winged Horse', Perseus: 'The Hero Perseus', Phoenix: 'The Phoenix', Pictor: 'The Easel', Pisces: 'The Fishes',
  'Piscis Austrinus': 'The Southern Fish', Puppis: 'The Stern', Pyxis: 'The Ship’s Compass', Reticulum: 'The Reticle', Sagitta: 'The Arrow', Sagittarius: 'The Archer',
  Scorpius: 'The Scorpion', Sculptor: 'The Sculptor', Scutum: 'The Shield', Serpens: 'The Serpent', Sextans: 'The Sextant', Taurus: 'The Bull', Telescopium: 'The Telescope',
  Triangulum: 'The Triangle', 'Triangulum Australe': 'The Southern Triangle', Tucana: 'The Toucan', 'Ursa Major': 'The Great Bear', 'Ursa Minor': 'The Little Bear',
  Vela: 'The Sails', Virgo: 'The Maiden', Volans: 'The Flying Fish', Vulpecula: 'The Little Fox',
};
