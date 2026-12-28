'use client';

import { useState, useEffect, useRef } from 'react';
import { SlidersHorizontal, Coffee, Settings2, ChevronUp, ChevronDown, Check, Play } from 'lucide-react';
import { SearchBox, type SearchPlace } from '@/components/search-box';
import type { Satellite } from '@/lib/satellite-data';

interface SimulationOption {
  id: string;
  name: string;
  description: string;
  agency: string;
  status: 'ACTIVE' | 'NEW' | 'UPCOMING' | 'COMPLETED';
  /** Fills the screen, in place of being switched on over the globe. */
  isFilm?: boolean;
}

const SIMULATIONS: SimulationOption[] = [
  {
    id: 'starship',
    name: 'Starship Flight 16',
    description: 'Launch, orbit and both catches in 3D, with cameras on board and on the tower',
    agency: 'SpaceX',
    status: 'NEW',
    isFilm: true,
  },
  {
    id: 'artemis-ii',
    name: 'Artemis II',
    description: "Replay the April 2026 crewed flight around the Moon on NASA's recorded path",
    agency: 'NASA',
    status: 'COMPLETED',
  },
  {
    id: 'starlink',
    name: 'Starlink',
    description: 'Every Starlink in orbit, with its likely laser links to neighbours',
    agency: 'SpaceX',
    status: 'ACTIVE',
  },
];

export const SIMULATION_IDS = SIMULATIONS.filter(({ isFilm }) => !isFilm).map(({ id }) => id);

interface NavigationBarProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  /** The hand-modelled satellites and the Moon, listed first in search results. */
  tracked: Satellite[];
  /** Worlds and sites on Earth. */
  places: SearchPlace[];
  onResultSelect: (satellite: Satellite) => void;
  onFilterToggle: () => void;
  onSupportClick: () => void;
  activeSimulations?: string[];
  onSimulationToggle?: (id: string) => void;
}

