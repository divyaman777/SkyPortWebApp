/** NASA GIBS: yesterday's satellite photos of the whole Earth, free and CORS-enabled. */

const DAY_MS = 86400000;

export function gibsTrueColorUrl(date: string, bbox: string, width: number, height: number): string {
  const params = new URLSearchParams({
    SERVICE: 'WMS',
    REQUEST: 'GetMap',
    VERSION: '1.3.0',
    LAYERS: 'VIIRS_NOAA20_CorrectedReflectance_TrueColor',
    STYLES: '',
    CRS: 'EPSG:4326',
    BBOX: bbox,
    WIDTH: String(width),
    HEIGHT: String(height),
    FORMAT: 'image/jpeg',
    TIME: date,
  });
  return `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?${params}`;
}

export const daysAgo = (days: number): string =>
  new Date(Date.now() - days * DAY_MS).toISOString().slice(0, 10);
