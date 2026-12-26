'use client';

/** Shares a link to exactly what is on screen: the device's share sheet on touch screens, a copied link elsewhere. */

import { useEffect, useRef, useState } from 'react';
import { Check, Share2, X } from 'lucide-react';
import { trackShare } from '@/lib/analytics';

const FEEDBACK_MS = 2500;

/** For browsers without the clipboard API, and pages opened over plain http. */
function copyBySelecting(text: string): boolean {
  const field = document.createElement('textarea');
  field.value = text;
  field.readOnly = true;
  field.style.cssText = 'position:fixed;top:0;opacity:0;font-size:16px';
  document.body.appendChild(field);
  field.select();
  field.setSelectionRange(0, text.length); // iOS ignores select()
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    field.remove();
  }
}

async function copyText(text: string): Promise<boolean> {
  if (!navigator.clipboard) return copyBySelecting(text);
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return copyBySelecting(text);
  }
}

type SheetOutcome = 'done' | 'unavailable';

async function openShareSheet(title: string, url: string): Promise<SheetOutcome> {
  if (!navigator.share || !window.matchMedia('(pointer: coarse)').matches) return 'unavailable';
  try {
    await navigator.share({ title, url });
    return 'done';
  } catch (err) {
    // Closing the sheet is an answer, not a failure
    return err instanceof DOMException && err.name === 'AbortError' ? 'done' : 'unavailable';
  }
}

interface ShareButtonProps {
  /** What is being shared: "ISS (ZARYA)", "My sky". */
  title: string;
  getLink: () => string;
  className?: string;
}

export function ShareButton({ title, getLink, className = '' }: ShareButtonProps) {
  const [isCopied, setIsCopied] = useState(false);
  const [linkToCopy, setLinkToCopy] = useState<string | null>(null); // shown when it cannot be copied for the user
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isCopied) return;
    const timer = setTimeout(() => setIsCopied(false), FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [isCopied]);
  useEffect(() => { field.current?.select(); }, [linkToCopy]);

  const share = async () => {
    const link = getLink();
    trackShare(title);
    setLinkToCopy(null);
    if (await openShareSheet(`${title} on Skyport`, link) === 'done') return;
    if (await copyText(link)) setIsCopied(true);
    else setLinkToCopy(link);
  };

  return (
    <div className="relative flex-shrink-0">
      <button
        onClick={share}
        aria-label={`Share a link to ${title}`}
        title="Share a link to exactly this view"
        className={`flex items-center gap-1.5 whitespace-nowrap transition-colors ${isCopied ? 'text-[#00FF41]' : 'text-muted-foreground hover:text-foreground'} ${className}`}
      >
        {isCopied ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5 text-[#00D4FF]" />}
        <span role="status">{isCopied ? 'LINK COPIED' : 'SHARE'}</span>
      </button>
      {linkToCopy && (
        <div className="absolute right-0 top-full mt-2 z-40 w-64 glass-panel !bg-[rgba(10,10,15,0.96)] rounded p-2 font-mono text-[11px]">
          <div className="flex justify-between mb-1.5">
            <label htmlFor="share-link" className="text-muted-foreground">Copy this link:</label>
            <button onClick={() => setLinkToCopy(null)} aria-label="Close" className="text-muted-foreground hover:text-foreground">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <input
            id="share-link"
            ref={field}
            readOnly
            value={linkToCopy}
            onFocus={e => e.target.select()}
            className="w-full bg-[rgba(0,0,0,0.4)] border border-[rgba(0,255,65,0.2)] rounded px-2 py-1 text-[#00D4FF]"
          />
        </div>
      )}
    </div>
  );
}
