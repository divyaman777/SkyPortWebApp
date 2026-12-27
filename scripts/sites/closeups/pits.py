"""Flame pits: the ground heights known from space are far too coarse for them. Outlines are read from Sentinel-2
(for Kourou from a 2 m photo), metres east and north of the rocket; depths as published."""
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

DECK_M = 17        # from the rocket to the edge that the deck ends at: there the pit's wall is upright
DECK_WALL_M = 1.5  # by which it leans: about one step between the ground's nodes
STEEPEST = 1.1     # elsewhere its sides are banks
LEVEL_SHARE = 0.3  # of the way out, before the floor starts to rise
FINER = 4          # outlines are measured this many times finer than the nodes

PITS = {
    # "The launch complex measures 250 × 100 m with a depth of 45 m": ICOMOS/IAU Thematic Study no. 2, p. 13:1
    'baikonur-1-5': [{'towards': 90, 'depth': 45, 'outline': [(10, 36), (60, 62), (110, 72), (160, 58), (205, 34), (226, 8), (210, -16), (160, -36), (110, -50), (60, -52), (10, -38)]}],
    # Depth not published: as far down as the model's foundation reaches
    'baikonur-31-6': [{'towards': 310, 'depth': 27, 'outline': [(-116, 101), (-56, 80), (-21, 87), (7, 71), (22, 43), (29, 28), (7, 24), (-13, -17), (-23, -35), (-50, -40), (-76, -22), (-90, -2), (-90, 48)]}],
    # 32 m: russianspaceweb.com/vostochny_soyuz2_pad.html
    'vostochny-1s': [{'towards': 34, 'depth': 32, 'outline': [(-58, 24), (-41, 89), (-1, 112), (101, 165), (119, 154), (120, 137), (94, 2), (44, -41), (14, -14), (-22, 8)]}],
}


def banks_of(pit, way, side, metres):
    """Which nodes lie in a pit, and how far from its nearest bank: measured finer than the nodes, or slanting rims would be saw teeth."""
    fine = side * FINER
    line = (np.arange(fine) - (FINER - 1) / 2) * metres / FINER - (side - 1) * metres / 2
    east, north = np.meshgrid(line, -line)
    mask = Image.new('L', (fine, fine))
    to_pixels = lambda metre: (metre - line[0]) * FINER / metres
    ImageDraw.Draw(mask).polygon([(to_pixels(e), to_pixels(-n)) for e, n in pit['outline']], fill=1)
    # Banks start at every edge but the deck's
    is_deck = (east * np.sin(way) + north * np.cos(way) < DECK_M) & (np.hypot(east, north) < 2.2 * DECK_M)
    from_bank = nd.distance_transform_edt((np.asarray(mask) > 0) | is_deck) * metres / FINER
    at_nodes = (slice(FINER // 2, None, FINER),) * 2
    return (np.asarray(mask) > 0)[at_nodes], from_bank[at_nodes]


def cut(name, heights, size):
    """Lowers the ground where the pits are. `heights`: on the nodes of a square around the rocket. Also gives back how far each node went down."""
    side = heights.shape[0]
    metres = size / (side - 1)
    line = np.arange(side) * metres - size / 2
    east, north = np.meshgrid(line, -line)
    down, deck = np.zeros_like(heights), heights[side // 2, side // 2]
    for pit in PITS.get(name, ()):
        way = np.radians(pit['towards'])
        along = east * np.sin(way) + north * np.cos(way) - DECK_M
        inside, from_bank = banks_of(pit, way, side, metres)
        share = np.clip(along / along[inside].max(), 0, 1)
        rise = np.clip((share - LEVEL_SHARE) / (1 - LEVEL_SHARE), 0, 1)
        floor = pit['depth'] * (1 - rise ** 2 * (3 - 2 * rise))
        # The radar heights already sink towards the pit, and depths are counted from the deck
        deepest = np.maximum(0, heights - (deck - pit['depth']))
        down = np.maximum(down, np.where(inside, np.minimum(np.minimum(floor, STEEPEST * from_bank), deepest) * np.clip(along / DECK_WALL_M, 0, 1), 0))
    return heights - down, down


def painted(colours, down):
    """The satellite saw the pit half in its own shadow. It is concrete and bare banks throughout: the brighter part tells their colour."""
    pixels = colours.shape[1]
    depth = np.asarray(Image.fromarray(down.astype('f4')).resize((pixels, pixels), Image.BILINEAR))
    share = np.clip(depth / 1.5, 0, 1)
    if not share.any(): return colours
    lit = np.percentile(colours[:, share > 0.99], 70, axis=1)[:, None, None]
    grain = colours / np.maximum(nd.gaussian_filter(colours, (0, 6, 6)), 0.01)
    return colours * (1 - share) + lit * np.clip(grain, 0.8, 1.2) * share
