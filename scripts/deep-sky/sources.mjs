/** Downloads the photos and reads what their pages say about them. */

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'fs';
import { resolve } from 'path';

const PHOTO_HOSTS = { eso: 'https://cdn.eso.org/images', noirlab: 'https://storage.noirlab.edu/media/archives/images' };

/** Files already in the download directory are not fetched again. */
export async function source(directory, name, url, options) {
  const file = resolve(directory, name);
  if (existsSync(file)) return file;
  mkdirSync(directory, { recursive: true });
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`${res.status} for ${url}`);
  writeFileSync(`${file}.part`, Buffer.from(await res.arrayBuffer()));
  renameSync(`${file}.part`, file); // an interrupted download is never mistaken for a whole one
  return file;
}

export function photoFile(directory, photo) {
  const host = photo.startsWith('eso') ? PHOTO_HOSTS.eso : PHOTO_HOSTS.noirlab;
  return source(directory, `${photo}.jpg`, `${host}/publicationjpg/${photo}.jpg`);
}

/** The page's text, with | wherever there was a tag. */
const plainText = html => html
  .replace(/<(script|style)[\s\S]*?<\/\1>/g, '')
  .replace(/<[^>]+>/g, '|')
  .replace(/&[#\w]+;/g, ' ')
  .replace(/[\s|]*\|[\s|]*/g, '|');

/** Position and size as published. The scale and the rotation can be trusted, the centre only roughly. */
export async function readPublished(directory, photo, page) {
  const text = plainText(readFileSync(await source(directory, `${photo}.html`, page), 'utf8'));
  const field = label => {
    const value = text.split(`${label}|`)[1]?.split('|')[0];
    if (!value) throw new Error(`No "${label}" on ${page}`);
    return value;
  };
  const [hours, minutes, seconds] = field('Position (RA):').split(' ').map(Number);
  const [, sign, degrees, arcminutes, arcseconds] = field('Position (Dec):').match(/(-?)(\d+)\D+(\d+)\D+([\d.]+)/);
  const [, width, height] = field('Field of view:').match(/([\d.]+) x ([\d.]+)/).map(Number);
  const [, turn, side] = field('Orientation:').match(/([\d.]+)\D+?(left|right)/);
  return {
    file: await photoFile(directory, photo),
    published: {
      ra: (hours + minutes / 60 + seconds / 3600) * 15,
      dec: (sign ? -1 : 1) * (Number(degrees) + arcminutes / 60 + arcseconds / 3600),
      width, height,
      north: Number(turn) * (side === 'left' ? 1 : -1),
    },
  };
}
