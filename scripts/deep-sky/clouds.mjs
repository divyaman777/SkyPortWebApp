/**
 * The shape in space of each nebula, galaxy and cluster: numbers from the papers
 * named with it. Offsets along our line of sight are positive towards Earth.
 *
 * Each entry gets a chart of its photo (see `chartOf` in build-deep-sky-3d.mjs) and gives
 *   depth     half depth of the space it fills, in half photo widths
 *   relief    how far its texture stands out from the smooth shape
 *   fade      where it dissolves towards the edge of the photo
 *   at        the depth itself, see shapes.mjs
 *   isDouble  it has a near and a far side that both glow
 *   isShell   these two sides are the skin of a hollow or filled body
 *   isSmooth  its light comes from countless stars all through it, not from clouds
 *   leaveOut  things in the photo that are far in front of it
 *   basis     'measured', 'model' or 'estimate', shown to the visitor with `why` and `source`
 */

import { ball, depthInCluster, disc, discInHalo, egg, layer, litSkin, patches, scattered, shell, thickShell, tiltedRings, twoRings, withCompanion, withDust } from './shapes.mjs';

const arxiv = id => `https://arxiv.org/abs/${id}`;
const GAIA = 'https://gea.esac.esa.int/archive/';
const GLOBULARS = 'https://people.smp.uq.edu.au/HolgerBaumgardt/globular/';

/** 1 if the side left of the long axis is the nearer one, -1 if the other is; both as degrees from north through east. */
const nearSideOf = (longAxis, nearSide) => (Math.sin(((nearSide - longAxis) * Math.PI) / 180) > 0 ? 1 : -1);

/** A spiral galaxy as a flat disc. */
function galaxy({ direction, place, kiloparsec }, { centre, lean, longAxis, nearSide, thickness, bulge = 0 }) {
  const plane = { centre: place(...centre), lean, long: direction(longAxis), nearSide: nearSideOf(longAxis, nearSide), thickness: thickness * kiloparsec, bulge: Math.max(bulge * kiloparsec, 0.01) };
  return { depth: Math.min(1.5, Math.tan((lean * Math.PI) / 180) + 0.15), relief: 0.012, fade: 0.85, disc: plane, at: disc(plane) };
}

/**
 * Half of the stars within `reach` are closer to the centre than this. In a photo
 * the crowded middle is not resolved, so its stars are spread wider than its light.
 */
function middleDistance(stars, [x, y], reach) {
  const distances = stars.map(star => Math.hypot(star.x - x, star.y - y)).filter(distance => distance < reach).sort((a, b) => a - b);
  return distances[distances.length >> 1];
}

/** Stars of a globular cluster. Radii in arcminutes; `flatness`: its depth compared to its width. */
function globular({ place, arcminute }, { centre, halfLight, edge, flatness = 1 }) {
  const middle = place(...centre);
  const core = halfLight * arcminute;
  return {
    depth: 1, relief: 0, fade: 0.9, isSmooth: true,
    crowd: stars => depthInCluster({ centre: middle, core: middleDistance(stars, middle, core * 4), edge: Math.min(edge * arcminute, 2.5), flatness }),
    at: ball({ centre: middle, radius: Math.min(1, core * 3.8), core }),
  };
}

