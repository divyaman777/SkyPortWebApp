'use client';

/** What the telescope is turned to, and whose photo it is. */

import { ExternalLink } from 'lucide-react';
import { FactTable } from '@/components/fact-table';
import { PlacePanel, type PhoneExtras } from '@/components/place-panel';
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

function ViewpointChips() {
  const { deepSkyFrom } = useSolarView();
  return VIEWPOINTS.map(({ from, label }) => (
    <button key={from} aria-pressed={from === deepSkyFrom} onClick={() => setSolarView({ deepSkyFrom: from })} className="phone-chip">{label}</button>
  ));
}

export function DeepSkyPanel({ object, phone }: { object: DeepSkyObject; phone: PhoneExtras }) {
  const { name: kind, color } = DEEP_SKY_KINDS[object.kind];
  const shape = shapeOf(object.id);
  const others = DEEP_SKY.filter(({ kind: other, id }) => other === object.kind && id !== object.id);
  return (
    <PlacePanel name={object.name} kind={kind} note={object.catalogue} color={color} onClose={() => setSolarView({ deepSkyId: null })} {...phone} chips={shape && <ViewpointChips />}>
        {shape && <div className="phone:hidden"><Viewpoints color={color} /></div>}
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
            <h3 className="text-tiny caps" style={{ color }}>{DEPTH_BASIS[shape.basis]}</h3>
            <p className="text-xs leading-relaxed text-muted-foreground font-sans">
              Seen from Earth it matches the photo. {shape.why} <SourceLink href={shape.source}>Source</SourceLink>
            </p>
          </section>
        )}

        <section>
          <h3 className="text-tiny text-[#00D4FF] mb-2 caps">More like this</h3>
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

        <footer className="text-micro text-muted-foreground leading-relaxed space-y-1 pt-1">
          <p>Photo: {object.credit}. CC BY 4.0, cropped, background darkened. <SourceLink href={object.page}>Original</SourceLink></p>
          <p>Its place in the sky is measured from the stars in the photo, against ESA’s Gaia catalogue. <SourceLink href={object.facts}>Distance</SourceLink></p>
        </footer>
    </PlacePanel>
  );
}
