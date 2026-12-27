'use client';

import { useState, type ReactNode } from 'react';
import { ChevronDown } from '@/lib/ui/silverline';

/** Native disclosure keeps drafts and upload state mounted when closed. */
export function TrackPanel({ id, title, children, lazy = false }: { lazy?: boolean; id?: string; title: string; children: ReactNode }) {
  const [mounted, setMounted] = useState(!lazy);
  return (
    <details onToggle={e => { if (e.currentTarget.open) setMounted(true); }} id={id} tabIndex={id ? -1 : undefined} aria-label={title}
      className="group/panel mb-2 min-w-0 scroll-mt-24 rounded-lg border border-white/10 bg-black open:border-white/20 focus-visible:outline-white">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-lg bg-gradient-to-b from-white/[0.065] to-white/[0.015] px-4 py-3 font-mono text-xs uppercase tracking-wider text-white/85 transition-colors hover:bg-white/10 hover:text-white [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown size={15} className="transition-transform group-open/panel:rotate-180 motion-reduce:transition-none" />
      </summary>
      <div className="min-w-0 border-t border-white/10 p-2 sm:p-4 [&>*:last-child]:mb-0">{mounted && children}</div>
    </details>
  );
}
