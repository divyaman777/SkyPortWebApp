"""Surface colours: how much red, green and blue light the ground reflects, as Sentinel-2 measured it."""
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

# How scripts/sites/imagery.mjs stores a reflectance in a photo: exposed, eased off towards white, sRGB
EXPOSURE = 1.7


def reflectance(display):
    """From stored values, 0 to 1."""
    soft = np.where(display <= 0.04045, display / 12.92, ((display + 0.055) / 1.055) ** 2.4)
    soft = np.minimum(soft, 0.985)
    return soft / (1 - soft ** 4) ** 0.25 / EXPOSURE


def stored(reflected):
    light = np.maximum(reflected, 0) * EXPOSURE
    soft = light / (1 + light ** 4) ** 0.25
    return np.where(soft <= 0.0031308, 12.92 * soft, 1.055 * np.maximum(soft, 1e-9) ** (1 / 2.4) - 0.055)


QUANTILES = np.array([0.002, 0.01, 0.03, 0.08, 0.16, 0.28, 0.42, 0.56, 0.7, 0.82, 0.91, 0.965, 0.99])
DARKEST, WHITEST = 0.012, 0.82
BEYOND = 2.2
CHANGED = 0.03  # difference in reflectance between a photo and the satellite's that means new ground


class Calibration:
    """Turns an aerial photo, whose maker stretched its colours to taste, into reflectances.

    Seen as coarsely as the satellite sees it, the photo must show the same range of
    colours. Things are the same share of the ground in both, so their quantiles match
    even where a road has moved or a photo is a few metres off."""

    def __init__(self, photo, satellite):
        self.curves = []
        for band, wanted in zip(photo[:3], satellite):
            coarse = nd.zoom(nd.uniform_filter(band.astype(float), band.shape[0] / wanted.shape[0]), wanted.shape[0] / band.shape[0], order=1)
            seen = coarse > 0
            x, y = np.quantile(coarse[seen], QUANTILES), np.quantile(wanted[seen[:wanted.shape[0], :wanted.shape[1]]], QUANTILES)
            x = np.maximum.accumulate(x + np.arange(len(x)) * 1e-3); y = np.maximum.accumulate(y)
            darkest, brightest = min(float(np.percentile(band, 0.1)), x[0] - 1), max(float(np.percentile(band, 99.8)), x[-1] + 1)
            # What is darker or brighter than anything the satellite can make out goes on at the steepness of the curve's end
            below = y[0] - (x[0] - darkest) * BEYOND * (y[3] - y[0]) / (x[3] - x[0])
            above = y[-1] + (brightest - x[-1]) * BEYOND * (y[-1] - y[-4]) / (x[-1] - x[-4])
            self.curves.append((np.r_[darkest, x, brightest], np.r_[min(y[0], max(DARKEST, below)), y, max(y[-1], min(WHITEST, above))]))

    def __call__(self, photo):
        return np.stack([np.interp(band, x, y).astype('f4') for band, (x, y) in zip(photo[:3], self.curves)])


class SeamedCalibration:
    """For a photo put together from two flights with different colours: one curve for each side of the seam.
    `is_east(square, pixels)` tells for every pixel of a square on which side it lies."""

    def __init__(self, photo, satellite, square, is_east):
        side = is_east(square, photo.shape[1])
        # The sea lies on one side only, and is bright in the photo but dark to the satellite: it would bend that side's curves
        is_sea = nd.zoom(nd.binary_dilation(satellite[2] > satellite[0], iterations=4).astype('f4'), photo.shape[1] / satellite.shape[1], order=0) > 0.5
        self.is_east = is_east
        self.west, self.east = (Calibration(np.where(part & ~is_sea[:side.shape[0], :side.shape[1]], np.maximum(photo[:3], 1), 0), satellite) for part in (~side, side))

    def __call__(self, photo, square):
        return np.where(self.is_east(square, photo.shape[1]), self.east(photo), self.west(photo))


def renewed(colours, satellite, spots, metres_per_pixel):
    """Gives an older photo the satellite's colours where something was built since. `spots`: row, column and radius, in pixels."""
    rows, columns = np.mgrid[:colours.shape[1], :colours.shape[2]]
    inside = np.any([np.hypot(rows - row, columns - column) < radius for row, column, radius in spots], axis=0)
    seen_from_far = np.stack([nd.gaussian_filter(band, 9 / metres_per_pixel) for band in colours])
    changed = inside & (np.abs(seen_from_far - satellite).max(0) > CHANGED)
    share = np.clip(nd.gaussian_filter(nd.binary_dilation(changed, iterations=round(8 / metres_per_pixel)).astype('f4'), 5 / metres_per_pixel) * 1.6 - 0.3, 0, 1)
    return colours * (1 - share) + satellite * share


