'use client';

/** What the globe shows: kinds of satellites, places on the ground, and how it is drawn. */

import { isCatalogUsable, useCatalog } from '@/lib/catalog';
import { closeOverlay } from '@/lib/phone/phone-store';
import { categoryColors, categoryLabels, type SatelliteCategory } from '@/lib/satellite-data';
import { getSimDate } from '@/lib/sim-clock';
import { setView, useView } from '@/lib/view-store';
import { categories } from '../filter-panel';
import { CloseButton, Segments, SheetTitle, SwitchRow } from './controls';
import { Sheet } from './sheet';

export interface FilterProps {
  filters: Record<SatelliteCategory, boolean>;
  categoryCounts: Record<SatelliteCategory, number>;
  onFilterChange: (category: SatelliteCategory, enabled: boolean) => void;
}

const QUALITIES = [{ value: 'auto', label: 'Automatic' }, { value: 'high', label: 'High' }, { value: 'low', label: 'Light' }] as const;

export function ShowSheet({ filters, categoryCounts, onFilterChange }: FilterProps) {
  const catalog = useCatalog();
  const { earthStyle, trueScale, showCatalog, showSites, qualityPreference, liveCloudDate } = useView();
  return (
    <Sheet
      label="What to show" rests="full" isModal onClose={closeOverlay}
      head={<SheetTitle title="What to show" note="On the globe"><CloseButton onClick={closeOverlay} /></SheetTitle>}
    >
      <div className="phone-group">
        {categories.map(category => (
          <SwitchRow
            key={category}
            icon={<span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: categoryColors[category] }} />}
            label={categoryLabels[category]}
            note={`${(categoryCounts[category] ?? 0).toLocaleString('en-US')} in orbit`}
            isOn={filters[category]}
            onToggle={() => onFilterChange(category, !filters[category])}
          />
        ))}
      </div>
      <h3 className="phone-heading">The globe</h3>
      <div className="phone-group">
        <SwitchRow label="Every active satellite" note="Off: only the best-known ones" isOn={showCatalog} onToggle={() => setView({ showCatalog: !showCatalog })} />
        <SwitchRow label="Space sites" note="Launch pads, telescopes and antennas" isOn={showSites} onToggle={() => setView({ showSites: !showSites })} />
        <SwitchRow label="Realistic Earth" note="Off: the original neon globe" isOn={earthStyle === 'real'} onToggle={() => setView({ earthStyle: earthStyle === 'real' ? 'holo' : 'real' })} />
        <SwitchRow label="True distances" note="Off: orbits are squeezed so that everything fits in" isOn={trueScale} onToggle={() => setView({ trueScale: !trueScale })} />
      </div>
      <h3 className="phone-heading">Graphics</h3>
      <Segments label="Graphics" options={QUALITIES} value={qualityPreference} onChoose={value => setView({ qualityPreference: value })} />
      <p className="mt-5 text-[13px] leading-snug text-muted-foreground">
        {earthStyle === 'real' && <>Clouds: {liveCloudDate ? `NASA satellite photo, ${liveCloudDate}` : 'archive photo'}. </>}
        {catalog && <>Orbits: CelesTrak, {catalog.generatedAt.toISOString().slice(0, 10)}.</>}
        {catalog && !isCatalogUsable(catalog, getSimDate().getTime()) && <span className="text-[#FFC94D]"> They are too far from the clock’s time, so most satellites are hidden.</span>}
      </p>
    </Sheet>
  );
}
