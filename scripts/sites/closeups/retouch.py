"""Takes out of an aerial photo what stands in the scene as a model: a dish, the shadow it threw that day, a dome's shadow."""
import numpy as np
from scipy import ndimage as nd

REACH, DISH_REACH = 3.8, 2.4  # radii within which its shadow and its picture lie
SURE = 0.92        # radii around its foot that always go
BRIGHTER, DARKER = 1.3, 0.76  # than the ground around: dish, shadow
GRAIN_PIXELS, BLOCK = 6, 48
TOO_STRANGE = 30   # grey levels by which a patch may differ from the ground around before only its grain is used
DIRECTIONS, STEPS = 32, (0.4, 0.55, 0.75, 1, 1.3, 1.8, 2.5, 3.3)


# The bowls of Arecibo and FAST lie in the ground: the photo shows them as they are
LARGEST_RADIUS_M = 60
LANDMARK_RADIUS_M = {'green-bank': 52, 'lovell': 39}


PLAIN = {'jaxa-usuda'}  # places where only forest is near enough to copy, and the dish stands in a bare yard


def modelled_in(sites, centre, size, pixels):
    """Row, column and radius of the dishes and domes within a photo. `centre`: metres east and north, `size`: metres."""
    spots = []
    for model in (model for site in sites for model in site['models']):
        spec = model['spec']
        radius = LANDMARK_RADIUS_M.get(spec.get('name')) if spec['type'] == 'landmark' else spec['diameter'] / 2 if spec['type'] in ('dish', 'enclosure') else None
        if not radius or radius > LARGEST_RADIUS_M: continue
        for east, north in model['positions']:
            column, row = (east - centre[0] + size / 2) * pixels / size, (centre[1] + size / 2 - north) * pixels / size
            if 0 <= row < pixels and 0 <= column < pixels: spots.append((row, column, radius))
    return spots


def shown(light, row, column, radius):
    """Mask of the dish and its shadow within a window: whatever stands out from the ground and touches the foot."""
    rows, columns = np.mgrid[:light.shape[0], :light.shape[1]]
    away = np.hypot(rows - row, columns - column) / radius
    ground = np.median(light[(away > 1.6) & (away < DISH_REACH)])
    soft = nd.gaussian_filter(light, max(0.8, radius * 0.03))
    stands_out = ((soft > ground * BRIGHTER) & (away < DISH_REACH)) | ((soft < ground * DARKER) & (away < REACH))
    stands_out = nd.binary_opening(stands_out, iterations=max(1, round(radius * 0.05)))
    stands_out = nd.binary_closing(stands_out | (away < SURE), iterations=max(1, round(radius * 0.08)))
    labels, _ = nd.label(stands_out)
    mask = labels == labels[int(row), int(column)]
    return nd.binary_dilation(nd.binary_fill_holes(mask), iterations=max(2, round(radius * 0.09)))


def eased(values, known, spread):
    """Spreads values known in some places evenly over the rest."""
    out = np.zeros(values.shape)
    for size in (spread, spread / 3, spread / 9):
        share = nd.gaussian_filter(known.astype(float), size)
        now = np.stack([nd.gaussian_filter(band * known, size) for band in values]) / np.maximum(share, 1e-6)
        trust = np.clip(share * 6, 0, 1) if size < spread else np.ones(known.shape)
        out = out * (1 - trust) + now * trust
    return out


