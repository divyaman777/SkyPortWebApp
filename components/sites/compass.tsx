/** Which way is north; `ref` is the part that turns. */

import type { Ref } from 'react';

export function Compass({ ref }: { ref: Ref<HTMLDivElement> }) {
  return (
    <div className="absolute right-3 top-3 max-sm:top-14 w-9 h-9 rounded-full bg-black/45 border border-white/20" role="img" aria-label="Compass; the arrow points north">
      <div ref={ref} className="absolute inset-0 flex flex-col items-center text-[9px] leading-none text-white">
        <span className="w-0 h-0 mt-1 border-x-[3px] border-x-transparent border-b-[7px] border-b-[#ff5a4d]" />
        <span className="mt-0.5">N</span>
      </div>
    </div>
  );
}
