'use client';

import { useState, useEffect } from 'react';
import { Eye, Rocket, Calendar, Bell, BellRing } from 'lucide-react';
import { MiniMap } from '@/components/mini-map';
import type { Satellite } from '@/lib/satellite-data';
import { fetchUpcomingLaunches, formatCountdown } from '@/lib/space-events';
import { fetchKpIndex, kpColor } from '@/lib/space-weather';
import { pushSupport, togglePassAlerts, usePassAlerts } from '@/lib/push-alerts';

interface StatusBarProps {
  /** Satellites over the user's horizon; null while their location is unknown. */
  overheadCount: number | null;
  showOverhead: boolean;
  onOverheadClick: () => void;
  selectedSatellite: Satellite | null;
  onSupportClick?: () => void;
  onViewListClick?: () => void;
  onEventsClick?: () => void;
}

// Live "NEXT LAUNCH T-xx" chip — Launch Library 2, cached 30 min
function NextLaunchChip({ onClick }: { onClick?: () => void }) {
  const [launch, setLaunch] = useState<{ name: string; net: string } | null>(null);
  const [, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchUpcomingLaunches().then(list => {
      const next = list.find(l => new Date(l.net).getTime() > Date.now());
      if (!cancelled && next) setLaunch({ name: next.name, net: next.net });
    });
    const interval = setInterval(() => setTick(t => t + 1), 1000);
    return () => { cancelled = true; clearInterval(interval); };
  }, []);

  if (!launch) return null;

  return (
    <button
      onClick={onClick}
      title={launch.name}
      className="hidden md:flex items-center gap-1.5 px-2 py-1 glass-panel rounded hover:bg-[rgba(0,255,65,0.1)] transition-colors flex-shrink-0 font-mono"
    >
      <Calendar className="w-3 h-3 text-[#00FF41]" />
      <span className="text-muted-foreground text-[10px]">LAUNCH</span>
      <span className="text-[#00FF41] font-vt323 text-sm">{formatCountdown(launch.net)}</span>
    </button>
  );
}

// "ISS overhead" push alerts toggle — backed by SkyPortService on AWS
function AlertsChip() {
  const [supported, setSupported] = useState(false);
  const { isOn: enabled, isBusy: busy } = usePassAlerts();
  useEffect(() => setSupported(pushSupport() === 'supported'), []);

  if (!supported) return null;

  const toggle = async () => {
    const error = await togglePassAlerts();
    if (error) window.alert(`[SKYPORT] ${error}`);
  };

  return (
    <button
      onClick={toggle}
      disabled={busy}
      title={enabled ? 'ISS pass alerts ON — click to disable' : 'Get notified ~10 min before the ISS passes over you'}
      className={`hidden md:flex items-center gap-1.5 px-2 py-1 glass-panel rounded transition-colors flex-shrink-0 font-mono ${
        enabled ? 'border-[rgba(0,255,65,0.5)]' : 'hover:bg-[rgba(0,255,65,0.1)]'
      } ${busy ? 'opacity-50' : ''}`}
    >
      {enabled
        ? <BellRing className="w-3 h-3 text-[#00FF41]" />
        : <Bell className="w-3 h-3 text-muted-foreground" />}
      <span className={`text-[10px] ${enabled ? 'text-[#00FF41]' : 'text-muted-foreground'}`}>
        {enabled ? 'ALERTS ON' : 'ALERTS'}
      </span>
    </button>
  );
}

// Live geomagnetic Kp index — NOAA SWPC, cached 15 min
function KpChip() {
  const [kp, setKp] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchKpIndex().then(r => { if (!cancelled && r) setKp(r.kp); });
    return () => { cancelled = true; };
  }, []);

  if (kp === null) return null;

  return (
    <div
      className="hidden lg:flex items-center gap-1.5 px-2 py-1 glass-panel rounded flex-shrink-0 font-mono"
      title={`Planetary Kp index (NOAA SWPC). ${kp >= 5 ? 'Geomagnetic storm — aurora likely!' : kp >= 4 ? 'Active conditions' : 'Quiet conditions'}`}
    >
      <span className="text-muted-foreground text-[10px]">KP</span>
      <span className="font-vt323 text-sm" style={{ color: kpColor(kp) }}>{kp.toFixed(1)}</span>
    </div>
  );
}

