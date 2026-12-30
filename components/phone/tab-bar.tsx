'use client';

/** The five ways through the app, within reach of a thumb. */

import { Globe, LayoutGrid, Orbit, Rocket, Telescope } from 'lucide-react';
import { closeOverlay, openOverlay } from '@/lib/phone/phone-store';
import { openWorld } from '@/lib/world-store';
import { boardRide } from '../ride-button';
import { useCover } from './use-cover';

export const TABS_ID = 'phone-tabs';

export type Tab = 'earth' | 'sky' | 'planets';

interface TabBarProps {
  current: Tab;
  /** Slid down, to leave the bottom of the screen to a sheet. */
  isAway: boolean;
  onEarth: () => void;
  onSky: () => void;
}

export function TabBar({ current, isAway, onEarth, onSky }: TabBarProps) {
  const ref = useCover('tabs', 'bottom', !isAway);
  const go = (action: () => void) => () => {
    closeOverlay();
    action();
  };
  const tabs = {
    earth: { name: 'Earth', icon: Globe, onClick: go(onEarth) },
    sky: { name: 'My sky', icon: Telescope, onClick: go(onSky) },
    planets: { name: 'Planets', icon: Orbit, onClick: go(() => openWorld('solar')) },
  };
  const tab = (id: Tab) => {
    const { name, icon: Icon, onClick } = tabs[id];
    return <button onClick={onClick} aria-current={current === id ? 'page' : undefined} className="phone-tab"><Icon aria-hidden /><span>{name}</span></button>;
  };
  return (
    <nav ref={ref} id={TABS_ID} aria-label="Main" className="phone-tabs phone-ui" data-away={isAway} inert={isAway}>
      {tab('earth')}
      {tab('sky')}
      <button onClick={go(boardRide)} aria-label="Ride to space" className="phone-tab phone-tab-main"><span><Rocket aria-hidden /></span><span>Ride</span></button>
      {tab('planets')}
      <button onClick={() => openOverlay('explore')} className="phone-tab"><LayoutGrid aria-hidden /><span>Explore</span></button>
    </nav>
  );
}
