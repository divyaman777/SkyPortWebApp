'use client';

/** The small parts that the phone's sheets are made of. */

import type { ReactNode } from 'react';
import { ChevronRight, X } from 'lucide-react';

export function CloseButton({ onClick, label = 'Close' }: { onClick: () => void; label?: string }) {
  return <button onClick={onClick} aria-label={label} className="phone-round"><X /></button>;
}

interface SheetTitleProps {
  title: ReactNode;
  /** A line below the title. */
  note?: ReactNode;
  color?: string;
  children?: ReactNode;
}

/** What a sheet is about, with room for a few round buttons at its right. */
export function SheetTitle({ title, note, color, children }: SheetTitleProps) {
  return (
    <div className="flex items-center gap-3 px-[18px] pb-3">
      <div className="flex-1 min-w-0">
        <h2 className="text-[20px] font-bold leading-tight tracking-[-0.01em] line-clamp-2">{title}</h2>
        {note && (
          <p className="flex items-baseline gap-1.5 mt-0.5 text-[14px] leading-snug text-muted-foreground">
            {color && <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: color }} />}
            <span className="line-clamp-2">{note}</span>
          </p>
        )}
      </div>
      {children && <div className="flex items-center gap-3">{children}</div>}
    </div>
  );
}

export type Stat = [label: string, value: string];

/** "1.25 million km" → ["1.25", "million km"]; "8 min 20 s" stays whole. */
function splitUnit(value: string): [amount: string, unit: string] {
  const parts = value.match(/^([\d.,]+) ([^\d]+)$/);
  return parts ? [parts[1], parts[2]] : [value, ''];
}

/** The two or three numbers that matter most. */
export function Stats({ stats }: { stats: Stat[] }) {
  return (
    <dl className="flex flex-wrap gap-x-3 gap-y-2 px-[18px] pb-4">
      {stats.map(([label, value]) => {
        const [amount, unit] = splitUnit(value);
        return (
          <div key={label} className="flex-auto">
            <dt className="text-[12px] text-muted-foreground truncate">{label}</dt>
            <dd className="mt-0.5 leading-tight whitespace-nowrap">
              <span className="phone-digits text-[17px] font-semibold">{amount}</span>
              {unit && <span className="ml-1 text-[12px] text-muted-foreground">{unit}</span>}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

export function SwitchRow({ label, note, icon, isOn, onToggle }: { label: ReactNode; note?: ReactNode; icon?: ReactNode; isOn: boolean; onToggle: () => void }) {
  return (
    <button role="switch" aria-checked={isOn} onClick={onToggle} className="phone-row">
      {icon}
      <span className="flex-1 min-w-0">
        <span className="block">{label}</span>
        {note && <span className="block text-[13px] leading-snug text-muted-foreground">{note}</span>}
      </span>
      <span className="phone-switch" />
    </button>
  );
}

interface LinkRowProps {
  label: ReactNode;
  note?: ReactNode;
  icon?: ReactNode;
  /** At the right: a number, a countdown. */
  value?: ReactNode;
  onClick: () => void;
}

/** A row that leads somewhere. */
export function LinkRow({ label, note, icon, value, onClick }: LinkRowProps) {
  return (
    <button onClick={onClick} className="phone-row">
      {icon}
      <span className="flex-1 min-w-0">
        <span className="block truncate">{label}</span>
        {note && <span className="block text-[13px] leading-snug text-muted-foreground">{note}</span>}
      </span>
      {value && <span className="phone-digits text-[14px] text-muted-foreground">{value}</span>}
      <ChevronRight className="w-[18px] h-[18px] flex-shrink-0 text-white/35" />
    </button>
  );
}

export function Segments<Value extends string | number>({ label, options, value, onChoose }: {
  label: string;
  options: readonly { value: Value; label: string }[];
  value: Value | null;
  onChoose: (value: Value) => void;
}) {
  return (
    <div role="group" aria-label={label} className="phone-segments">
      {options.map(option => (
        <button key={option.value} aria-pressed={option.value === value} onClick={() => onChoose(option.value)}>{option.label}</button>
      ))}
    </div>
  );
}
