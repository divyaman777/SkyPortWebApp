/** Music for a ride or a video. Both are still good without it, so nothing here ever fails loudly. */

const RATE = 48_000;

async function orSilence<T>(load: () => Promise<T>): Promise<T | null> {
  try {
    return await load();
  } catch (err) {
    console.warn('[SKYPORT] There is no music:', err);
    return null;
  }
}

/** The file as it is, for a video. */
export const fetchMusic = (url: string): Promise<ArrayBuffer | null> => orSilence(async () => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.arrayBuffer();
});

/** Ready to be played. */
export const loadMusic = (url: string): Promise<AudioBuffer | null> => orSilence(async () => {
  const file = await fetchMusic(url);
  return file && new OfflineAudioContext(2, 1, RATE).decodeAudioData(file);
});