def grain_near(photo, masks, window):
    """The fine structure of the plainest ground nearby, mixed from many small blocks so that nothing repeats."""
    height, width = masks.shape
    reach = max(w.stop - w.start for w in window)
    rows, columns = (range(max(0, w.start - reach), min(limit, w.stop + reach) - BLOCK, BLOCK // 2) for w, limit in zip(window, (height, width)))
    blocks = [photo[:, r:r + BLOCK, c:c + BLOCK] for r in rows for c in columns if not masks[r:r + BLOCK, c:c + BLOCK].any()]
    blocks.sort(key=lambda block: np.ptp(np.percentile(block[:3].mean(0), (2, 98))))
    blocks = blocks[:max(1, len(blocks) // 12)]
    blocks = [block - np.stack([nd.gaussian_filter(band, GRAIN_PIXELS) for band in block]) for block in blocks]
    fade = np.sin(np.pi * (np.arange(BLOCK) + 0.5) / BLOCK)
    fade = np.outer(fade, fade)
    shape = [w.stop - w.start + 2 * BLOCK for w in window]
    out, power = np.zeros((photo.shape[0], *shape)), np.full(shape, 1e-6)
    chance = np.random.default_rng(1)
    for r in range(0, shape[0] - BLOCK, BLOCK // 2):
        for c in range(0, shape[1] - BLOCK, BLOCK // 2):
            out[:, r:r + BLOCK, c:c + BLOCK] += blocks[chance.integers(len(blocks))] * fade
            power[r:r + BLOCK, c:c + BLOCK] += fade ** 2
    return (out / np.sqrt(power))[:, BLOCK:-BLOCK, BLOCK:-BLOCK]


def filled(colours, spots, metres_per_pixel):
    """The same as `without` for a picture too coarse to have any grain: the ground around simply closes over each thing."""
    height, width = colours.shape[1:]
    rows, columns = np.mgrid[:height, :width]
    is_ground = np.ones((height, width), bool)
    for row, column, metres in spots:
        away = np.hypot(rows - row, columns - column) * metres_per_pixel
        light = colours.mean(0)
        around = np.median(light[(away > 1.6 * metres) & (away < REACH * metres + 2 * metres_per_pixel)])
        stands_out = ((light > around * BRIGHTER) & (away < DISH_REACH * metres)) | ((light < around * DARKER) & (away < REACH * metres))
        is_ground &= ~nd.binary_dilation(stands_out | (away < metres + metres_per_pixel))
    if is_ground.all() or not is_ground.any(): return colours
    return np.where(is_ground, colours, eased(colours, is_ground, max(height, width) / 6))


def without(photo, spots, metres_per_pixel, is_plain=False):
    """`photo`: bands, rows, columns. `spots`: row, column and radius in metres of each thing, in pixels from the corner.
    `is_plain`: no texture is copied from around."""
    photo = photo.astype(np.float32)
    height, width = photo.shape[1:]
    masks = np.zeros((height, width), bool)
    jobs = []
    for row, column, metres in spots:
        radius = metres / metres_per_pixel
        half = int(radius * (REACH + 0.4)) + 4
        top, left = max(0, int(row) - half), max(0, int(column) - half)
        window = (slice(top, min(height, int(row) + half)), slice(left, min(width, int(column) + half)))
        if not (0 <= row < height and 0 <= column < width): continue
        mask = shown(photo[(slice(0, 3), *window)].mean(0), row - top, column - left, radius)
        masks[window] |= mask
        jobs.append((window, mask, radius))
    for window, mask, radius in jobs:
        rows, columns = np.nonzero(mask)
        rows, columns = rows + window[0].start, columns + window[1].start
        rim = nd.binary_dilation(mask, iterations=4) & ~mask
        rim_rows, rim_columns = (axis + window[k].start for k, axis in enumerate(np.nonzero(rim)))
        open_rim = ~masks[rim_rows, rim_columns]
        rim_rows, rim_columns = rim_rows[open_rim], rim_columns[open_rim]
        reach = max(np.ptp(rows), np.ptp(columns)) + 6
        best = (np.inf, None, 0)
        for step in STEPS:
            for k in range(DIRECTIONS):
                down, across = (int(step * reach * f(2 * np.pi * k / DIRECTIONS)) for f in (np.sin, np.cos))
                r, c = rows + down, columns + across
                if r.min() < 5 or c.min() < 5 or r.max() >= height - 5 or c.max() >= width - 5: continue
                covered = masks[r, c].mean()
                if covered > 0.02: continue
                off = np.abs(photo[:, rim_rows + down, rim_columns + across] - photo[:, rim_rows, rim_columns]).mean()
                patch = photo[:, r, c]
                strange = np.abs(np.percentile(patch, (3, 97), axis=1) - np.median(photo[:, rim_rows, rim_columns], axis=1)).mean()  # other things that stand there
                cost = off + 0.5 * patch.std(1).mean() + 0.4 * strange + step
                if cost < best[0]: best = (cost, (down, across), strange)
        if best[1] is None: continue
        only_grain = is_plain or best[2] > TOO_STRANGE
        down, across = best[1]
        around = tuple(slice(max(0, w.start - 6), min(limit, w.stop + 6)) for w, limit in zip(window, (height, width)))
        known = np.zeros((height, width), bool)
        known[rim_rows, rim_columns] = True
        local = known[around]
        change = np.zeros((photo.shape[0], *local.shape), np.float32)
        inside = (slice(None), rows - around[0].start, columns - around[1].start)
        on_rim = (slice(None), rim_rows - around[0].start, rim_columns - around[1].start)
        if only_grain:
            change[on_rim] = photo[:, rim_rows, rim_columns]
            photo[:, rows, columns] = eased(change, local, radius * 0.9)[inside] + (0 if is_plain else grain_near(photo, masks, around)[inside])
        else:
            change[on_rim] = photo[:, rim_rows, rim_columns] - photo[:, rim_rows + down, rim_columns + across]
            photo[:, rows, columns] = photo[:, rows + down, columns + across] + eased(change, local, radius * 0.9)[inside]
    return np.clip(photo, 0, 255).astype(np.uint8)
