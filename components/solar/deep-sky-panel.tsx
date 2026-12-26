'use client';

/** What the telescope is turned to, and whose photo it is. */

import { ExternalLink, X } from 'lucide-react';
import { FactTable } from '@/components/fact-table';
import { ShareButton } from '@/components/share-button';
import { SidePanel } from '@/components/side-panel';
import { getPlaceLink } from '@/hooks/use-open-place';
import { DEPTH_BASIS, shapeOf } from '@/lib/solar/clouds';
import { DEEP_SKY, DEEP_SKY_KINDS, type DeepSkyObject } from '@/lib/solar/deep-sky';
import { formatLightYears, formatSkyWidth } from '@/lib/solar/format';
import { setSolarView, useSolarView, viewDeepSky, type DeepSkyFrom } from '@/lib/solar/solar-store';

const LINK = 'text-[#00D4FF] hover:underline inline-flex items-center gap-1';

function SourceLink({ href, children }: { href: string; children: string }) {
  return <a href={href} target="_blank" rel="noopener noreferrer" className={LINK}>{children} <ExternalLink className="w-3 h-3" /></a>;
}

const VIEWPOINTS: { from: DeepSkyFrom; label: string }[] = [
  { from: 'nearby', label: 'Up close, in 3D' },
  { from: 'earth', label: 'Seen from Earth' },
];

function Viewpoints({ color }: { color: string }) {
  const { deepSkyFrom } = useSolarView();
  return (
    <div role="group" aria-label="Where to look from" className="grid grid-cols-2 rounded border border-white/15 overflow-hidden text-xs">
      {VIEWPOINTS.map(({ from, label }) => {
        const isOn = from === deepSkyFrom;
        return (
          <button
            key={from}
            aria-pressed={isOn}
            onClick={() => setSolarView({ deepSkyFrom: from })}
            className={`px-2 py-2.5 transition-colors ${isOn ? 'bg-white/10' : 'text-muted-foreground hover:text-foreground'}`}
            style={isOn ? { color } : undefined}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

export function DeepSkyPanel({ object }: { object: DeepSkyObject }) {
  const { name: kind, color } = DEEP_SKY_KINDS[object.kind];
  const shape = shapeOf(object.id);
  const others = DEEP_SKY.filter(({ kind: other, id }) => other === object.kind && id !== object.id);
  return (
    <SidePanel label={object.name} borderColor={color}>
      <header className="flex items-start justify-between gap-3 p-4 border-b border-white/10">
        <div>
          <div className="text-[10px] font-mono" style={{ color }}>{kind.toUpperCase()}</div>
          <h2 className="font-vt323 text-3xl leading-none mt-1 text-foreground">{object.name}</h2>
          <div className="text-[11px] font-mono text-muted-foreground mt-1">{object.catalogue}</div>
        </div>
        <div className="flex items-center gap-2 font-mono text-[11px]">
          <ShareButton title={object.name} getLink={getPlaceLink} className="p-1.5" />
          <button onClick={() => setSolarView({ deepSkyId: null })} aria-label="Close" className="p-2 -m-1 text-muted-foreground hover:text-foreground">
            <X className="w-5 h-5" />
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 font-mono">
        {shape && <Viewpoints color={color} />}
        <p className="text-[13px] leading-relaxed text-foreground/90 font-sans">{object.about}</p>
        <FactTable
          rows={[
            ['Distance', `about ${formatLightYears(object.distance)}`],
            ['Constellation', object.constellation],
            ['Photo width', formatSkyWidth(object.width)],
          ]}
        />
        <p className="text-xs leading-relaxed text-muted-foreground font-sans">{object.note}</p>
        {shape && (
          <section className="rounded border border-white/10 p-3 space-y-1.5">
            <h3 className="text-[11px]" style={{ color }}>{DEPTH_BASIS[shape.basis].toUpperCase()}</h3>
            <p className="text-xs leading-relaxed text-muted-foreground font-sans">
              Seen from Earth it matches the photo. {shape.why} <SourceLink href={shape.source}>Source</SourceLink>
            </p>
          </section>
        )}

        <section>
          <h3 className="text-[11px] text-[#00D4FF] mb-2">MORE LIKE THIS</h3>
          <div className="flex flex-wrap gap-1.5">
            {others.map(other => (
              <button
                key={other.id}
                onClick={() => viewDeepSky(other.id)}
                className="text-xs px-2.5 py-1.5 rounded border border-white/15 hover:border-white/50 transition-colors"
                style={{ color }}
              >
                {other.name}
              </button>
            ))}
          </div>
        </section>

        <footer className="text-[10px] text-muted-foreground leading-relaxed space-y-1 pt-1">
          <p>Photo: {object.credit}. CC BY 4.0, cropped, background darkened. <SourceLink href={object.page}>Original</SourceLink></p>
          <p>Its place in the sky is measured from the stars in the photo, against ESA’s Gaia catalogue. <SourceLink href={object.facts}>Distance</SourceLink></p>
        </footer>
      </div>
    </SidePanel>
  );
}
