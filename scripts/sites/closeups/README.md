# Ground photos, scans and horizons of the space sites

Python 3 with `numpy scipy scikit-image shapely pillow rasterio pyproj laspy[lazrs] duckdb`. Everything downloaded is kept in one folder, `<dir>` below; it grows to about 6 GB.

Run in this order. `build-site-ground` and `build-sites` are npm scripts.

| Step | What it does |
|---|---|
| `build-site-ground -- <dir> [places]` | wide photos (Sentinel-2) and heights. **It also writes plain near photos over the sharp ones, so always follow it with the steps below** |
| `build-sites` | tells the next steps where dishes, towers and domes stand |
| `python map_data.py <dir> [sites]` | buildings, roads, rails, tanks and water around every site, from Overture Maps |
| `python near.py <dir> [places]` | sharp near photos: USDA NAIP in the USA, `abroad.py` elsewhere |
| `python bake.py <dir> [sites]` | close squares, 512 m: photo, heights, buildings, tanks, trees. From a laser scan if `scans.json` has one, from the map if not (`mapped.py`) |
| `python horizon.py <dir> [places]` | colours and heights of the 120 km around |
| `build-sites` | once more, to note what now exists |

After moving a dish or a tower, repeat from `build-sites`: things in the scans that a model replaces are left out, and dishes are taken out of the photos (`retouch.py`).

- **Which photo or scan a place uses** is listed in `abroad.py` and `scans.json`. Only sources whose licence allows showing them here with a credit; none that exclude commercial use.
- **Colours.** Makers of aerial photos stretch their colours to taste. `colour.py` takes them back to reflectances by comparing with Sentinel-2, which measured them.
- **CBERS-4A scenes** can lie some hundred metres off. `abroad.into_place` finds the shift against Sentinel-2 and gives up if the two do not look alike.
- **Scans are older than photos.** What the photo no longer shows is dropped (`measure.PhotoCheck`); the few cases it gets wrong are in `GONE` in `bake.py`, checked by eye.
- **Without a scan** the map says what stands there, and trees come from the 1 m canopy height map of Meta and the World Resources Institute. Where no sharp photo may be used either, `mapped.painted` puts the satellite's colours on what is mapped. Most heights of buildings are typical ones, and the credits say so.
- **Rims.** Where only the satellite saw the land around, a painted square takes on its colours over the last 45 m (`near.melted`, and `melts` in its notes for the shader).
- **Shade under mapped trees** follows Beer's law from the crowns that are really drawn (`bake.under_leaves`), so its `EDGE_SHARE` must stay the one in `trees.ts`.
- **Trees** get the shape of the region's natural forest: `ecoregions.json`, from RESOLVE Ecoregions 2017 (CC BY 4.0).
- **Railways** are drawn only at Russian and Kazakh pads. Elsewhere the mapped rails lie in concrete, and gantries, cranes and telescopes move on them.
- **Radar heights** contain launch towers as hills. `bake.without_hills` and `bake.levelled` take them out around hardware; `pits.py` cuts the flame pits.
- **Exceptions checked by eye**, each with its reason next to it: `PINNED`, `REBUILT`, `SHADOWS` and `SEAMS` in `near.py`, `PLAIN` in `retouch.py`, `FELLED_M` in `mapped.py`, `CHOSEN_DAYS` in `../../build-site-ground.mjs`.
- INPE's server (CBERS-4A) answers one request at a time.
- **Towers in `../structures.mjs`** were measured in the same scans: height, spacing of the legs and centre, from horizontal slices of the points.
