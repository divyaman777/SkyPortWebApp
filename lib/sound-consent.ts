/** Does this visitor want to hear the films, and may they be heard with the ring switch off? */

const STORAGE_KEY = 'skyport_ride_sound';

export function wantsSound(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function rememberSound(isOn: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, isOn ? 'on' : 'off');
  } catch {
    // private browsing: only for this visit
  }
}

/** iPhones play the sound of web pages only when their ring switch is on, unless a page says that it plays music. */
export function announceSound(type: 'playback' | 'auto'): void {
  const { audioSession } = navigator as Navigator & { audioSession?: { type: string } };
  if (audioSession) audioSession.type = type;
}
