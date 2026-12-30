/**
 * All worlds in one place, so that the 3D library is downloaded once.
 * Opening a world straight from the page would give each its own copy of it.
 */
export { EarthScene } from './earth-scene';
export const loadSolarSystemView = () => import('./solar/solar-view');
export const loadSiteView = () => import('./sites/site-view');
export const loadLandingView = () => import('./landing/landing-view');
export const loadRideView = () => import('./ride/ride-view');
export const loadStarshipView = () => import('./starship/starship-view');
export const loadPointView = () => import('./point/point-view');
export const loadTonightView = () => import('./tonight/tonight-view');