export const CLOUDS = {
  // ── Clouds where stars are born ──
  m42: ({ place, parsec }) => ({
    depth: 0.6, relief: 0.05, fade: 0.55,
    at: withDust(litSkin({ star: place(83.81862, -5.3897), gap: 0.25 * parsec, haze: 0.14 }), 0.16),
    basis: 'model', source: arxiv('1906.07779'),
    why: 'The gas glows on the curved wall of a dark cloud, 0.8 light-years behind the brightest of the Trapezium stars. Farther out, its brightness tells how deep it lies.',
  }),
  horsehead: () => ({
    depth: 0.5, relief: 0.07, fade: 0.6,
    at: withDust(layer({ at: -0.1, slope: [0, -0.12], haze: 0.16 }), 0.24),
    basis: 'estimate', source: arxiv('1501.02256'),
    why: 'The dark pillar stands in front of a curtain of glowing gas. That is certain; how far in front has not been measured.',
  }),
  rosette: ({ place, parsec }) => ({
    depth: 1, relief: 0.06, fade: 0.85, isShell: true, isDouble: true,
    at: withDust(thickShell({ centre: place(97.98238, 4.91883), inner: 7 * parsec, outer: 19 * parsec }), 0.05),
    basis: 'model', source: arxiv('1501.00922'),
    why: 'A thick, round shell around a hollow that its young stars have blown: 23 light-years from the middle to its inside and 62 to its outside. Another model sees a flatter cloud with a hole through it.',
  }),
  tarantula: ({ place, parsec }) => ({
    depth: 0.6, relief: 0.05, fade: 0.65,
    at: withDust(litSkin({ star: place(84.67649, -69.1009), gap: 50 * parsec, deepest: 0.3, haze: 0.12 }), 0.1),
    basis: 'model', source: arxiv('1101.3778'),
    why: 'Its middle is a bowl, open towards us and 130 to 200 light-years deep, with the star cluster R136 inside. The outer threads have no measured depth: they are placed by their brightness.',
  }),
  carina: ({ place, parsec }) => ({
    depth: 0.6, relief: 0.07, fade: 0.65,
    at: withDust(litSkin({ star: place(161.26485, -59.68442), gap: 5 * parsec, deepest: 0.3, haze: 0.16 }), 0.2),
    basis: 'estimate', source: arxiv('1604.01208'),
    why: 'The brightest gas is about 33 light-years deep and the dark lanes lie in front of it. The rest is placed by its brightness: no full 3D map exists.',
  }),
  m8: ({ place, parsec }) => ({
    depth: 0.55, relief: 0.06, fade: 0.6,
    at: withDust(litSkin({ star: place(270.96852, -24.36074), gap: 1.46 * parsec, deepest: 0.3, haze: 0.13 }), 0.14),
    basis: 'estimate', source: arxiv('1705.08194'),
    why: 'A hollow in the near side of a dark cloud. Its main star stands at least 3.5 to 5 light-years in front of the gas; the rest is placed by its brightness.',
  }),
  m20: ({ place, arcminute }) => ({
    depth: 1.1, relief: 0.08, fade: 0.75, isShell: true, isDouble: true,
    at: withDust(shell({ centre: place(270.59814, -23.03084), axes: [7 * arcminute, 7 * arcminute, 7 * arcminute], haze: 0.34, share: 0.42 }), 0.1),
    basis: 'estimate', source: arxiv('1612.09458'),
    why: 'A ball of gas around one hot star, with the dark lanes in a cloud before it. It is taken to be as deep as it is wide, because its edge looks round.',
  }),
  m16: ({ place, parsec }) => ({
    depth: 0.6, relief: 0.07, fade: 0.65,
    at: withDust(litSkin({ star: place(274.67, -13.78), gap: 1.2 * parsec, deepest: 0.3, haze: 0.14 }), 0.12),
    basis: 'estimate', source: arxiv('1504.03323'),
    why: 'Young stars have opened a hollow in a long cloud. Gas speeds show that three of the four Pillars of Creation are nearer to us than the stars and one is behind; how far has not been measured.',
  }),
  m17: ({ place, parsec }) => ({
    depth: 0.6, relief: 0.07, fade: 0.6,
    at: withDust(litSkin({ star: place(275.12457, -16.17902), gap: 1.2 * parsec, deepest: 0.3, haze: 0.14 }), 0.16),
    basis: 'estimate', source: arxiv('astro-ph/0611808'),
    why: 'A hollow in the side of a dark cloud: the bright bars are its walls, and the cloud curves round in front. The distances between them have not been measured.',
  }),

  // ── What dying stars leave behind ──
  m1: ({ direction, place, parsec }) => {
    const cage = { centre: place(83.63642, 22.01331), axes: [1.11 * parsec, 1.33 * parsec, 1.59 * parsec], turn: direction(122), tilt: 57 };
    return {
      depth: 1, relief: 0.07, fade: 0.9, isShell: true, isDouble: true,
      at: shell({ ...cage, haze: 0.3, share: patches({ size: 0.16, seed: 1 }) }),
      basis: 'model', source: arxiv('2101.02709'),
      why: 'A cage of threads around a hollow. Its size and tilt fit a 3D map made from the speeds of 400,000 points in it. Which single thread is in front and which behind is drawn by chance.',
    };
  },
  veil: ({ direction, place, parsec }) => ({
    depth: 1.1, relief: 0.035, fade: 0.95, isShell: true, isDouble: true,
    at: shell({ centre: place(312.79667, 31.05278), axes: [18.5 * parsec, 23.5 * parsec, 18.5 * parsec], turn: direction(90), haze: 0.05, share: patches({ size: 0.3, seed: 2 }) }),
    basis: 'model', source: arxiv('2109.05368'),
    why: 'A thin shell, about 120 light-years wide and nearly empty inside. Its depth is taken to be its width. Which threads are on the near side and which on the far side is drawn by chance.',
  }),
  m57: ({ direction, place, arcminute }) => {
    const barrel = { centre: place(283.39625, 33.02915), axes: [44, 30, 59].map(arcsec => (arcsec / 60) * arcminute), turn: direction(240), tilt: 6.5 };
    return {
      depth: 0.8, relief: 0.03, fade: 0.8, isShell: true, shells: [{ ...barrel, centre: [...barrel.centre, 0] }],
      at: shell({ ...barrel, haze: 0.12 }),
      basis: 'model', source: arxiv('1301.6636'),
      why: 'Not a flat ring but a barrel that we see from its end: 1.3 times as long as the ring is wide in the model shown here. A newer model makes it shorter.',
    };
  },
  m27: ({ direction, place, arcminute }) => ({
    depth: 0.6, relief: 0.06, fade: 0.8, isShell: true, isDouble: true,
    at: shell({ centre: place(299.90157, 22.72122), axes: [4 * arcminute, 2.5 * arcminute, 2.5 * arcminute], turn: direction(125), haze: 0.14 }),
    basis: 'estimate', source: arxiv('astro-ph/0501569'),
    why: 'A stubby barrel seen from the side. Its depth has not been published: it is taken to be as deep as its short side is wide.',
  }),
  helix: ({ direction, place, arcminute }) => {
    const ring = (diameter, lean, nearSide) => ({ radius: (diameter / 120) * arcminute, lean, long: direction(nearSide - 90), nearSide: 1 });
    return {
      depth: 0.8, relief: 0.03, fade: 0.85, isDouble: true,
      at: twoRings({ centre: place(337.41081, -20.83717), inner: ring(499, 23, 295), outer: ring(742, 53, 115), haze: (50 / 60) * arcminute }),
      basis: 'model', source: arxiv('astro-ph/0407556'),
      why: 'Two thick rings at different tilts, 23° and 53°, that we see almost along their axis. Another model explains the same gas speeds with two lobes and a ring at their waist.',
    };
  },

  // ── Galaxies ──
  m31: chart => {
    const andromeda = galaxy(chart, { centre: [10.68479, 41.26907], lean: 77, longAxis: 38, nearSide: 308, thickness: 0.77, bulge: 2 });
    const { place, arcminute } = chart;
    const besideM32 = withCompanion(andromeda.at, { centre: place(10.6743, 40.8652), axes: [3.5 * arcminute, 3.5 * arcminute], at: 0, haze: 3 * arcminute });
    return {
      ...andromeda, depth: 1.5, isDouble: true,
      at: withCompanion(besideM32, { centre: place(10.0921, 41.6853), axes: [9 * arcminute, 5.5 * arcminute], turn: chart.direction(170), at: 0, haze: 5 * arcminute }),
      basis: 'measured', source: arxiv('1106.3564'),
      why: 'A flat disc, tilted 77° away from facing us, with its north-western side nearer. Its two small companions are shown at the same distance as its middle.',
    };
  },
  m33: chart => ({
    ...galaxy(chart, { centre: [23.46204, 30.66022], lean: 52, longAxis: 22.5, nearSide: 292, thickness: 0.18 }),
    basis: 'measured', source: arxiv('1706.04248'),
    why: 'A thin disc, tilted 52°. That its north-western side is nearer follows from its spin and the way its arms trail. Its thickness is taken from similar galaxies.',
  }),
  m51: chart => {
    const whirlpool = galaxy(chart, { centre: [202.46963, 47.19521], lean: 22, longAxis: 173, nearSide: 83, thickness: 0.3, bulge: 0.7 });
    const { place, arcminute, kiloparsec } = chart;
    return {
      ...whirlpool, isDouble: true,
      at: withCompanion(whirlpool.at, { centre: place(202.49808, 47.26617), axes: [2.1 * arcminute, 1.7 * arcminute], turn: chart.direction(80), at: -4.8 * kiloparsec, haze: 0.8 * arcminute }),
      basis: 'measured', source: arxiv('1401.3759'),
      why: 'A disc seen almost from above, tilted 22°. Its companion lies behind it: gas of the big galaxy dims its light. That it is about 16,000 light-years behind comes from a computer model.',
    };
  },
  m81: chart => {
    const { place, arcminute } = chart;
    const bode = galaxy(chart, { centre: [148.88822, 69.06529], lean: 59, longAxis: 330.2, nearSide: 240, thickness: 0.26, bulge: 2 });
    const cigar = galaxy(chart, { centre: [148.9705, 69.67948], lean: 77, longAxis: 63, nearSide: 333, thickness: 0.1, bulge: 0.4 });
    return {
      ...bode, depth: 1.2, isDouble: true,
      at: withCompanion(bode.at, { centre: place(148.9705, 69.67948), axes: [7 * arcminute, 4 * arcminute], turn: chart.direction(63), own: cigar.at }),
      basis: 'measured', source: arxiv('0810.2100'),
      why: 'Two galaxies, at the same distance as far as can be measured. M81 is a disc tilted 59°; M82 is one tilted 77°. Their thickness has not been measured.',
    };
  },
  m101: chart => ({
    ...galaxy(chart, { centre: [210.8025, 54.34917], lean: 18, longAxis: 39, nearSide: 309, thickness: 0.536 }),
    basis: 'measured', source: arxiv('0810.2125'),
    why: 'A wide disc seen almost from above, tilted only 18°. That its north-western side is nearer follows from its spin and the way its arms trail. Its thickness is assumed.',
  }),
  m83: chart => ({
    ...galaxy(chart, { centre: [204.25375, -29.86583], lean: 24, longAxis: 226, nearSide: 315, thickness: 0.4, bulge: 0.4 }),
    basis: 'measured', source: arxiv('0910.0266'),
    why: 'A disc tilted 24°. Farther out than this photo reaches it bends up to 46°. That its north-western side is nearer follows from its spin and the way its arms trail. Its thickness is assumed.',
  }),
  m104: ({ direction, place, kiloparsec }) => {
    const plane = { centre: place(189.99763, -11.62309), lean: 84.3, long: direction(90), nearSide: nearSideOf(90, 180), radius: 8.9 * kiloparsec };
    return {
      depth: 0.7, relief: 0.004, fade: 0.55, isSmooth: true, disc: plane,
      at: discInHalo({ ...plane, thickness: 0.787 * kiloparsec, halo: { radius: 0.5, core: 1.5 * kiloparsec } }),
      basis: 'measured', source: arxiv('1101.2900'),
      why: 'A disc seen almost edge-on, tilted 84°, inside a huge round cloud of stars. The dark line is the near half of a ring of dust, about 50,000 light-years across. The round part is taken to be as deep as it is wide.',
    };
  },
  'cen-a': ({ direction, place, kiloparsec }) => ({
    depth: 1, relief: 0.004, fade: 0.9, isSmooth: true,
    at: withDust(ball({ centre: place(201.36506, -43.01911), radius: 0.95, core: 1.5 * kiloparsec }), tiltedRings({ centre: place(201.36506, -43.01911), direction, kiloparsec, rings: CEN_A_RINGS })),
    basis: 'measured', source: arxiv('0912.0632'),
    why: 'A great ball of stars with a thin, bent disc of dust inside it, measured as rings of different tilts. We see that disc almost edge-on, which makes the dark band. The ball is taken to be as deep as it is wide.',
  }),
  lmc: ({ direction, place, kiloparsec }) => {
    const plane = { centre: place(80.6, -69.8), lean: 25.3, long: direction(142.3), nearSide: nearSideOf(142.3, 52), thickness: 0.45 * kiloparsec, bulge: 0.01 };
    return {
      depth: 0.8, relief: 0.03, fade: 0.85, disc: plane, at: disc(plane),
      basis: 'measured', source: arxiv('2410.05374'),
      why: 'A thick disc of stars, tilted 25°, with its north-eastern side nearer to us. Its outer edge, beyond this photo, is bent.',
    };
  },
  smc: ({ place, arcminute }) => ({
    depth: 1.5, relief: 0.05, fade: 0.85, isSmooth: true,
    // 47 Tucanae and NGC 362 belong to our own galaxy
    leaveOut: [{ at: place(6.02379, -72.08131), radius: 22 * arcminute }, { at: place(15.80942, -70.84878), radius: 10 * arcminute }],
    at: scattered(egg({ centre: place(13.18667, -72.82861), radius: 1.1, core: 0.45, depth: 1.38 * 1.1 }), { size: 0.09, seed: 3 }),
    basis: 'measured', source: arxiv('1707.04500'),
    why: 'Not a disc but an egg of old stars that points almost straight at us: about 1.4 times as deep as it is wide. Its young stars reach even farther, through 80,000 to 100,000 light-years. The star balls 47 Tucanae and NGC 362 in the photo belong to our own galaxy, so they stay behind on the way there.',
  }),

  // ── Star clusters ──
  m45: () => ({
    depth: 0.5, relief: 0.05, fade: 0.8,
    at: layer({ haze: 0.28 }),
    basis: 'measured', source: GAIA,
    why: 'Each star stands at its own distance, as measured by ESA’s Gaia. The brightest ones dazzle Gaia, so they stand in the middle. On which side of them the blue dust lies is not known: it is drawn around them.',
  }),
  m13: chart => ({
    ...globular(chart, { centre: [250.42181, 36.45986], halfLight: 1.69, edge: 60 }),
    basis: 'model', source: GLOBULARS,
    why: 'A ball of stars as deep as it is wide. Half of its light comes from the inner 11 light-years. How deep each single star stands is drawn by chance, following how the stars crowd towards the middle.',
  }),
  'omega-cen': chart => ({
    ...globular(chart, { centre: [201.69699, -47.47947], halfLight: 5, edge: 132, flatness: 0.89 }),
    basis: 'model', source: arxiv('astro-ph/0509228'),
    why: 'A ball of stars that its spin has flattened to 78% of its width. How deep each single star stands is drawn by chance, following how the stars crowd towards the middle.',
  }),
  '47-tuc': chart => ({
    ...globular(chart, { centre: [6.02379, -72.08131], halfLight: 3.17, edge: 95 }),
    basis: 'model', source: GLOBULARS,
    why: 'A ball of stars with a very dense middle. Half of its light comes from the inner 13 light-years. How deep each single star stands is drawn by chance, following how the stars crowd towards the middle.',
  }),
};

