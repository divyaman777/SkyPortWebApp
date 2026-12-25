'use client';

/** How many people have the app open right now, top right. */

import { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import { countOnline, subscribePresence, type ActiveUser } from '@/lib/presence';

export function OnlineCount() {
  const [users, setUsers] = useState<ActiveUser[] | null>(null);
  useEffect(() => subscribePresence(setUsers), []);

  // Offline or blocked: unknown is not the same as nobody
  if (!users) return null;

  return (
    <div
      title="People using SkyPort right now. Pale dots on the globe show roughly where they are."
      className="absolute top-3 right-3 z-10 flex items-center gap-1.5 glass-panel rounded px-2.5 py-2 font-mono text-[11px] whitespace-nowrap"
    >
      <span className="w-1.5 h-1.5 rounded-full bg-[#00FF41] motion-safe:animate-pulse" />
      <Users className="w-3.5 h-3.5 text-[#00D4FF]" />
      <span className="text-[#00FF41]">{countOnline(users).toLocaleString('en-US')}</span>
      <span className="text-muted-foreground">ONLINE</span>
    </div>
  );
}
