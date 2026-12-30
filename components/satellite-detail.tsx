'use client';

import { useState, useEffect, useRef } from 'react';
import { X, Radio, Tv, Antenna, Wifi, ExternalLink, RefreshCw, Image as ImageIcon } from 'lucide-react';
import { SidePanel } from '@/components/side-panel';
import { ModelSource } from '@/components/model-source';
import { MoonPhase } from '@/components/moon-phase';
import { OrbitForecast } from '@/components/orbit-forecast';
import { PassAlerts } from '@/components/pass-alerts';
import { daysAgo, gibsTrueColorUrl } from '@/lib/gibs';
import { Satellite, categoryColors } from '@/lib/satellite-data';
import { REGISTRY_MAP } from '@/lib/satellite-registry';
import { cachedFetch } from '@/lib/api-cache';
import { trackAudioPlay, trackAudioStop, trackDataFeedConnect, trackVideoStream } from '@/lib/analytics';
import { computeMoonPosition, computeSatellitePosition, getTLE, lastDaylitGroundPoint, predictNextPass } from '@/lib/satellite-engine';
import { getSimDate } from '@/lib/sim-clock';
import { isSatelliteInView } from '@/lib/observer-location';
import { fetchIssPackets, timeAgo, type IssPacket } from '@/lib/aprs-feed';

interface SatelliteDetailProps {
  satellite: Satellite | null;
  onClose: () => void;
}

function AnimatedNumber({ value, decimals = 1 }: { value: number; decimals?: number }) {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    const duration = 500;
    const startTime = Date.now();
    const startValue = displayValue;
    let rafId: number;

    const animate = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);

      setDisplayValue(startValue + (value - startValue) * eased);

      if (progress < 1) {
        rafId = requestAnimationFrame(animate);
      }
    };

    rafId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafId);
  }, [value]);

  return <span className="count-up">{displayValue.toFixed(decimals)}</span>;
}

function ScrambleText({ text, className }: { text: string; className?: string }) {
  const [displayText, setDisplayText] = useState('');
  const chars = '!@#$%^&*()_+-=[]{}|;:,.<>?0123456789';

  useEffect(() => {
    let iteration = 0;
    const interval = setInterval(() => {
      setDisplayText(
        text
          .split('')
          .map((char, index) => {
            if (index < iteration) return text[index];
            return chars[Math.floor(Math.random() * chars.length)];
          })
          .join('')
      );

      if (iteration >= text.length) {
        clearInterval(interval);
      }

      iteration += 1;
    }, 30);

    return () => clearInterval(interval);
  }, [text]);

  return <span className={className}>{displayText}</span>;
}

// Shown for satellites without a public data feed of their own: what we
// really know about them, instead of invented telemetry
function OrbitDataFeed({ satellite }: { satellite: Satellite }) {
  const tle = getTLE(satellite.noradId);
  return (
    <div className="space-y-3">
      <div className="bg-[rgba(0,0,0,0.5)] border border-[rgba(0,255,65,0.3)] rounded p-3 font-mono text-xs">
        <div className="flex items-center gap-2 mb-2 text-[#00FF41]">
          <span className="status-dot active" />
          <span>ORBITAL_ELEMENTS</span>
        </div>
        {tle ? (
          <>
            <pre className="text-[#00D4FF] text-micro whitespace-pre-wrap break-all leading-relaxed">{tle.line1}{'\n'}{tle.line2}</pre>
            <p className="text-micro text-muted-foreground mt-2">
              Measured {tle.epoch.toISOString().slice(0, 16).replace('T', ' ')} UTC by the US Space Force, via CelesTrak.
              Everything shown here is computed from these two lines.
            </p>
          </>
        ) : (
          <p className="text-[#FFB300]"><span className="phone:hidden">[SIGNAL_LOST] </span>No orbit data right now</p>
        )}
      </div>
      <SatNOGSLink noradId={satellite.noradId} />
    </div>
  );
}