export function NavigationBar({ searchQuery, onSearchChange, tracked, places, onResultSelect, onFilterToggle, onSupportClick, activeSimulations = [], onSimulationToggle }: NavigationBarProps) {
  const [cursorVisible, setCursorVisible] = useState(true);
  const [simDropdownOpen, setSimDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const interval = setInterval(() => {
      setCursorVisible(prev => !prev);
    }, 500);
    return () => clearInterval(interval);
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setSimDropdownOpen(false);
      }
    }
    if (simDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [simDropdownOpen]);

  const activeCount = activeSimulations.length;

  return (
    <header className="fixed top-0 left-0 right-0 z-50 h-14 glass-panel border-b border-[rgba(0,255,65,0.2)]">
      <div className="flex items-center justify-between h-full px-2 sm:px-4 gap-2">
        {/* Logo */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-shrink-0">
          <div className="flex flex-col">
            <span className="text-lg sm:text-xl font-bold tracking-tight">
              <span className="text-[#00FF41] glow-green">SKY</span>
              <span className="text-[#00D4FF] glow-cyan">PORT</span>
            </span>
            <span className="text-[10px] text-muted-foreground tracking-widest hidden sm:block">EVERY SATELLITE ABOVE YOU</span>
          </div>
          <span className={`text-[#00FF41] hidden sm:inline ${cursorVisible ? 'opacity-100' : 'opacity-0'}`}>▮</span>
        </div>

        {/* Right side controls */}
        <div className="flex items-center gap-1.5 sm:gap-4 min-w-0">
          <SearchBox
            query={searchQuery}
            onQueryChange={onSearchChange}
            tracked={tracked}
            places={places}
            onSelect={onResultSelect}
            isCursorVisible={cursorVisible}
          />

          {/* Simulate dropdown */}
          <div className="relative group/sim flex-shrink-0" ref={dropdownRef}>
            <button
              onClick={() => setSimDropdownOpen(prev => !prev)}
              aria-label="Simulations"
              aria-expanded={simDropdownOpen}
              className={`flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-1.5 rounded transition-all text-sm ${
                activeCount > 0
                  ? 'bg-[rgba(0,212,255,0.1)] border border-[rgba(0,212,255,0.4)]'
                  : 'glass-panel hover:border-[#00D4FF]'
              }`}
            >
              <Settings2 className={`w-4 h-4 ${activeCount > 0 ? 'text-[#00D4FF]' : 'text-muted-foreground'}`} />
              <span className={`hidden sm:inline ${activeCount > 0 ? 'text-[#00D4FF]' : 'text-muted-foreground'}`}>
                [--simulate]
              </span>
              {activeCount > 0 ? (
                <span className="flex items-center justify-center w-5 h-5 rounded-full bg-[#00D4FF] text-[#0a0a0f] text-[10px] font-bold">
                  {activeCount}
                </span>
              ) : (
                <span className="text-[8px] bg-[rgba(0,255,65,0.15)] text-[#00FF41] px-1.5 py-0.5 rounded font-bold animate-pulse">
                  NEW
                </span>
              )}
              {simDropdownOpen
                ? <ChevronUp className="w-3 h-3 text-[#00D4FF] hidden sm:inline" />
                : <ChevronDown className="w-3 h-3 text-muted-foreground hidden sm:inline" />
              }
            </button>

            {/* Dropdown panel */}
            {simDropdownOpen && (
              <div className="absolute right-0 top-full mt-2 w-[calc(100vw-1rem)] max-w-80 glass-panel rounded-lg border border-[rgba(0,255,65,0.25)] overflow-hidden animate-in z-50">
                {/* Header */}
                <div className="flex items-center justify-between px-4 py-3 border-b border-[rgba(0,255,65,0.15)]">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="text-[#00FF41]">$</span>
                    <span className="text-muted-foreground">select_simulation</span>
                  </div>
                  <span className="text-[#00D4FF] text-xs">{activeCount} active</span>
                </div>

                {/* Simulation options */}
                <div className="p-2">
                  {SIMULATIONS.map(sim => {
                    const isActive = activeSimulations.includes(sim.id);
                    return (
                      <button
                        key={sim.id}
                        onClick={() => {
                          if (sim.isFilm) setSimDropdownOpen(false);
                          onSimulationToggle?.(sim.id);
                        }}
                        className={`w-full flex items-start gap-3 p-3 rounded-lg transition-all text-left ${
                          isActive
                            ? 'bg-[rgba(0,212,255,0.08)] border border-[rgba(0,212,255,0.3)]'
                            : 'hover:bg-[rgba(255,255,255,0.03)] border border-transparent'
                        }`}
                      >
                        {/* Checkbox */}
                        <div className={`flex-shrink-0 mt-0.5 w-5 h-5 rounded flex items-center justify-center transition-all ${
                          isActive
                            ? 'bg-[#00D4FF]'
                            : 'border border-[rgba(255,255,255,0.2)]'
                        }`}>
                          {isActive && <Check className="w-3 h-3 text-[#0a0a0f]" strokeWidth={3} />}
                          {sim.isFilm && <Play className="w-3 h-3 text-[#00FF41]" fill="currentColor" />}
                        </div>

                        {/* Info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[#00D4FF] font-bold text-sm">{sim.name}</span>
                            {(sim.status === 'ACTIVE' || sim.status === 'NEW') && (
                              <span className="text-[9px] bg-[rgba(0,255,65,0.15)] text-[#00FF41] px-1.5 py-0.5 rounded font-bold">
                                {sim.status}
                              </span>
                            )}
                            {sim.status === 'COMPLETED' && (
                              <span className="text-[9px] bg-[rgba(68,138,255,0.18)] text-[#7FB0FF] px-1.5 py-0.5 rounded font-bold">
                                MISSION COMPLETE
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-muted-foreground mt-0.5">{sim.description}</p>
                          <p className="text-[10px] text-muted-foreground/60 mt-0.5">{sim.agency}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Footer */}
                <div className="px-4 py-3 border-t border-[rgba(0,255,65,0.1)]">
                  <p className="text-[11px] text-muted-foreground/60 flex items-center gap-1.5">
                    <span className="text-[#FFB300]">*</span>
                    More simulations coming soon
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Filter toggle */}
          <button
            onClick={onFilterToggle}
            aria-label="Filter satellites by category"
            className="flex items-center gap-2 glass-panel px-2 sm:px-3 py-1.5 rounded hover:border-[#00FF41] transition-colors text-sm flex-shrink-0"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#00FF41]" />
            <span className="hidden md:inline text-muted-foreground">[--filter]</span>
          </button>

          {/* Support — coffee icon */}
          <button
            onClick={onSupportClick}
            className="p-1.5 rounded transition-all duration-200 hover:bg-[rgba(255,180,0,0.15)] flex-shrink-0"
            title="Fuel the mission"
            aria-label="Support Skyport"
          >
            <Coffee className="w-4 h-4 text-[#FFB300]" />
          </button>
        </div>
      </div>
    </header>
  );
}