/** Radius in thousands of parsecs, tilt and long axis in degrees (Espada 2009, Quillen 2006, Oosterloo 2009). Over 90°, the northern side is nearer. */
const CEN_A_RINGS = [
  [0.166, 71, 151], [0.276, 71, 148], [0.387, 76, 140], [0.497, 77, 125], [0.608, 77, 108], [0.663, 77, 101],
  [0.737, 89.7, 92], [0.829, 86.3, 96], [0.921, 83.7, 102], [1.01, 82.5, 108], [1.11, 82.9, 114], [1.2, 84.9, 119],
  [1.29, 88.4, 124], [1.38, 93.0, 128], [1.47, 98.7, 131], [1.57, 104.8, 132], [1.66, 110.3, 131], [1.75, 114.5, 129],
  [1.84, 117.1, 127], [1.93, 118.3, 126], [2.03, 118.5, 125], [2.12, 117.9, 125], [2.21, 116.7, 125], [2.3, 114.9, 126],
  [2.39, 112.7, 127], [2.49, 110.2, 127], [2.58, 107.6, 127], [2.67, 105.0, 127], [2.76, 102.6, 126], [3.04, 105.5, 126.9],
  [3.32, 99.6, 125.0], [3.59, 94.2, 117.4], [4.51, 90.0, 110.3], [5.43, 90.0, 105.0], [6.36, 90.0, 102.0],
];
