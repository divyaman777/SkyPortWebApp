/**
 * The nebulae, star clusters and galaxies in the sky of the solar system view.
 *
 * Photos: ESO and NSF NOIRLab, both CC BY 4.0, which asks for the credit line
 * to be shown with the photo. Where the photo lies on the sky is measured from
 * its stars (measured.json), because about a third of the published positions
 * are off, some by almost a degree.
 */

const eso = id => `https://www.eso.org/public/images/${id}/`;
const noirlab = id => `https://noirlab.edu/public/images/${id}/`;

const LONG_EXPOSURE = 'A long exposure through colour filters. The eye sees far less light and hardly any colour.';
const INFRARED = 'An infrared photo: its colours stand for light the eye cannot see.';
const gasColours = colours => `The colours mark different gases: ${colours}. The eye sees far less light and hardly any colour.`;

/**
 * distance: light-years, to three figures, from `facts`.
 * crop: the part of the photo to keep, as shares [left, top, right, bottom].
 */
export const OBJECTS = [
  {
    id: 'm42', name: 'Orion Nebula', catalogue: 'M42', kind: 'nebula', constellation: 'Orion', distance: 1270, facts: 'https://arxiv.org/abs/2602.22048',
    about: 'A great cloud where stars are being born. You can see it without a telescope, in the sword below Orion’s belt.',
    photo: 'eso1103a', page: eso('eso1103a'), credit: 'ESO/Igor Chekalin', note: LONG_EXPOSURE,
  },
  {
    id: 'horsehead', name: 'Horsehead Nebula', catalogue: 'Barnard 33', kind: 'nebula', constellation: 'Orion', distance: 1260, facts: 'https://arxiv.org/abs/1610.01984',
    about: 'A dark cloud of dust standing in front of glowing hydrogen. The bright star off the left edge is the easternmost of Orion’s belt.',
    photo: 'noao0126a', page: noirlab('noao0126a'), credit: 'T.A.Rector (NOIRLab/NSF/AURA) and Hubble Heritage Team (STScI/AURA/NASA)', note: gasColours('red is hydrogen, green oxygen and blue sulphur'),
  },
  {
    id: 'm45', name: 'Pleiades', catalogue: 'M45', kind: 'cluster', constellation: 'Taurus', distance: 445, facts: 'https://gea.esac.esa.int/archive/',
    about: 'The Seven Sisters, a star cluster that is easy to see without a telescope. Dust around the brightest stars scatters their blue light.',
    photo: 'noao-m45', page: noirlab('noao-m45'), credit: 'NOIRLab/NSF/AURA/T.A. Rector (University of Alaska Anchorage), R. Cool (University of Arizona) and WIYN', note: LONG_EXPOSURE,
  },
  {
    id: 'm1', name: 'Crab Nebula', catalogue: 'M1', kind: 'remnant', constellation: 'Taurus', distance: 6200, facts: 'https://arxiv.org/abs/2306.01617',
    about: 'What is left of a star that blew up. In the year 1054 Chinese astronomers saw the explosion, even by day. A spinning neutron star still sits in the middle.',
    photo: 'eso9948f', page: eso('eso9948f'), credit: 'ESO', note: 'The colours are three filters: blue comes mostly from very fast electrons, green mostly from hydrogen and red from sulphur.',
  },
  {
    id: 'rosette', name: 'Rosette Nebula', catalogue: 'NGC 2237', kind: 'nebula', constellation: 'Monoceros', distance: 5050, facts: 'https://arxiv.org/abs/1807.02115',
    about: 'The young stars in the middle, the cluster NGC 2244, were born from this gas and now make it glow.',
    photo: 'noirlab2424a', page: noirlab('noirlab2424a'), credit: 'CTIO/NOIRLab/DOE/NSF/AURA. Image processing: T.A. Rector (University of Alaska Anchorage/NSF NOIRLab), D. de Martin & M. Zamani (NSF NOIRLab)', note: LONG_EXPOSURE,
  },
  {
    id: 'm31', name: 'Andromeda Galaxy', catalogue: 'M31', kind: 'galaxy', constellation: 'Andromeda', distance: 2_480_000, facts: 'https://arxiv.org/abs/2107.08029',
    about: 'The nearest large galaxy to our own and very similar to it in size. On a dark night you can see its middle without a telescope.',
    photo: 'noao-m31lgs_ubvIha', page: noirlab('noao-m31lgs_ubvIha'), credit: 'Local Group Survey Team and T.A. Rector (University of Alaska Anchorage)', note: LONG_EXPOSURE, crop: [0.1, 0, 0.9, 1],
  },
  {
    id: 'm33', name: 'Triangulum Galaxy', catalogue: 'M33', kind: 'galaxy', constellation: 'Triangulum', distance: 2_740_000, facts: 'https://arxiv.org/abs/2304.00037',
    about: 'The third largest galaxy in our neighbourhood, after Andromeda and our own Milky Way.',
    photo: 'noao-m33lgs_ubvIha', page: noirlab('noao-m33lgs_ubvIha'), credit: 'Local Group Survey Team and T.A. Rector (University of Alaska Anchorage)', note: LONG_EXPOSURE,
  },
  {
    id: 'm51', name: 'Whirlpool Galaxy', catalogue: 'M51', kind: 'galaxy', constellation: 'Canes Venatici', distance: 28_000_000, facts: 'https://arxiv.org/abs/1606.04120',
    about: 'A spiral galaxy seen face on. A bridge of stars and gas joins it to a smaller companion.',
    photo: 'noao1309a', page: noirlab('noao1309a'), credit: 'K. Rhode, M. Young and WIYN/NOIRLab/NSF/AURA', note: LONG_EXPOSURE, crop: [0.2, 0.22, 0.8, 0.9],
  },
  {
    id: 'm81', name: 'M81 and M82', catalogue: 'Bode’s Galaxy and the Cigar Galaxy', kind: 'galaxy', constellation: 'Ursa Major', distance: 11_700_000, facts: 'https://arxiv.org/abs/0905.3737',
    about: 'Two galaxies in one view. M81, on the right, is a large spiral. M82 is seen from the side and forms new stars unusually fast.',
    photo: 'noao-m81wideblock', page: noirlab('noao-m81wideblock'), credit: 'KPNO/NOIRLab/NSF/AURA/Adam Block', note: LONG_EXPOSURE, crop: [0.14, 0.3, 0.72, 0.88],
  },
  {
    id: 'm101', name: 'Pinwheel Galaxy', catalogue: 'M101', kind: 'galaxy', constellation: 'Ursa Major', distance: 21_300_000, facts: 'https://arxiv.org/abs/1908.06120',
    about: 'A spiral galaxy seen face on. The pink spots along its arms are clouds where stars are forming.',
    photo: 'noao-m101ubviha', page: noirlab('noao-m101ubviha'), credit: 'T.A. Rector (University of Alaska Anchorage) and H. Schweiker (WIYN and NOIRLab/NSF/AURA)', note: LONG_EXPOSURE,
  },
  {
    id: 'm104', name: 'Sombrero Galaxy', catalogue: 'M104', kind: 'galaxy', constellation: 'Virgo', distance: 31_200_000, facts: 'https://arxiv.org/abs/1610.03857',
    about: 'A spiral galaxy seen almost edge on, inside a wide halo of stars.',
    photo: 'noirlab2612a', page: noirlab('noirlab2612a'), credit: 'CTIO/NOIRLab/DOE/NSF/AURA. Image processing: T.A. Rector (University of Alaska Anchorage/NSF NOIRLab), D. de Martin & M. Zamani (NSF NOIRLab)', note: LONG_EXPOSURE, crop: [0.17, 0.05, 0.83, 0.95],
  },
  {
    id: 'm83', name: 'Southern Pinwheel Galaxy', catalogue: 'M83', kind: 'galaxy', constellation: 'Hydra', distance: 15_700_000, facts: 'https://arxiv.org/abs/0910.0266',
    about: 'A bright spiral galaxy seen face on, full of clouds where new stars are forming.',
    photo: 'eso0825a', page: eso('eso0825a'), credit: 'ESO', note: LONG_EXPOSURE,
  },
  {
    id: 'cen-a', name: 'Centaurus A', catalogue: 'NGC 5128', kind: 'galaxy', constellation: 'Centaurus', distance: 12_400_000, facts: 'https://arxiv.org/abs/0911.3180',
    about: 'An elliptical galaxy with a wide band of dust across its middle.',
    photo: 'eso1221a', page: eso('eso1221a'), credit: 'ESO', note: LONG_EXPOSURE,
  },
  {
    id: 'lmc', name: 'Large Magellanic Cloud', catalogue: 'LMC', kind: 'galaxy', constellation: 'Dorado and Mensa', distance: 162_000, facts: 'https://arxiv.org/abs/1903.08096',
    about: 'A small galaxy next to our own. From the southern half of the world you can see it without a telescope.',
    photo: 'eso1914a', page: eso('eso1914a'), credit: 'ESO/VMC Survey', note: INFRARED,
  },
  {
    id: 'smc', name: 'Small Magellanic Cloud', catalogue: 'SMC', kind: 'galaxy', constellation: 'Tucana', distance: 204_000, facts: 'https://arxiv.org/abs/2010.08754',
    about: 'A small neighbour of our galaxy, visible without a telescope from the south. The bright ball to the right is the star cluster 47 Tucanae, which is far closer to us.',
    photo: 'eso1714a', page: eso('eso1714a'), credit: 'ESO/VISTA VMC', note: INFRARED,
  },
  {
    id: 'tarantula', name: 'Tarantula Nebula', catalogue: 'NGC 2070', kind: 'nebula', constellation: 'Dorado', distance: 162_000, facts: 'https://arxiv.org/abs/1903.08096',
    about: 'The brightest cloud in the Large Magellanic Cloud, at the top of the photo. It makes new stars faster than any other place near us.',
    photo: 'eso1816a', page: eso('eso1816a'), credit: 'ESO', note: LONG_EXPOSURE,
  },
  {
    id: 'carina', name: 'Carina Nebula', catalogue: 'NGC 3372', kind: 'nebula', constellation: 'Carina', distance: 7700, facts: 'https://arxiv.org/abs/2201.09097',
    about: 'A huge cloud shaped by the wind and the ultraviolet light of the giant stars inside it.',
    photo: 'eso1250a', page: eso('eso1250a'), credit: 'ESO. Acknowledgement: VPHAS+ Consortium/Cambridge Astronomical Survey Unit', note: LONG_EXPOSURE,
  },
  {
    id: 'm8', name: 'Lagoon Nebula', catalogue: 'M8', kind: 'nebula', constellation: 'Sagittarius', distance: 3980, facts: 'https://arxiv.org/abs/2107.05643',
    about: 'A vast cloud where new stars form as parts of it collapse under their own weight.',
    photo: 'eso0936a', page: eso('eso0936a'), credit: 'ESO', note: LONG_EXPOSURE,
  },
  {
    id: 'm20', name: 'Trifid Nebula', catalogue: 'M20', kind: 'nebula', constellation: 'Sagittarius', distance: 3850, facts: 'https://arxiv.org/abs/2203.07382',
    about: 'Dark bands of dust split its glowing heart into three. The blue part is dust that reflects starlight.',
    photo: 'eso0930a', page: eso('eso0930a'), credit: 'ESO', note: LONG_EXPOSURE,
  },
  {
    id: 'm16', name: 'Eagle Nebula', catalogue: 'M16', kind: 'nebula', constellation: 'Serpens', distance: 5560, facts: 'https://arxiv.org/abs/2207.08452',
    about: 'The dark columns in the middle are the Pillars of Creation, where new stars are forming.',
    photo: 'eso0926a', page: eso('eso0926a'), credit: 'ESO', note: LONG_EXPOSURE,
  },
  {
    id: 'm17', name: 'Omega Nebula', catalogue: 'M17', kind: 'nebula', constellation: 'Sagittarius', distance: 5460, facts: 'https://arxiv.org/abs/2311.04174',
    about: 'Also called the Swan Nebula. One of the largest regions of star birth in our galaxy.',
    photo: 'eso1537a', page: eso('eso1537a'), credit: 'ESO', note: LONG_EXPOSURE,
  },
  {
    id: 'veil', name: 'Veil Nebula', catalogue: 'Cygnus Loop', kind: 'remnant', constellation: 'Cygnus', distance: 2370, facts: 'https://arxiv.org/abs/2109.05368',
    about: 'What is left of a star that exploded thousands of years ago. It has spread out until it is six times as wide as the full Moon.',
    photo: 'noao1209a', page: noirlab('noao1209a'), credit: 'T.A. Rector (University of Alaska Anchorage) and WIYN/NOIRLab/NSF/AURA', note: gasColours('blue is oxygen, green sulphur and orange hydrogen'),
  },
  {
    id: 'm57', name: 'Ring Nebula', catalogue: 'M57', kind: 'planetary', constellation: 'Lyra', distance: 2580, facts: 'https://arxiv.org/abs/2308.09027',
    about: 'Gas thrown off by a dying star. What is left of the star is the dot in the middle.',
    photo: 'noao-m57largeblock', page: noirlab('noao-m57largeblock'), credit: 'KPNO/NOIRLab/NSF/AURA/Adam Block', note: LONG_EXPOSURE,
  },
  {
    id: 'm27', name: 'Dumbbell Nebula', catalogue: 'M27', kind: 'planetary', constellation: 'Vulpecula', distance: 1270, facts: 'https://gea.esac.esa.int/archive/',
    about: 'Gas thrown off by a dying star. The faint outer parts only show in deep photos like this one.',
    photo: 'noao-m27-kpno-mayall-4-m', page: noirlab('noao-m27-kpno-mayall-4-m'), credit: 'T.A. Rector (University of Alaska Anchorage) and H. Schweiker (WIYN and NOIRLab/NSF/AURA)', note: gasColours('blue is oxygen, green sulphur and red hydrogen'),
  },
  {
    id: 'helix', name: 'Helix Nebula', catalogue: 'NGC 7293', kind: 'planetary', constellation: 'Aquarius', distance: 660, facts: 'https://gea.esac.esa.int/archive/',
    about: 'One of the nearest dying stars that have thrown off their gas. The blue-green glow is oxygen, the red is hydrogen and nitrogen.',
    photo: 'eso0907a', page: eso('eso0907a'), credit: 'ESO', note: LONG_EXPOSURE,
  },
  {
    id: 'm13', name: 'Hercules Cluster', catalogue: 'M13', kind: 'cluster', constellation: 'Hercules', distance: 24200, facts: 'https://people.smp.uq.edu.au/HolgerBaumgardt/globular/',
    about: 'A ball of several hundred thousand stars, all of them old. It is about 150 light-years across.',
    photo: 'noao-m13kpno4m', page: noirlab('noao-m13kpno4m'), credit: 'T.A. Rector (University of Alaska Anchorage) and H. Schweiker (WIYN and NOIRLab/NSF/AURA)', note: LONG_EXPOSURE,
  },
  {
    id: 'omega-cen', name: 'Omega Centauri', catalogue: 'NGC 5139', kind: 'cluster', constellation: 'Centaurus', distance: 17700, facts: 'https://people.smp.uq.edu.au/HolgerBaumgardt/globular/',
    about: 'The largest and brightest ball of stars in our sky, with as many as ten million of them.',
    photo: 'eso0844a', page: eso('eso0844a'), credit: 'ESO', note: LONG_EXPOSURE,
  },
  {
    id: '47-tuc', name: '47 Tucanae', catalogue: 'NGC 104', kind: 'cluster', constellation: 'Tucana', distance: 14700, facts: 'https://people.smp.uq.edu.au/HolgerBaumgardt/globular/',
    about: 'The second brightest ball of stars in the sky, after Omega Centauri.',
    photo: 'eso1302a', page: eso('eso1302a'), credit: 'ESO/M.-R. Cioni/VISTA Magellanic Cloud survey. Acknowledgment: Cambridge Astronomical Survey Unit', note: INFRARED,
  },
];