// Synthesized radio sound with a visualizer. It is made in the browser, not received.
function AudioStream({ satellite }: { satellite: Satellite }) {
  const [bars, setBars] = useState<number[]>(Array(20).fill(0));
  // Show this satellite's actual downlink frequency, not a random scan
  const frequency =
    satellite.signals?.find(s => s.frequency)?.frequency?.replace(/\s*MHz$/i, '') || '145.800';
  const [isPlaying, setIsPlaying] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscillatorsRef = useRef<OscillatorNode[]>([]);
  const gainRef = useRef<GainNode | null>(null);
  const noiseIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => stopAudio, []);

  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      setBars(prev => prev.map(() => Math.random() * 100));
    }, 100);
    return () => clearInterval(interval);
  }, [isPlaying]);

  const stopAudio = () => {
    oscillatorsRef.current.forEach(osc => { try { osc.stop(); } catch {} });
    oscillatorsRef.current = [];
    if (noiseIntervalRef.current) clearInterval(noiseIntervalRef.current);
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      audioCtxRef.current.close().catch(() => {});
    }
    audioCtxRef.current = null;
    gainRef.current = null;
  };

  const toggleAudio = () => {
    if (isPlaying) {
      stopAudio();
      setIsPlaying(false);
      trackAudioStop(satellite.name);
      return;
    }
    trackAudioPlay(satellite.name, frequency);

    // Create Web Audio context for radio signal synthesis
    const ctx = new AudioContext();
    audioCtxRef.current = ctx;

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.15;
    masterGain.connect(ctx.destination);
    gainRef.current = masterGain;

    // Carrier tone — base frequency from satellite data
    const baseFreq = parseFloat(frequency) || 145.8;
    const carrier = ctx.createOscillator();
    carrier.type = 'sine';
    carrier.frequency.value = 800 + (baseFreq % 10) * 50; // Map to audible range
    const carrierGain = ctx.createGain();
    carrierGain.gain.value = 0.3;
    carrier.connect(carrierGain).connect(masterGain);
    carrier.start();
    oscillatorsRef.current.push(carrier);

    // Subcarrier — slight detuning for FM texture
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.value = carrier.frequency.value + 15;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.15;
    sub.connect(subGain).connect(masterGain);
    sub.start();
    oscillatorsRef.current.push(sub);

    // Telemetry beeps — periodic short bursts
    const beepOsc = ctx.createOscillator();
    beepOsc.type = 'square';
    beepOsc.frequency.value = 1200;
    const beepGain = ctx.createGain();
    beepGain.gain.value = 0;
    beepOsc.connect(beepGain).connect(masterGain);
    beepOsc.start();
    oscillatorsRef.current.push(beepOsc);

    // Schedule telemetry beep pattern
    let beepTime = ctx.currentTime + 0.5;
    const scheduleBeeps = () => {
      const now = ctx.currentTime;
      for (let i = 0; i < 4; i++) {
        const t = now + i * 0.3;
        beepGain.gain.setValueAtTime(0.2, t);
        beepGain.gain.setValueAtTime(0, t + 0.08);
      }
    };
    scheduleBeeps();
    noiseIntervalRef.current = setInterval(scheduleBeeps, 2000);

    // Static noise — white noise via buffer
    const bufferSize = ctx.sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.5;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;
    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.08;
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = 1000;
    noiseFilter.Q.value = 0.5;
    noise.connect(noiseFilter).connect(noiseGain).connect(masterGain);
    noise.start();

    setIsPlaying(true);
  };

  return (
    <div className="bg-[rgba(0,0,0,0.5)] border border-[rgba(0,212,255,0.3)] rounded p-3">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2 text-[#00D4FF]">
          <span className="status-dot active" style={{ background: '#00D4FF', boxShadow: '0 0 6px #00D4FF' }} />
          <span className="text-xs font-mono">RADIO_SOUND</span>
        </div>
        <div className="text-micro font-mono text-[#FFB300]">SIMULATED</div>
      </div>

      {/* Audio visualizer bars */}
      <div className="flex items-end justify-center gap-1 h-16 bg-[rgba(0,0,0,0.3)] rounded p-2">
        {bars.map((height, i) => (
          <div
            key={i}
            className="w-2 rounded-sm transition-all duration-100"
            style={{
              height: `${Math.max(height, 5)}%`,
              background: isPlaying
                ? `linear-gradient(to top, #00D4FF, #00FF41)`
                : `linear-gradient(to top, #00D4FF44, #00FF4144)`,
            }}
          />
        ))}
      </div>

      {/* Play/Stop button */}
      <button
        onClick={toggleAudio}
        className={`w-full mt-3 py-2 px-3 text-xs font-mono font-bold rounded transition-all flex items-center justify-center gap-2 ${
          isPlaying
            ? 'bg-[rgba(255,68,68,0.2)] border border-[rgba(255,68,68,0.5)] text-[#FF4444] hover:bg-[rgba(255,68,68,0.3)]'
            : 'bg-[rgba(0,255,65,0.15)] border border-[rgba(0,255,65,0.5)] text-[#00FF41] hover:bg-[rgba(0,255,65,0.25)]'
        }`}
      >
        {isPlaying ? (
          <><span className="inline-block w-2.5 h-2.5 bg-[#FF4444] rounded-sm" /> STOP SOUND</>
        ) : (
          <><span className="inline-block w-0 h-0 border-l-[8px] border-l-[#00FF41] border-y-[5px] border-y-transparent" /> PLAY SIMULATED SIGNAL</>
        )}
      </button>

      <p className="mt-3 text-micro font-mono text-muted-foreground leading-relaxed">
        A sound effect of what a {frequency} MHz downlink is like. For real recordings, see SatNOGS below.
      </p>
    </div>
  );
}

// ─── Real Data Feed Components ─────────────────────────────

// Known NASA ISS live stream video IDs — NASA rotates these periodically
const ISS_STREAM_IDS = ['zPH5KtjJFaQ', 'sWasdbDVNvc', 'P9C25Un7xaM', 'xRPjKQtRXR8'];

// Goonhilly Earth Station (Cornwall, UK) — public WebSDR that receives the
// ISS on 2m. Browser playback, no install: https://vhf-goonhilly.batc.org.uk
const GOONHILLY = { lat: 50.048, lon: -5.181 };
const GOONHILLY_WEBSDR = 'https://vhf-goonhilly.batc.org.uk/';
const ISS_NORAD = 25544;