def evened(colours, satellite, metres_per_pixel, over_m=60):
    """Photos patched together from several flights: takes every part to the satellite's brightness and tint around it."""
    side = colours.shape[1]
    step = max(1, side // 512)
    wide = np.stack([nd.zoom(band, side / step / band.shape[0], order=1) for band in satellite])
    spread = over_m / metres_per_pixel / step
    out = []
    for band, wanted in zip(colours, wide):
        small = band[::step, ::step][:wanted.shape[0], :wanted.shape[1]]
        factor = nd.gaussian_filter(wanted[:small.shape[0], :small.shape[1]], spread) / np.maximum(nd.gaussian_filter(small, spread), 1e-3)
        out.append(band * nd.zoom(np.clip(factor, 0.4, 2.5), side / factor.shape[0], order=1)[:side, :side])
    out = np.stack(out)
    # Each flight had its own idea of green: the structure stays, most of the tint is the satellite's
    light = out.mean(0)
    tint = np.stack([nd.zoom(nd.gaussian_filter(band, spread), side / band.shape[0], order=1)[:side, :side] for band in wide])
    return 0.4 * out + 0.6 * light * tint / tint.mean(0)


def tinted(colours, satellite):
    """Light and shade of a photo with the satellite's tint: for photos whose own colours are coarse and run over the edges of bright concrete."""
    side = colours.shape[1]
    wide = np.stack([np.asarray(Image.fromarray(band.astype('f4')).resize((side, side), Image.BICUBIC)) for band in satellite])
    tint = wide / np.maximum(wide.mean(0), 0.01)
    return colours.mean(0) * np.clip(tint, 0.3, 2)


BLUISH, DARK = (0.92, 1.12), (0.16, 0.10)  # blue against red and green; reflectance
TINT_REACH_M = 8


def without_sky_tint(colours, kinds, metres_per_pixel):
    """Shade on a photo was lit by the blue sky alone and looks purple once the Sun shines on it. It keeps its brightness and
    gets the tint of the lit ground around it. Water, where `kinds` add up to nothing, stays blue."""
    side = colours.shape[1]
    ramp = lambda x, low, high: np.clip((x - low) / (high - low), 0, 1)
    water = np.asarray(Image.fromarray((1 - np.clip(kinds.sum(0), 0, 1)).astype('f4')).resize((side, side), Image.BILINEAR))
    light = colours.mean(0)
    bluish = 2 * colours[2] / np.maximum(colours[0] + colours[1], 0.01)
    share = nd.gaussian_filter(ramp(bluish, *BLUISH) * ramp(light, *DARK) * ramp(water, 0.3, 0.05), 0.5 / metres_per_pixel)
    step = max(1, round(1 / metres_per_pixel))
    is_lit = ((1 - share) * (1 - water))[::step, ::step] ** 4 + 1e-4
    blurred = lambda band: nd.gaussian_filter(band[::step, ::step] * is_lit, TINT_REACH_M / metres_per_pixel / step)
    tint = np.stack([blurred(band) for band in colours]) / np.maximum(blurred(light), 1e-7)
    wide = np.stack([np.asarray(Image.fromarray(band.astype('f4')).resize((side, side), Image.BILINEAR)) for band in tint])
    return colours * (1 - share) + light * wide * share


def lit(colours, outline, edge):
    """Lifts the shadow that something threw on the day of the photo: the ground in it only lacks the Sun's share of the light.
    `outline`: column and row of its corners, `edge`: pixels over which it fades."""
    mask = Image.new('L', colours.shape[:0:-1])
    ImageDraw.Draw(mask).polygon([tuple(point) for point in outline], fill=1)
    inside = np.asarray(mask) > 0
    if not inside.any(): return colours
    light = colours.mean(0)
    around = nd.binary_dilation(inside, iterations=round(6 * edge)) & ~nd.binary_dilation(inside, iterations=round(2 * edge))
    dark = inside & (light < 0.6 * np.median(light[around]))
    if not dark.any(): return colours
    share = nd.gaussian_filter(nd.binary_opening(dark, iterations=max(1, round(edge / 2))).astype('f4'), edge / 2)
    gain = np.median(colours[:, around], axis=1) / np.maximum(np.median(colours[:, dark], axis=1), 0.01)
    return colours * (1 + share * (gain[:, None, None] - 1))