export function StatusBar({ overheadCount, showOverhead, onOverheadClick, selectedSatellite, onSupportClick, onViewListClick, onEventsClick }: StatusBarProps) {
  const [cursorVisible, setCursorVisible] = useState(true);

  useEffect(() => {
    const interval = setInterval(() => {
      setCursorVisible(prev => !prev);
    }, 500);
    return () => clearInterval(interval);
  }, []);

  return (
    <footer className="fixed bottom-0 left-0 right-0 z-50 h-10 glass-panel border-t border-[rgba(0,255,65,0.2)]">
      <div className="flex items-center justify-between h-full px-2 sm:px-4 gap-2">
        {/* Left - Data sources */}
        <div className="hidden sm:flex items-center gap-2 text-xs overflow-hidden min-w-0">
          <span className="text-[#00FF41] flex-shrink-0">&gt;</span>
          <span className="text-muted-foreground hidden md:inline">data:</span>
          <a href="https://celestrak.org" target="_blank" rel="noopener noreferrer" className="text-[#00D4FF] hover:text-[#00FF41] transition-colors whitespace-nowrap">Celestrak</a>
          <span className="text-muted-foreground hidden md:inline">·</span>
          <span className="text-muted-foreground hidden md:inline whitespace-nowrap">Open Notify</span>
          <span className="text-muted-foreground hidden lg:inline">·</span>
          <span className="text-muted-foreground hidden lg:inline">NOAA</span>
          <span className="text-muted-foreground hidden lg:inline">·</span>
          <span className="text-muted-foreground hidden lg:inline">NASA</span>
          <span className="text-muted-foreground flex-shrink-0">|</span>
          <span className="text-[#00FF41] flex-shrink-0">LIVE</span>
          <span className={`text-[#00FF41] flex-shrink-0 ${cursorVisible ? 'opacity-100' : 'opacity-0'}`}>_</span>
        </div>

        {/* Mobile-only: just LIVE indicator on left */}
        <div className="flex sm:hidden items-center gap-1.5 text-xs flex-shrink-0">
          <span className="text-[#00FF41]">&gt;</span>
          <span className="text-[#00FF41]">LIVE</span>
          <span className={`text-[#00FF41] ${cursorVisible ? 'opacity-100' : 'opacity-0'}`}>_</span>
        </div>

        {/* Center - Mini world map */}
        <div className="hidden lg:block">
          <MiniMap selected={selectedSatellite} />
        </div>

        {/* Right - Live chips + overhead count */}
        <div className="flex items-center gap-1.5 sm:gap-3 text-xs flex-shrink-0">
          <NextLaunchChip onClick={onEventsClick} />
          <KpChip />
          <AlertsChip />
          {showOverhead && <button
            onClick={onOverheadClick}
            title="Satellites over your horizon. Click to look up"
            className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0 hover:text-foreground"
          >
            <span className="text-muted-foreground hidden sm:inline">overhead_now:</span>
            <span className="text-[#00FF41] font-vt323 text-base glow-green">{overheadCount?.toLocaleString('en-US') ?? '?'}</span>
            <span className="text-muted-foreground hidden sm:inline">objects</span>
            <span className="text-muted-foreground sm:hidden">above you</span>
          </button>}
          <button
            onClick={onViewListClick}
            className="hidden md:flex items-center gap-2 px-2 py-1 glass-panel rounded hover:bg-[rgba(0,255,65,0.1)] transition-colors flex-shrink-0"
          >
            <Eye className="w-3 h-3 text-[#00D4FF]" />
            <span className="text-foreground">[VIEW_LIST]</span>
          </button>
          <button
            onClick={onSupportClick}
            className="group flex items-center gap-1.5 px-2 py-1 glass-panel rounded hover:border-[#FFB300] transition-all duration-200 flex-shrink-0"
            title="Fuel the mission"
          >
            <Rocket className="w-3 h-3 text-[#FFB300]" />
            <span className="text-muted-foreground group-hover:text-[#FFB300] transition-colors hidden sm:inline">[</span>
            <span className="text-[#FFB300] group-hover:glow-amber transition-all hidden sm:inline">FUEL_MISSION</span>
            <span className="text-muted-foreground group-hover:text-[#FFB300] transition-colors hidden sm:inline">]</span>
            <span className="text-[#FFB300] sm:hidden">FUEL</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
