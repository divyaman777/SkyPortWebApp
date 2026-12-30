'use client';

/** The start page comes with the document; the app, which is far larger, loads behind it. */

import { useEffect } from 'react';
import dynamic from 'next/dynamic';
import { LoadGuard } from '@/components/start/load-guard';
import { StartPage } from '@/components/start/start-page';

const SkyportApp = dynamic(() => import('@/components/skyport-app').then(app => app.SkyportApp), { ssr: false });

export default function Page() {
  useEffect(() => {
    // At the same time as the app, not after it. If this fails, the globe asks again and says so
    import('@/components/worlds').catch(() => {});
  }, []);

  return (
    <LoadGuard>
      <SkyportApp />
      <StartPage />
    </LoadGuard>
  );
}
