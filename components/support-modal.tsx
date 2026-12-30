'use client';

import { Coffee, Heart, X } from 'lucide-react';
import { usePhone } from '@/lib/phone/phone';

export function SupportModal({ onClose }: { onClose: () => void }) {
  const isPhone = usePhone();
  return (
    <div className={`${isPhone ? 'phone-ui' : ''} fixed inset-0 z-[100] flex items-center justify-center p-4`}>
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative glass-panel border border-[rgba(0,255,65,0.3)] rounded-lg p-6 max-w-md w-full animate-in phone:!rounded-[20px] phone:!bg-[#10131a]">
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute top-3 right-3 phone:top-1 phone:right-1 phone:p-3 text-muted-foreground hover:text-foreground transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-full bg-[rgba(255,180,0,0.15)] flex items-center justify-center">
            <Coffee className="w-5 h-5 text-[#FFB300]" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-foreground">
              {isPhone ? 'Support Skyport' : <><span className="text-[#00FF41]">$</span> fuel_station</>}
            </h3>
            <p className="text-xs text-muted-foreground">{isPhone ? 'Keep the mission running' : 'keep the mission running'}</p>
          </div>
        </div>

        <div className="space-y-3 mb-6">
          <p className="text-sm text-muted-foreground leading-relaxed">
            <span className="text-[#00FF41] phone:hidden">&gt; </span>Tracking satellites costs real fuel — server costs, API calls, and late-night debugging sessions add up.
          </p>
          <p className="text-sm text-muted-foreground leading-relaxed">
            <span className="text-[#00D4FF] phone:hidden">&gt; </span>If Skyport helps you explore the skies, consider fueling the mission with a coffee.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 mb-4">
          {[
            { amount: 3, label: 'Espresso' },
            { amount: 5, label: 'Latte' },
            { amount: 10, label: 'Rocket Fuel' },
          ].map(({ amount, label }) => (
            <a
              key={amount}
              href="https://buymeachai.ezee.li/divyaman"
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col items-center gap-1 p-3 rounded border border-[rgba(0,255,65,0.2)] hover:border-[#FFB300] hover:bg-[rgba(255,180,0,0.1)] transition-all group"
            >
              <span className="text-lg font-bold text-foreground group-hover:text-[#FFB300] transition-colors">${amount}</span>
              <span className="text-micro text-muted-foreground">{label}</span>
            </a>
          ))}
        </div>

        <a
          href="https://buymeachai.ezee.li/divyaman"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 w-full py-3 rounded bg-gradient-to-r from-[#FFB300] to-[#FF8C00] text-black font-bold text-sm hover:opacity-90 transition-opacity"
        >
          <Coffee className="w-4 h-4" />
          Buy Me A Chai
        </a>

        <p className="text-center text-micro text-muted-foreground mt-4 flex items-center justify-center gap-1">
          Made with <Heart className="w-3 h-3 text-red-500 fill-red-500" /> for space enthusiasts
        </p>
      </div>
    </div>
  );
}
