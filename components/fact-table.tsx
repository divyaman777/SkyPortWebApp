export type FactRow = [label: string, value: string];

export function FactTable({ rows }: { rows: FactRow[] }) {
  return (
    <dl className="text-xs">
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-4 py-1.5 border-b border-white/5">
          <dt className="text-muted-foreground flex-shrink-0 max-w-[45%]">{label}</dt>
          <dd className="text-right text-foreground tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
