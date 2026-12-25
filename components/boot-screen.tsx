'use client';

/** Full-screen boot sequence shown until the satellites are ready. */

import { useEffect, useState } from 'react';

const MESSAGES = [
  'Establishing uplink to CELESTRAK...',
  'Acquiring TLE ephemeris sets...',
  'Propagating SGP4 orbital states...',
  'Syncing lunar ephemeris...',
  'Rendering globe visualization...',
  'All systems nominal.',
];
const TOTAL_CHARS = MESSAGES.reduce((sum, message) => sum + message.length, 0);
const TICK_MS = 30;
/** Characters typed per tick: hurry up once there is nothing left to wait for. */
const TYPING_SPEED = 1;
const TYPING_SPEED_READY = 6;
const HOLD_MS = 350;

interface BootScreenProps {
  isReady: boolean;
  onFinished: () => void;
}

export function BootScreen({ isReady, onFinished }: BootScreenProps) {
  const [typed, setTyped] = useState(0);
  const [utcNow, setUtcNow] = useState('');

  // Live UTC clock for the telemetry readout
  useEffect(() => {
    const tick = () => setUtcNow(new Date().toISOString().slice(0, 19).replace('T', ' '));
    tick();
    const interval = setInterval(tick, 500);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const speed = isReady ? TYPING_SPEED_READY : TYPING_SPEED;
    const interval = setInterval(() => setTyped(count => Math.min(TOTAL_CHARS, count + speed)), TICK_MS);
    return () => clearInterval(interval);
  }, [isReady]);

  const isTypedOut = typed >= TOTAL_CHARS;
  useEffect(() => {
    if (!isReady || !isTypedOut) return;
    const timer = setTimeout(onFinished, HOLD_MS);
    return () => clearTimeout(timer);
  }, [isReady, isTypedOut, onFinished]);

  let remaining = typed;
  let line = 0;
  while (line < MESSAGES.length - 1 && remaining >= MESSAGES[line].length) {
    remaining -= MESSAGES[line].length;
    line++;
  }
  const bootLog = MESSAGES.slice(0, line);
  const loadingText = MESSAGES[line].slice(0, remaining);
  const loadingProgress = (typed / TOTAL_CHARS) * 100;

  return (
    <div className="fixed inset-0 bg-[#05070d] overflow-hidden">
      <div className="star-field" />
      <div className="scanlines" />

      {/* ── Earth's night limb rising across the bottom of the viewport ── */}
      <div className="absolute inset-x-0 bottom-0 h-[40vh] overflow-hidden pointer-events-none">
        <svg
          className="absolute inset-0 w-full h-full"
          viewBox="0 0 1600 500"
          preserveAspectRatio="xMidYMax slice"
        >
          <defs>
            <filter id="lp-blur-s" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="6" />
            </filter>
            <filter id="lp-blur-l" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="16" />
            </filter>
          </defs>

          {/* Outer atmosphere — soft cyan haze above the limb */}
          <circle cx="800" cy="2140" r="2018" fill="none" stroke="#0fa0c0" strokeOpacity="0.14" strokeWidth="30" filter="url(#lp-blur-l)" />
          {/* Tight glow hugging the limb */}
          <circle cx="800" cy="2140" r="2006" fill="none" stroke="#35d0e0" strokeOpacity="0.32" strokeWidth="10" filter="url(#lp-blur-s)" />

          {/* Planet face — flat near-black (no gradient, no banding) */}
          <circle cx="800" cy="2140" r="2000" fill="#04070c" />

          {/* Light scattering inside the limb — blurred strokes only, so the
              falloff is Gaussian-smooth with no hard boundary */}
          <circle cx="800" cy="2140" r="1990" fill="none" stroke="#1a7f8e" strokeOpacity="0.28" strokeWidth="14" filter="url(#lp-blur-s)" />
          <circle cx="800" cy="2140" r="1972" fill="none" stroke="#125864" strokeOpacity="0.12" strokeWidth="30" filter="url(#lp-blur-l)" />

          {/* The limb itself — one thin brilliant turquoise line */}
          <circle cx="800" cy="2140" r="2000" fill="none" stroke="#8FF0EA" strokeOpacity="0.95" strokeWidth="1.6" />

          {/* Graticules — whisper-fine, fading with depth */}
          {[[1988, 0.14], [1968, 0.1], [1938, 0.07], [1896, 0.05], [1840, 0.035]].map(([r, o], i) => (
            <circle key={`lp-par-${i}`} cx="800" cy="2140" r={r} fill="none" stroke="#40E0D0" strokeOpacity={o} strokeWidth="1" />
          ))}
          {[-24, -18, -12, -6, 0, 6, 12, 18, 24].map(deg => {
            const a = (deg * Math.PI) / 180;
            return (
              <line
                key={`lp-mer-${deg}`}
                x1={800 + 2000 * Math.sin(a)}
                y1={2140 - 2000 * Math.cos(a)}
                x2={800 + 1500 * Math.sin(a)}
                y2={2140 - 1500 * Math.cos(a)}
                stroke="#40E0D0"
                strokeOpacity="0.05"
                strokeWidth="1"
              />
            );
          })}

          {/* Ground stations — tiny beacons on the dark surface */}
          {[[-17, 1975, '#00FF41'], [-6, 1952, '#40E0D0'], [4, 1980, '#00D4FF'], [14, 1960, '#00FF41'], [21, 1982, '#40E0D0']].map(([deg, r, c], i) => {
            const a = ((deg as number) * Math.PI) / 180;
            const x = 800 + (r as number) * Math.sin(a);
            const y = 2140 - (r as number) * Math.cos(a);
            return (
              <g key={`lp-gs-${i}`}>
                <circle cx={x} cy={y} r="2" fill={c as string} opacity="0.8" />
                <circle cx={x} cy={y} r="6" fill="none" stroke={c as string} strokeOpacity="0.25" strokeWidth="1" />
              </g>
            );
          })}
        </svg>

        {/* Satellites skimming the limb with signal trails */}
        <div
          className="absolute w-1.5 h-1.5 rounded-full bg-[#00FF41]"
          style={{
            top: '20%',
            boxShadow: '0 0 8px #00FF41, 0 0 20px rgba(0,255,65,0.6), -14px 2px 12px rgba(0,255,65,0.25)',
            animation: 'sat-arc 13s linear infinite',
          }}
        />
        <div
          className="absolute w-1 h-1 rounded-full bg-[#00D4FF]"
          style={{
            top: '26%',
            boxShadow: '0 0 6px #00D4FF, 0 0 16px rgba(0,212,255,0.5)',
            animation: 'sat-arc 21s linear infinite',
            animationDelay: '6s',
          }}
        />
      </div>

      {/* ── HUD corner brackets ── */}
      <div className="absolute top-4 left-4 w-10 h-10 border-t border-l border-[rgba(64,224,208,0.45)]" />
      <div className="absolute top-4 right-4 w-10 h-10 border-t border-r border-[rgba(64,224,208,0.45)]" />
      <div className="absolute bottom-4 left-4 w-10 h-10 border-b border-l border-[rgba(64,224,208,0.45)]" />
      <div className="absolute bottom-4 right-4 w-10 h-10 border-b border-r border-[rgba(64,224,208,0.45)]" />

      {/* ── Top-left: station ident ── */}
      <div className="absolute top-7 left-8 font-mono text-[10px] tracking-widest z-10">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-[#00FF41] animate-pulse" />
          <span className="text-[#00FF41]">SKYPORT</span>
          <span className="text-muted-foreground">// MISSION_CONTROL</span>
        </div>
        <div className="text-muted-foreground mt-1 opacity-60">GROUND STATION — BOOT SEQUENCE</div>
      </div>

      {/* ── Top-right: live telemetry readout ── */}
      <div className="absolute top-7 right-8 font-mono text-[10px] text-right space-y-1 z-10 hidden sm:block">
        <div>
          <span className="text-muted-foreground">EPOCH </span>
          <span className="text-[#00D4FF]">{utcNow} UTC</span>
        </div>
        <div>
          <span className="text-muted-foreground">TLE_SRC </span>
          <span className="text-[#00FF41]">CELESTRAK</span>
        </div>
        <div>
          <span className="text-muted-foreground">PROPAGATOR </span>
          <span className="text-foreground">SGP4</span>
        </div>
        <div>
          <span className="text-muted-foreground">DOWNLINK </span>
          <span className="text-[#FFB300]">ACQUIRING…</span>
        </div>
      </div>

      {/* ── Center: wordmark ── */}
      <div className="absolute inset-x-0 top-[24vh] flex flex-col items-center z-10 px-4">
        {/* Logo Text */}
        <div className="text-center mb-5">
          <h1 className="text-6xl md:text-7xl font-bold tracking-[0.08em] mb-4">
            <span className="text-[#00FF41] glow-green">SKY</span>
            <span className="text-[#00D4FF] glow-cyan">PORT</span>
          </h1>
          <p className="text-base md:text-lg text-foreground/90 mb-1">Every satellite above you.</p>
          <p className="text-base md:text-lg text-foreground/90 mb-1.5">Everything they&apos;re sending down.</p>
          <p className="text-[#00FF41] text-lg font-bold glow-green tracking-widest">LIVE.</p>
        </div>

        {/* Subtext */}
        <p className="text-muted-foreground text-xs md:text-sm text-center max-w-md font-mono">
          <span className="text-[#00D4FF]">Weather imagery</span>
          <span className="mx-2 opacity-50">·</span>
          <span className="text-[#FFB300]">NASA feeds</span>
          <span className="mx-2 opacity-50">·</span>
          <span className="text-[#00FF41]">Radio transmissions</span>
        </p>

      </div>

      {/* ── Bottom-left: console boot log ── */}
      <div className="absolute left-8 bottom-12 font-mono text-[11px] z-10 max-w-[70vw]">
        {bootLog.slice(-4).map((line, i) => (
          <div key={`boot-${i}-${line}`} className="text-[#00FF41] opacity-40 leading-relaxed">
            <span className="mr-1.5">✓</span>
            {line}
          </div>
        ))}
        <div className="text-[#00FF41] leading-relaxed" style={{ textShadow: '0 0 8px rgba(0,255,65,0.5)' }}>
          <span className="mr-1.5">›</span>
          {loadingText}
          <span className="cursor-blink ml-0.5">▮</span>
        </div>
      </div>

      {/* ── Bottom-right: progress readout ── */}
      <div className="absolute right-8 bottom-12 font-mono text-right z-10">
        <div className="text-2xl font-vt323 text-[#00FF41] glow-green leading-none">
          {Math.round(loadingProgress)}<span className="text-sm">%</span>
        </div>
        <div className="text-[9px] text-muted-foreground tracking-[0.2em] mt-1">
          {loadingProgress >= 100 ? 'LINK ESTABLISHED' : 'ACQUIRING SIGNAL'}
        </div>
      </div>

      {/* ── Bottom edge: full-width progress bar ── */}
      <div className="absolute inset-x-0 bottom-0 h-[3px] bg-[rgba(0,255,65,0.12)] z-10">
        <div
          className="h-full bg-[#00FF41] transition-all duration-200"
          style={{ width: `${loadingProgress}%`, boxShadow: '0 0 12px rgba(0,255,65,0.8)' }}
        />
      </div>
    </div>
  );
}
