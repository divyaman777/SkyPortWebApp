/**
 * instagram.ts
 *
 * Instagram takes a file only from a phone's own share menu, never from a web
 * page. Where that menu is missing, the visitor saves the file and picks it in
 * Instagram; these are the words for doing so on each kind of device.
 */

import type { ShareFormat } from './formats';

export type Device = 'apple' | 'android' | 'computer';
type Medium = 'picture' | 'video';

interface DeviceTraits { userAgent: string; maxTouchPoints: number }

/** An iPad says that it is a Mac, but no Mac has a touch screen. */
export function deviceOf({ userAgent, maxTouchPoints }: DeviceTraits): Device {
  if (/iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) return 'apple';
  return /Android/.test(userAgent) ? 'android' : 'computer';
}

/** The first one is Instagram's own address for opening its app at a new story. */
export const instagramAddress = (device: Device, format: ShareFormat): string =>
  (device !== 'computer' && format === 'story' ? 'https://www.instagram.com/create/story' : 'https://www.instagram.com/');

/** iPhones and iPads save downloads to Files, where Instagram does not look. */
const APPLE_SAVING: Record<Medium, string> = {
  picture: 'Hold your finger on the picture above and tap “Save to Photos”.',
  video: 'The video goes to the Files app, under Downloads. Open it there, tap Share, then “Save Video”.',
};

export function instagramSteps(device: Device, medium: Medium, format: ShareFormat): string[] {
  if (device === 'computer') {
    return [
      `The ${medium} is saved in your downloads.`,
      format === 'story' ? 'Stories are made in the phone app: send the file to your phone, or open this page there.' : 'Open Instagram, start a new post and choose the file.',
    ];
  }
  return [
    device === 'apple' ? APPLE_SAVING[medium] : `The ${medium} is saved on your device.`,
    `Open Instagram, start a new ${format} and choose the ${medium}.`,
    ...(format === 'story' ? ['Add a Link sticker and paste, so that friends can open it. The link is copied.'] : []),
  ];
}
