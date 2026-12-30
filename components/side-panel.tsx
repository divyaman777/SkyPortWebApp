import type { ReactNode } from 'react';

interface SidePanelProps {
  label: string;
  borderColor?: string;
  children: ReactNode;
}

/** The right-hand column of a computer or tablet. Phones show the same in a sheet (components/phone/sheet.tsx). */
export function SidePanel({ label, borderColor, children }: SidePanelProps) {
  return (
    <aside
      aria-label={label}
      style={{ borderColor }}
      className="fixed right-0 top-14 bottom-10 w-[380px] glass-panel z-50 scan-reveal overflow-hidden flex flex-col bg-[#0a0a0f]"
    >
      {children}
    </aside>
  );
}
