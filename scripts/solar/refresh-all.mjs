/** Refreshes the paths of several spacecraft without letting one that fails spoil the others. */

/**
 * One after the other, because JPL asks for one request at a time.
 * @template {{ id: string }} Craft
 * @template Path
 * @param {Craft[]} crafts
 * @param {Record<string, Path>} previous  what was published last time, kept for those that fail
 * @param {(craft: Craft) => Promise<Path>} refresh
 * @param {(message: string) => void} warn
 * @returns {Promise<{ paths: Record<string, Path>, refreshed: number }>}
 */
export async function refreshAll(crafts, previous, refresh, warn) {
  /** @type {Record<string, Path>} */
  const paths = {};
  let refreshed = 0;
  for (const craft of crafts) {
    const { id } = craft;
    try {
      paths[id] = await refresh(craft);
      refreshed++;
    } catch (err) {
      warn(`${id} was not refreshed: ${err.message}`);
      if (previous[id]) paths[id] = previous[id];
    }
  }
  return { paths, refreshed };
}
