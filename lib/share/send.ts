/** The ways out for a finished picture or video: the device's share sheet, a saved file, or a link to a network. */

export type SendOutcome = 'shared' | 'cancelled' | 'failed';

/** Phones and tablets hand the file on to Instagram, WhatsApp and the rest; the share menus of computers have none of them. */
export const canSendFile = (file: File): boolean =>
  typeof navigator.canShare === 'function' && navigator.maxTouchPoints > 0 && navigator.canShare({ files: [file] });

/** Only the file: with words or a link beside it, Instagram offers no stories, or drops out of the list. Needs a fresh tap. */
export async function sendFile(file: File): Promise<SendOutcome> {
  try {
    await navigator.share({ files: [file], title: '' });
    return 'shared';
  } catch (err) {
    return err instanceof DOMException && err.name === 'AbortError' ? 'cancelled' : 'failed';
  }
}

export function saveFile(file: File, url: string): void {
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
}

export interface Network { name: string; href: string }

/** None of them takes a file from a web page, only words and a link. */
export function networksFor(message: string, link: string): Network[] {
  const [text, url] = [encodeURIComponent(message), encodeURIComponent(link)];
  return [
    { name: 'WhatsApp', href: `https://wa.me/?text=${text}%20${url}` },
    { name: 'X', href: `https://x.com/intent/post?text=${text}&url=${url}` },
    { name: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${url}` },
    { name: 'Telegram', href: `https://t.me/share/url?url=${url}&text=${text}` },
  ];
}
