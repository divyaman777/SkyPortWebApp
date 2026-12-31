/** What a phone's screen has to do while it is behind the lenses of a viewer. */

/** Phones: a tablet does not fit into any viewer. */
const LARGEST_PHONE = 540; // points across its short side

export const isPhone = (): boolean => Math.min(window.screen.width, window.screen.height) < LARGEST_PHONE;

/** Without bars, and lying on its side. An iPhone allows neither to a web page: there it stays as it is. */
async function fill(): Promise<void> {
  try {
    await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
    // Not every browser knows it, and TypeScript leaves it out
    await (window.screen.orientation as ScreenOrientation & { lock?: (to: string) => Promise<void> }).lock?.('landscape');
  } catch { /* it is turned by hand */ }
}

/** Lets the picture reach under the camera of the phone, or its two halves would not stand in the middle. */
function reachEdges(): () => void {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (!meta || meta.content.includes('viewport-fit')) return () => {}; // the page of a phone does so anyway
  const { content } = meta;
  meta.content = `${content}, viewport-fit=cover`;
  return () => { meta.content = content; };
}

/** Must be called from a tap. @param onLeave the visitor has left the full screen, as with the back button of an Android phone; @returns gives the screen back */
export function takeScreen(onLeave: () => void): () => void {
  const giveEdgesBack = reachEdges();
  void fill();
  const onChange = () => { if (!document.fullscreenElement) onLeave(); };
  document.addEventListener('fullscreenchange', onChange);
  return () => {
    document.removeEventListener('fullscreenchange', onChange);
    giveEdgesBack();
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  };
}