// Real APRS packets relayed through the ISS digipeater (RS0ISS), captured
// from the APRS-IS backbone by the Skyport backend. These are actual ham
// radio transmissions that bounced off the space station.
function IssPacketsFeed() {
  const [packets, setPackets] = useState<IssPacket[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = () => fetchIssPackets().then(p => {
      if (!cancelled) { setPackets(p); setLoaded(true); }
    });
    load();
    const interval = setInterval(load, 45000);
    return () => { cancelled = true; clearInterval(interval); };
  }, []);

  return (
    <div className="bg-[rgba(0,0,0,0.5)] border border-[rgba(0,255,65,0.3)] rounded p-3">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2 text-xs font-mono text-[#00FF41]">
          <span className="status-dot active" />
          <span>HEARD VIA ISS — 145.825 MHz</span>
        </div>
        <span className="text-micro font-mono text-muted-foreground">APRS-IS</span>
      </div>

      {packets.length > 0 ? (
        <div className="space-y-1.5 max-h-44 overflow-y-auto">
          {packets.slice(0, 12).map((p, i) => (
            <div key={`${p.ts}-${i}`} className="text-micro font-mono leading-snug">
              <div className="flex items-center justify-between">
                <span className="text-[#00D4FF] font-bold">{p.source}</span>
                <span className="text-muted-foreground text-micro">{timeAgo(p.ts)}</span>
              </div>
              <div className="text-foreground/80 truncate">{p.info}</div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-micro font-mono text-muted-foreground leading-relaxed">
          {loaded
            ? 'Digipeater quiet right now — packets appear when hams bounce signals off the station (it is also powered down during EVAs and dockings).'
            : 'Checking the APRS-IS backbone...'}
        </div>
      )}

      <div className="text-micro text-muted-foreground mt-2">
        Real amateur-radio packets digipeated through the ISS, heard by ground stations worldwide
      </div>
    </div>
  );
}

// Real ISS radio reception via the Goonhilly WebSDR. Uses REAL wall-clock
// time, not the simulation clock — radio visibility is a real-world event.
function IssListenLive() {
  const [inRange, setInRange] = useState(false);
  const [nextPass, setNextPass] = useState<Date | null>(null);
  const [, setTick] = useState(0);

  useEffect(() => {
    let nextPassCache: Date | null = null;

    const check = () => {
      const pos = computeSatellitePosition(ISS_NORAD, new Date());
      if (!pos) return;
      const visible = isSatelliteInView(GOONHILLY.lat, GOONHILLY.lon, pos.latitude, pos.longitude, pos.altitude);
      setInRange(visible);
      if (!visible && (!nextPassCache || nextPassCache.getTime() < Date.now())) {
        // Predict the next pass over the receiver (24h lookahead, 30s steps)
        const pass = predictNextPass(ISS_NORAD, GOONHILLY.lat, GOONHILLY.lon, new Date());
        nextPassCache = pass?.start ?? null;
        setNextPass(nextPassCache);
      }
    };

    check();
    const checkInterval = setInterval(check, 30000);
    const tickInterval = setInterval(() => setTick(t => t + 1), 1000);
    return () => { clearInterval(checkInterval); clearInterval(tickInterval); };
  }, []);

  const countdown = (() => {
    if (!nextPass) return null;
    const s = Math.max(0, Math.floor((nextPass.getTime() - Date.now()) / 1000));
    const h = Math.floor(s / 3600).toString().padStart(2, '0');
    const m = Math.floor((s % 3600) / 60).toString().padStart(2, '0');
    const sec = (s % 60).toString().padStart(2, '0');
    return `${h}:${m}:${sec}`;
  })();

  return (
    <div className={`bg-[rgba(0,0,0,0.5)] border rounded p-3 ${inRange ? 'border-[#00FF41]' : 'border-[rgba(0,212,255,0.3)]'}`}>
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2 text-xs font-mono">
          <span
            className={`w-2 h-2 rounded-full ${inRange ? 'bg-[#00FF41] animate-pulse' : 'bg-[rgba(0,212,255,0.4)]'}`}
            style={inRange ? { boxShadow: '0 0 8px #00FF41' } : undefined}
          />
          <span className={inRange ? 'text-[#00FF41]' : 'text-[#00D4FF]'}>REAL RADIO — GOONHILLY UK</span>
        </div>
        <span className="text-micro font-mono text-muted-foreground">WebSDR</span>
      </div>

      {inRange ? (
        <>
          <div className="text-xs font-mono text-[#00FF41] mb-2">
            ISS IS OVER THE RECEIVER — you can hear it RIGHT NOW
          </div>
          <div className="grid grid-cols-2 gap-2">
            <a
              href={`${GOONHILLY_WEBSDR}?tune=145800fm`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackDataFeedConnect('ISS WebSDR 145.800', 'live', 'iss')}
              className="text-center py-2 px-2 text-micro font-mono font-bold rounded bg-[rgba(0,255,65,0.15)] border border-[#00FF41] text-[#00FF41] hover:bg-[rgba(0,255,65,0.25)] transition-colors"
            >
              ▶ 145.800 VOICE/SSTV
            </a>
            <a
              href={`${GOONHILLY_WEBSDR}?tune=145825fm`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackDataFeedConnect('ISS WebSDR 145.825', 'live', 'iss')}
              className="text-center py-2 px-2 text-micro font-mono font-bold rounded bg-[rgba(0,212,255,0.12)] border border-[rgba(0,212,255,0.5)] text-[#00D4FF] hover:bg-[rgba(0,212,255,0.22)] transition-colors"
            >
              ▶ 145.825 APRS
            </a>
          </div>
        </>
      ) : (
        <>
          <div className="text-micro font-mono text-muted-foreground mb-1.5 leading-relaxed">
            Listen to the real ISS with your own ears — live radio from a public
            receiver in Cornwall, UK, when the station passes overhead.
          </div>
          {countdown && (
            <div className="flex items-center justify-between text-xs font-mono mb-2">
              <span className="text-muted-foreground">NEXT RX WINDOW:</span>
              <span className="text-[#00D4FF] font-vt323 text-base glow-cyan">{countdown}</span>
            </div>
          )}
          <a
            href={`${GOONHILLY_WEBSDR}?tune=145800fm`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-micro font-mono text-[#00D4FF] hover:text-[#4DE8FF] transition-colors"
          >
            <ExternalLink className="w-2.5 h-2.5" />
            OPEN RECEIVER ANYWAY
          </a>
        </>
      )}
      <div className="text-micro text-muted-foreground mt-2">
        SSTV image broadcasts only during scheduled ARISS events · APRS packets most days
      </div>
    </div>
  );
}

// ISS Live Stream + Crew
function ISSDataFeed({ satellite }: { satellite: Satellite }) {
  const [crew, setCrew] = useState<{ name: string; craft: string }[]>([]);
  const [crewError, setCrewError] = useState(false);
  const [streamIdx, setStreamIdx] = useState(0);
  const [showFallback, setShowFallback] = useState(false);

  useEffect(() => {
    cachedFetch<{ people: { name: string; craft: string }[] }>(
      'http://api.open-notify.org/astros.json',
      'iss-crew',
      3600000,
      true
    ).then(data => {
      // cachedFetch resolves null on failure (it never rejects)
      if (data?.people) {
        setCrew(data.people.filter(p => p.craft === 'ISS'));
      } else {
        setCrewError(true);
      }
    });
  }, []);

  const tryNextStream = () => {
    if (streamIdx < ISS_STREAM_IDS.length - 1) {
      setStreamIdx(prev => prev + 1);
      trackVideoStream(satellite.name, 'next');
    } else {
      setShowFallback(true);
      trackVideoStream(satellite.name, 'fallback');
    }
  };

  return (
    <div className="space-y-3">
      {/* Real ISS radio via public WebSDR */}
      <IssListenLive />

      {/* Real packets relayed through the ISS digipeater */}
      <IssPacketsFeed />

      {/* Live video embed */}
      <div className="bg-[rgba(0,0,0,0.5)] border border-[rgba(0,255,65,0.3)] rounded overflow-hidden">
        <div className="flex items-center gap-2 px-3 py-2 text-xs text-[#00FF41]">
          <Tv className="w-3 h-3" />
          <span>NASA HD LIVE STREAM</span>
          <span className="ml-auto inline-block w-2 h-2 bg-[#FF4444] rounded-full animate-pulse" />
          <span className="text-[#FF4444] text-micro">LIVE</span>
        </div>
        {!showFallback ? (
          <div className="aspect-video">
            <iframe
              src={`https://www.youtube.com/embed/${ISS_STREAM_IDS[streamIdx]}?autoplay=0&mute=1`}
              className="w-full h-full"
              allow="accelerometer; autoplay; encrypted-media; gyroscope"
              allowFullScreen
              title="ISS Live Stream"
            />
          </div>
        ) : (
          <div className="aspect-video flex items-center justify-center p-4 text-center text-xs font-mono text-[#FFB300]">
            <span className="phone:hidden">[SIGNAL_LOST] </span>None of NASA&apos;s streams would play here. NASA LIVE below has the current one.
          </div>
        )}
        {/* Controls below video */}
        <div className="flex items-center gap-2 px-3 py-2 border-t border-[rgba(0,255,65,0.15)]">
          {!showFallback && (
            <button
              onClick={tryNextStream}
              className="text-micro font-mono text-[#FFB300] hover:text-[#FFD54F] transition-colors"
            >
              VIDEO UNAVAILABLE? TRY NEXT →
            </button>
          )}
          <a
            href="https://www.nasa.gov/live/"
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto text-micro font-mono text-[#00D4FF] hover:text-[#4DE8FF] flex items-center gap-1 transition-colors"
          >
            <ExternalLink className="w-2.5 h-2.5" />
            NASA LIVE
          </a>
        </div>
      </div>

      {/* Crew manifest */}
      <div className="bg-[rgba(0,0,0,0.5)] border border-[rgba(0,212,255,0.3)] rounded p-3">
        <div className="text-xs text-[#00D4FF] mb-2 flex items-center gap-2">
          <span className="status-dot active" style={{ background: '#00D4FF', boxShadow: '0 0 6px #00D4FF' }} />
          CREW MANIFEST ({crew.length})
        </div>
        {crewError ? (
          <div className="text-xs text-[#FFB300]"><span className="phone:hidden">[SIGNAL_LOST] </span>Crew data unavailable</div>
        ) : crew.length > 0 ? (
          <div className="space-y-1">
            {crew.map((person, i) => (
              <div key={i} className="text-xs font-mono text-foreground">
                <span className="text-muted-foreground">&gt;</span> {person.name}
              </div>
            ))}
          </div>
        ) : (
          <div className="text-xs text-muted-foreground animate-pulse">Loading crew data...</div>
        )}
      </div>

      {/* Live telemetry */}
      <div className="bg-[rgba(0,0,0,0.5)] border border-[rgba(0,255,65,0.3)] rounded p-3 text-xs font-mono space-y-1">
        <div className="text-[#00FF41]">LIVE TELEMETRY</div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">ALTITUDE:</span>
          <span className="text-[#00FF41]">{satellite.altitude.toFixed(1)} km</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">VELOCITY:</span>
          <span className="text-[#00D4FF]">{satellite.velocity.toFixed(2)} km/s</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">POSITION:</span>
          <span className="text-foreground">
            {Math.abs(satellite.latitude).toFixed(2)}°{satellite.latitude >= 0 ? 'N' : 'S'},{' '}
            {Math.abs(satellite.longitude).toFixed(2)}°{satellite.longitude >= 0 ? 'E' : 'W'}
          </span>
        </div>
      </div>
    </div>
  );
}

// GOES Weather Imagery
function GOESDataFeed({ satellite }: { satellite: Satellite }) {
  const [band, setBand] = useState<'GEOCOLOR' | 'IR' | 'WV'>('GEOCOLOR');
  const [imageError, setImageError] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const satNum = satellite.name.includes('19') ? 'GOES19' : 'GOES18';
  const bandUrls: Record<string, string> = {
    GEOCOLOR: `https://cdn.star.nesdis.noaa.gov/${satNum}/ABI/FD/GEOCOLOR/latest.jpg`,
    IR: `https://cdn.star.nesdis.noaa.gov/${satNum}/ABI/FD/13/latest.jpg`,
    WV: `https://cdn.star.nesdis.noaa.gov/${satNum}/ABI/FD/09/latest.jpg`,
  };

  // Auto-refresh every 10 minutes
  useEffect(() => {
    const interval = setInterval(() => {
      setRefreshKey(k => k + 1);
      setImageError(false);
    }, 600000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="space-y-3">
      {/* Band selector */}
      <div className="flex gap-1">
        {(['GEOCOLOR', 'IR', 'WV'] as const).map(b => (
          <button
            key={b}
            onClick={() => { setBand(b); setImageError(false); }}
            className={`flex-1 py-1.5 px-2 text-xs font-mono rounded transition-colors ${
              band === b
                ? 'bg-[rgba(255,179,0,0.2)] border border-[#FFB300] text-[#FFB300]'
                : 'bg-[rgba(0,0,0,0.3)] border border-[rgba(255,179,0,0.2)] text-muted-foreground hover:text-foreground'
            }`}
          >
            {b === 'GEOCOLOR' ? 'GeoColor' : b === 'IR' ? 'Infrared' : 'Water Vapor'}
          </button>
        ))}
      </div>

      {/* Weather image */}
      <div className="bg-[rgba(0,0,0,0.5)] border border-[rgba(255,179,0,0.3)] rounded overflow-hidden">
        <div className="flex items-center justify-between px-3 py-2 text-xs">
          <span className="text-[#FFB300]">
            <ImageIcon className="w-3 h-3 inline mr-1" />
            FULL DISK {band}
          </span>
          <button onClick={() => { setRefreshKey(k => k + 1); setImageError(false); }} className="text-muted-foreground hover:text-[#FFB300]">
            <RefreshCw className="w-3 h-3" />
          </button>
        </div>
        {imageError ? (
          <div className="aspect-video flex items-center justify-center text-xs text-[#FFB300]">
            <span className="phone:hidden">[SIGNAL_LOST] </span>Image unavailable — Retrying...
          </div>
        ) : (
          <img
            key={`${band}-${refreshKey}`}
            src={bandUrls[band]}
            alt={`${satNum} ${band}`}
            className="w-full"
            onError={() => setImageError(true)}
            loading="lazy"
          />
        )}
        <div className="px-3 py-1 text-micro text-muted-foreground">
          Updates every 10 minutes | Source: NOAA NESDIS
        </div>
      </div>
    </div>
  );
}

// NASA Images API feed (Hubble / JWST)
function NASAImagesFeed({ query, label }: { query: string; label: string }) {
  const [images, setImages] = useState<{ title: string; url: string; description: string; date: string }[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    setLoading(true);
    cachedFetch<{ collection: { items: { data: { title: string; description: string; date_created: string }[]; links: { href: string }[] }[] } }>(
      `https://images-api.nasa.gov/search?q=${encodeURIComponent(query)}&media_type=image&page_size=5`,
      `nasa-images-${query}`,
      86400000 // 24 hour cache
    ).then(data => {
      if (data?.collection?.items) {
        const parsed = data.collection.items
          .filter(item => item.links?.[0]?.href && item.data?.[0])
          .map(item => ({
            title: item.data[0].title,
            url: item.links[0].href,
            description: (item.data[0].description || '').substring(0, 200),
            date: item.data[0].date_created?.substring(0, 10) || 'Unknown',
          }));
        setImages(parsed);
      }
      setLoading(false);
    }).catch(() => { setError(true); setLoading(false); });
  }, [query]);

  if (loading) return <div className="text-xs text-muted-foreground animate-pulse p-3">Loading {label} images...</div>;
  if (error || images.length === 0) return <div className="text-xs text-[#FFB300] p-3"><span className="phone:hidden">[SIGNAL_LOST] </span>{label} images unavailable</div>;

  const img = images[currentIndex];

  return (
    <div className="space-y-3">
      <div className="bg-[rgba(0,0,0,0.5)] border border-[rgba(0,212,255,0.3)] rounded overflow-hidden">
        <div className="flex items-center justify-between px-3 py-2 text-xs">
          <span className="text-[#00D4FF]">
            <ImageIcon className="w-3 h-3 inline mr-1" />
            {label}
          </span>
          <span className="text-muted-foreground">{currentIndex + 1}/{images.length}</span>
        </div>
        <img
          src={img.url}
          alt={img.title}
          className="w-full aspect-video object-cover"
          loading="lazy"
        />
        <div className="px-3 py-2 space-y-1">
          <div className="text-xs text-foreground font-bold">{img.title}</div>
          <div className="text-micro text-muted-foreground">{img.date}</div>
          {img.description && (
            <div className="text-micro text-muted-foreground leading-relaxed">{img.description}...</div>
          )}
        </div>
      </div>
      {images.length > 1 && (
        <button
          onClick={() => setCurrentIndex((currentIndex + 1) % images.length)}
          className="w-full py-2 text-xs font-mono text-[#00D4FF] bg-[rgba(0,212,255,0.1)] border border-[rgba(0,212,255,0.3)] rounded hover:bg-[rgba(0,212,255,0.2)]"
        >
          VIEW NEXT IMAGE →
        </button>
      )}
    </div>
  );
}

// SatNOGS / NOAA-19 / AO-91 data — shows audio visualizer + frequencies + SatNOGS link
function SatNOGSFeed({ satellite }: { satellite: Satellite }) {
  return (
    <div className="space-y-3">
      <AudioStream satellite={satellite} />

      <div className="bg-[rgba(0,0,0,0.5)] border border-[rgba(0,212,255,0.3)] rounded p-3">
        <div className="text-xs text-[#00D4FF] mb-2">RADIO FREQUENCIES</div>
        {satellite.signals?.map((sig, i) => (
          <div key={i} className="text-xs font-mono text-foreground mb-1">
            <span className="text-muted-foreground">&gt;</span> {sig.frequency || 'N/A'} — {sig.mode || sig.type}
          </div>
        ))}
      </div>

      <SatNOGSLink noradId={satellite.noradId} />
    </div>
  );
}

function SatNOGSLink({ noradId }: { noradId: number }) {
  return (
    <a
      href={`https://network.satnogs.org/observations/?satellite__norad_cat_id=${noradId}`}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-2 w-full py-2 px-3 text-xs font-mono text-[#00D4FF] bg-[rgba(0,212,255,0.1)] border border-[rgba(0,212,255,0.3)] rounded hover:bg-[rgba(0,212,255,0.2)]"
    >
      <ExternalLink className="w-3 h-3" />
      REAL RECORDINGS ON SATNOGS →
    </a>
  );
}

const GROUND_PHOTO_SPAN_DEG = 16;
const GROUND_PHOTO_PX = 640;

// Yesterday's NASA photo of the ground below the satellite. It is taken once,
// when the panel opens or on refresh, so it does not reload every second.
function GroundPhoto({ satellite }: { satellite: Satellite }) {
  const locate = () =>
    lastDaylitGroundPoint(satellite.noradId, getSimDate()) ?? { lat: satellite.latitude, lon: satellite.longitude };
  const [center, setCenter] = useState(locate);
  const [failed, setFailed] = useState(false);
  const half = GROUND_PHOTO_SPAN_DEG / 2;
  const lat = Math.max(-90 + half, Math.min(90 - half, center.lat));
  const lon = Math.max(-180 + half, Math.min(180 - half, center.lon));
  const date = daysAgo(1);
  const url = gibsTrueColorUrl(date, [lat - half, lon - half, lat + half, lon + half].map(n => n.toFixed(2)).join(','), GROUND_PHOTO_PX, GROUND_PHOTO_PX);

  return (
    <div className="bg-[rgba(0,0,0,0.5)] border border-[rgba(255,140,0,0.3)] rounded overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 text-xs text-[#FF8C00]">
        <span><ImageIcon className="w-3 h-3 inline mr-1" />LAST DAYLIT GROUND BELOW</span>
        <button
          onClick={() => { setFailed(false); setCenter(locate()); }}
          aria-label="Update to the current position"
          className="text-muted-foreground hover:text-[#FF8C00]"
        >
          <RefreshCw className="w-3 h-3" />
        </button>
      </div>
      {failed ? (
        <div className="aspect-square flex items-center justify-center text-xs text-[#FFB300]"><span className="phone:hidden">[SIGNAL_LOST] </span>Photo unavailable</div>
      ) : (
        <img src={url} alt={`Satellite photo around ${lat.toFixed(1)}, ${lon.toFixed(1)}`} className="w-full aspect-square bg-black" onError={() => setFailed(true)} />
      )}
      <p className="px-3 py-1.5 text-micro text-muted-foreground">
        {Math.abs(lat).toFixed(1)}°{lat >= 0 ? 'N' : 'S'} {Math.abs(lon).toFixed(1)}°{lon >= 0 ? 'E' : 'W'}, photographed {date} by
        NOAA-20, not Landsat. Source: NASA GIBS.
      </p>
    </div>
  );
}

// Landsat data feed — earth observation imagery + links
function LandsatFeed({ satellite }: { satellite: Satellite }) {
  return (
    <div className="space-y-3">
      <GroundPhoto satellite={satellite} />
      <div className="bg-[rgba(0,0,0,0.5)] border border-[rgba(255,140,0,0.3)] rounded p-3 text-xs">
        <div className="text-[#FF8C00] mb-2">EARTH OBSERVATION DATA</div>
        <div className="text-muted-foreground mb-2">
          Landsat 9 captures multispectral imagery of Earth&apos;s surface in 11 spectral bands.
        </div>
        <div className="grid grid-cols-2 gap-1 text-muted-foreground">
          <span>SWATH:</span><span className="text-[#FF8C00]">185 km</span>
          <span>RESOLUTION:</span><span className="text-[#FF8C00]">15-100 m</span>
          <span>REVISIT:</span><span className="text-[#FF8C00]">16 days</span>
          <span>BANDS:</span><span className="text-[#FF8C00]">11 spectral</span>
        </div>
      </div>
      <a
        href="https://landsat.gsfc.nasa.gov/"
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-2 w-full py-2 px-3 text-xs font-mono text-[#FF8C00] bg-[rgba(255,140,0,0.1)] border border-[rgba(255,140,0,0.3)] rounded hover:bg-[rgba(255,140,0,0.2)]"
      >
        <ExternalLink className="w-3 h-3" />
        NASA LANDSAT SCIENCE →
      </a>
      <a
        href="https://earthexplorer.usgs.gov/"
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-2 w-full py-2 px-3 text-xs font-mono text-[#FF8C00] bg-[rgba(255,140,0,0.1)] border border-[rgba(255,140,0,0.3)] rounded hover:bg-[rgba(255,140,0,0.2)]"
      >
        <ExternalLink className="w-3 h-3" />
        USGS EARTHEXPLORER →
      </a>
    </div>
  );
}

// Moon data feed — phase visualization + stats
function MoonDataFeed({ satellite }: { satellite: Satellite }) {
  const { phase, illumination, phaseAngle, distance } = computeMoonPosition(getSimDate());

  return (
    <div className="space-y-3">
      {/* Moon phase visual */}
      <div className="bg-[rgba(0,0,0,0.5)] border border-[rgba(200,200,200,0.3)] rounded p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2 text-[#cccccc]">
            <span className="status-dot active" style={{ background: '#ccc', boxShadow: '0 0 6px #aaa' }} />
            <span className="text-xs font-mono">LUNAR_PHASE</span>
          </div>
          <span className="text-xs font-mono text-[#FFB300]">{phase.toUpperCase()}</span>
        </div>

        {/* Moon disc */}
        <div className="flex justify-center mb-3">
          <MoonPhase phaseAngle={phaseAngle} label={`${phase}, ${illumination.toFixed(0)}% lit`} />
        </div>

        {/* Moon stats */}
        <div className="grid grid-cols-2 gap-1 text-xs font-mono">
          <span className="text-muted-foreground">ILLUMINATION:</span>
          <span className="text-[#FFB300]">{illumination.toFixed(1)}%</span>
          <span className="text-muted-foreground">DISTANCE:</span>
          <span className="text-[#cccccc]">{Math.round(distance).toLocaleString('en-US')} km</span>
          <span className="text-muted-foreground">PHASE ANGLE:</span>
          <span className="text-[#cccccc]">{phaseAngle.toFixed(1)}°</span>
          <span className="text-muted-foreground">OVERHEAD AT:</span>
          <span className="text-[#cccccc]">{formatPosition(satellite)}</span>
        </div>
      </div>

      <div className="bg-[rgba(0,0,0,0.5)] border border-[rgba(200,200,200,0.3)] rounded p-3 text-xs">
        <div className="text-[#cccccc] mb-2">LUNAR DATA</div>
        <div className="text-muted-foreground">
          Earth&apos;s natural satellite. Orbital period: 27.3 days. Synodic period: 29.53 days.
        </div>
      </div>
      <a
        href="https://svs.gsfc.nasa.gov/4955"
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-2 w-full py-2 px-3 text-xs font-mono text-[#cccccc] bg-[rgba(200,200,200,0.1)] border border-[rgba(200,200,200,0.3)] rounded hover:bg-[rgba(200,200,200,0.2)]"
      >
        <ExternalLink className="w-3 h-3" />
        NASA MOON PHASE VISUALIZATION →
      </a>
    </div>
  );
}

// Connect button with real data display
export function ConnectButton({ satellite }: { satellite: Satellite }) {
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);

  const registryEntry = satellite.registryId ? REGISTRY_MAP.get(satellite.registryId) : undefined;

  const handleConnect = () => {
    setConnecting(true);
    const feedType = 'live';
    trackDataFeedConnect(satellite.name, feedType, satellite.registryId || satellite.category);
    setTimeout(() => {
      setConnecting(false);
      setConnected(true);
    }, 1500);
  };

  const handleDisconnect = () => {
    setConnected(false);
  };

  // Determine which data feed to show
  const renderDataFeed = () => {
    const id = satellite.registryId || satellite.id;

    switch (id) {
      case 'iss':
        return <ISSDataFeed satellite={satellite} />;
      case 'goes-19':
      case 'goes-18':
        return <GOESDataFeed satellite={satellite} />;
      case 'hubble':
        return <NASAImagesFeed query="hubble" label="HUBBLE IMAGES" />;
      case 'jwst':
        return <NASAImagesFeed query="james webb space telescope" label="JWST IMAGES" />;
      case 'noaa-19':
      case 'ao-91':
        return <SatNOGSFeed satellite={satellite} />;
      case 'landsat-9':
        return <LandsatFeed satellite={satellite} />;
      case 'moon':
        return <MoonDataFeed satellite={satellite} />;
      default:
        return <OrbitDataFeed satellite={satellite} />;
    }
  };

  return (
    <div className="space-y-3">
      {!connected && !connecting && (
        <button
          onClick={handleConnect}
          className="w-full flex items-center justify-center gap-3 py-3 px-4 rounded text-sm font-bold transition-all bg-[rgba(0,212,255,0.15)] border border-[#00D4FF] text-[#00D4FF] hover:bg-[rgba(0,212,255,0.25)]"
        >
          <Wifi className="w-5 h-5" />
          <span className="caps">Connect to satellite</span>
        </button>
      )}

      {connecting && (
        <button
          disabled
          className="w-full flex items-center justify-center gap-3 py-3 px-4 rounded text-sm font-bold bg-[rgba(255,179,0,0.2)] border border-[#FFB300] text-[#FFB300] cursor-wait"
        >
          <Wifi className="w-5 h-5 animate-pulse" />
          <span className="caps">Establishing link...</span>
        </button>
      )}

      {connected && (
        <>
          {/* Status bar */}
          <div className="flex items-center justify-between px-3 py-2 bg-[rgba(0,255,65,0.1)] border border-[#00FF41] rounded">
            <div className="flex items-center gap-2">
              <span className="status-dot active" />
              <span className="text-[#00FF41] text-sm font-mono caps">Connected</span>
            </div>
            <span className="text-xs text-muted-foreground font-mono caps">
              {registryEntry ? 'Live data' : 'Orbit data'}
            </span>
          </div>

          {/* Real data feed */}
          <div key={satellite.id}>{renderDataFeed()}</div>

          {/* Disconnect button */}
          <button
            onClick={handleDisconnect}
            className="w-full flex items-center justify-center gap-3 py-2 px-4 rounded text-sm font-bold transition-all bg-[rgba(255,68,68,0.15)] border border-[#FF4444] text-[#FF4444] hover:bg-[rgba(255,68,68,0.25)]"
          >
            <X className="w-4 h-4" />
            <span className="caps">Disconnect</span>
          </button>
        </>
      )}
    </div>
  );
}

export const formatPosition = ({ latitude, longitude }: Satellite) =>
  `${Math.abs(latitude).toFixed(1)}°${latitude >= 0 ? 'N' : 'S'} ${Math.abs(longitude).toFixed(1)}°${longitude >= 0 ? 'E' : 'W'}`;

const LONG_PERIOD_MINUTES = 2 * 1440;

/** Where a position comes from, when it is not a TLE. */
const ORBIT_SOURCE: Record<string, string> = { MOON: 'EPHEMERIS', L2_POINT: 'JPL_EPHEMERIS' };

export function SatelliteDetail({ satellite, onClose }: SatelliteDetailProps) {
  if (!satellite) return null;

  const color = categoryColors[satellite.category];

  return (
    <SidePanel label="Satellite details">
      {/* Title bar */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-[rgba(0,255,65,0.2)] bg-[rgba(0,0,0,0.3)]">
        <div className="flex items-center gap-2">
          <span className="text-[#00FF41]">┌─</span>
          <span className="text-[#00D4FF] text-sm">SATELLITE_DETAIL</span>
          <span className="text-[#00FF41]">─</span>
        </div>
        <button
          onClick={onClose}
          aria-label="Close"
          className="text-muted-foreground hover:text-[#00FF41] transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Name and basic info */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-[#00FF41]">&gt;</span>
            <ScrambleText text={satellite.name} className="text-foreground font-bold" />
          </div>
          <div className="pl-4 space-y-1 text-sm">
            {satellite.noradId > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground">NORAD_ID:</span>
                <span className="text-[#00D4FF] font-vt323">{satellite.noradId}</span>
              </div>
            )}
            {satellite.type && (
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground">TYPE:</span>
                <span className="text-foreground">{satellite.type}</span>
              </div>
            )}
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">CATEGORY:</span>
              <span style={{ color }}>{satellite.category}</span>
            </div>
            {satellite.launchDate && (
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground">LAUNCH:</span>
                <span className="text-foreground">{satellite.launchDate}</span>
              </div>
            )}
            {satellite.country && (
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground">ORIGIN:</span>
                <span className="text-foreground">{satellite.country}</span>
              </div>
            )}
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">STATUS:</span>
              <span className={`px-2 py-0.5 rounded text-xs ${satellite.status === 'ACTIVE' ? 'bg-[rgba(0,255,65,0.2)] text-[#00FF41]' : 'bg-[rgba(102,102,102,0.2)] text-muted-foreground'}`}>
                [{satellite.status}]
              </span>
              {satellite.isReal && (
                <span className="flex items-center gap-1 text-[#00D4FF] text-xs">
                  <span className="status-dot active" style={{ background: '#00D4FF', boxShadow: '0 0 6px #00D4FF' }} />
                  {ORBIT_SOURCE[satellite.special ?? 'TLE'] ?? 'LIVE_TLE'}
                </span>
              )}
            </div>
            {satellite.special !== 'MOON' && <ModelSource satellite={satellite} />}
            {satellite.statusNote && <p className="text-xs text-[#FFB300]">{satellite.statusNote}</p>}
          </div>
        </div>

        {/* Orbital Parameters */}
        <div className="border-t border-[rgba(0,255,65,0.2)] pt-4">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-[#00FF41]">├─</span>
            <span className="text-muted-foreground text-sm">ORBITAL_PARAMETERS</span>
            <span className="text-[#00FF41] flex-1">─</span>
          </div>
          
          <div className="space-y-2 text-sm pl-4">
            <div className="flex justify-between">
              <span className="text-muted-foreground">ALTITUDE:</span>
              <span className="text-[#00FF41] font-vt323 text-base glow-green">
                <AnimatedNumber value={satellite.altitude} decimals={1} /> km
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">VELOCITY:</span>
              <span className="text-[#00D4FF] font-vt323 text-base glow-cyan">
                <AnimatedNumber value={satellite.velocity} decimals={2} /> km/s
              </span>
            </div>
            {satellite.inclination > 0 && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">INCLINATION:</span>
                <span className="text-foreground font-vt323 text-base">
                  <AnimatedNumber value={satellite.inclination} decimals={1} /> deg
                </span>
              </div>
            )}
            {satellite.period > 0 && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">PERIOD:</span>
                <span className="text-foreground font-vt323 text-base">
                  {satellite.period < LONG_PERIOD_MINUTES
                    ? <><AnimatedNumber value={satellite.period} decimals={1} /> min</>
                    : `${(satellite.period / 1440).toFixed(1)} days`}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-muted-foreground">POSITION:</span>
              <span className="text-foreground font-vt323 text-base">
                {formatPosition(satellite)}
              </span>
            </div>
            <OrbitForecast satellite={satellite} />
            {satellite.registryId === 'iss' && <div className="pt-2"><PassAlerts /></div>}
          </div>
        </div>

        {/* Broadcast Signals */}
        {satellite.signals && satellite.signals.length > 0 && (
          <div className="border-t border-[rgba(0,255,65,0.2)] pt-4">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-[#00FF41]">├─</span>
              <span className="text-muted-foreground text-sm">BROADCAST_SIGNALS</span>
              <span className="text-[#00FF41] flex-1">─</span>
            </div>
            
            <div className="space-y-3 pl-4">
              {satellite.signals.map((signal, index) => (
                <div key={index} className="space-y-1">
                  <div className="flex items-center gap-2">
                    {signal.type === 'AMATEUR_RADIO' && <Radio className="w-4 h-4 text-[#00D4FF]" />}
                    {signal.type === 'SSTV_IMAGES' && <Tv className="w-4 h-4 text-[#00D4FF]" />}
                    {signal.type === 'TELEMETRY' && <Antenna className="w-4 h-4 text-[#00D4FF]" />}
                    {signal.type === 'BROADCAST' && <Radio className="w-4 h-4 text-[#FFB300]" />}
                    <span className="text-[#00D4FF] text-sm">{signal.type}</span>
                  </div>
                  <div className="pl-6 text-xs space-y-0.5">
                    {signal.frequency && (
                      <div className="flex gap-2">
                        <span className="text-muted-foreground">FREQ:</span>
                        <span className="text-foreground">{signal.frequency}</span>
                      </div>
                    )}
                    {signal.mode && (
                      <div className="flex gap-2">
                        <span className="text-muted-foreground">MODE:</span>
                        <span className="text-foreground">{signal.mode}</span>
                      </div>
                    )}
                    {signal.status && (
                      <div className="flex gap-2">
                        <span className="text-muted-foreground">STATUS:</span>
                        <span className="text-foreground">{signal.status}</span>
                      </div>
                    )}
                    {signal.description && (
                      <div className="text-muted-foreground">{signal.description}</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Connect button */}
      <div className="border-t border-[rgba(0,255,65,0.2)] p-4 max-h-[60%] overflow-y-auto flex-shrink-0">
        <div className="flex items-center gap-2 mb-3">
          <span className="text-[#00FF41]">└─</span>
          <span className="text-[#00FF41] flex-1">─</span>
        </div>
        <ConnectButton satellite={satellite} />
      </div>
    </SidePanel>
  );
}
