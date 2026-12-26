/**
 * The real space sites, grouped into places that share one piece of ground:
 * the pads of Cape Canaveral are neighbours, so whoever visits one sees the rest.
 */

import { readFileSync } from 'fs';

const EARTH_RADIUS_M = 6371008.8;
const NEIGHBOUR_M = 6000;
const rad = degrees => (degrees * Math.PI) / 180;
const deg = radians => (radians * 180) / Math.PI;

const facts = name => JSON.parse(readFileSync(new URL(`./facts/${name}.json`, import.meta.url), 'utf8'));
export const loadSites = () => ['antennas', 'radio', 'observatories', 'launch-pads'].flatMap(facts);
export const loadRockets = () => facts('rockets');

/** [east, north] in metres from `origin`. */
export function offsetFrom(origin, { lat, lon }) {
  return [rad(lon - origin.lon) * EARTH_RADIUS_M * Math.cos(rad(origin.lat)), rad(lat - origin.lat) * EARTH_RADIUS_M];
}
export function atOffset(origin, [east, north]) {
  return { lat: origin.lat + deg(north / EARTH_RADIUS_M), lon: origin.lon + deg(east / (EARTH_RADIUS_M * Math.cos(rad(origin.lat)))) };
}
const distance = (a, b) => Math.hypot(...offsetFrom(a, b));

/** Every known position at a site: its hardware, or the site itself. */
export function hardwarePositions(site) {
  const own = site.hardware.filter(({ lat }) => lat != null).map(({ lat, lon }) => ({ lat, lon }));
  return own.length > 0 ? own : [{ lat: site.lat, lon: site.lon }];
}

/**
 * The place's origin is its first site's published position, so that site
 * stands exactly at the centre of its photo.
 */
export function groupIntoPlaces(sites) {
  const places = [];
  for (const site of sites) {
    const near = places.filter(place => place.sites.some(other => distance(other, site) < NEIGHBOUR_M));
    const merged = near.shift() ?? { sites: [] };
    if (merged.sites.length === 0) places.push(merged);
    near.forEach(place => {
      merged.sites.push(...place.sites);
      places.splice(places.indexOf(place), 1);
    });
    merged.sites.push(site);
  }
  return places.map(place => {
    const { id, lat, lon, elevationM, country } = place.sites[0];
    return { id, lat, lon, elevationM, country, sites: place.sites };
  });
}
