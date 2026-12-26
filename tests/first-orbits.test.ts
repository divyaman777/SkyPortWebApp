import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { loadCatalog } from '@/lib/catalog';
import { loadFirstOrbits, PATIENCE_MS } from '@/lib/first-orbits';
import { initializeTLEs } from '@/lib/satellite-engine';

vi.mock('@/lib/catalog', () => ({ loadCatalog: vi.fn() }));
vi.mock('@/lib/satellite-engine', () => ({ initializeTLEs: vi.fn() }));

const never = () => new Promise<never>(() => {});
const after = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));
const isReadyAfter = async (ms: number) => {
  let isReady = false;
  void loadFirstOrbits().then(() => { isReady = true; });
  await vi.advanceTimersByTimeAsync(ms);
  return isReady;
};

beforeEach(() => { vi.useFakeTimers(); vi.resetAllMocks(); });
afterEach(() => { vi.useRealTimers(); });

it('opens as soon as CelesTrak has answered, without waiting for the catalogue', async () => {
  vi.mocked(initializeTLEs).mockReturnValue(after(800));
  vi.mocked(loadCatalog).mockReturnValue(never());
  expect(await isReadyAfter(900)).toBe(true);
  expect(loadCatalog).toHaveBeenCalled();
});

it('opens with the orbits of the catalogue when CelesTrak never answers', async () => {
  vi.mocked(initializeTLEs).mockReturnValue(never());
  vi.mocked(loadCatalog).mockImplementation(() => after(500).then(() => null));
  expect(await isReadyAfter(PATIENCE_MS + 600)).toBe(true);
});

it('opens when CelesTrak gives an error', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.mocked(initializeTLEs).mockRejectedValue(new Error('no network'));
  vi.mocked(loadCatalog).mockReturnValue(never());
  expect(await isReadyAfter(10)).toBe(true);
});
