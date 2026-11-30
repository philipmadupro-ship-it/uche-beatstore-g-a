'use client';

import { cn } from '@/lib/utils';

/** A row of toggle chips for one setting. Same control language as the render panel. */
export function Segmented<T extends string | number>({ label, value, options, onChange, show }: {
  label: string; value: T; options: readonly T[]; onChange: (v: T) => void; show?: (v: T) => string;
}) {
  return (
    <div>
      <p className="mb-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-white/40">{label}</p>
      <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button
            key={String(o)} type="button" aria-pressed={o === value} onClick={() => onChange(o)}
            className={cn(
              'rounded-lg border px-3 py-1.5 text-xs transition-colors',
              o === value ? 'border-white/30 bg-white/[0.14] text-white' : 'border-white/10 bg-white/[0.06] text-white/60 hover:border-white/20 hover:bg-white/[0.10]',
            )}
          >
            {show ? show(o) : String(o)}
          </button>
        ))}
      </div>
    </div>
  );
}

/** One on/off setting as a chip. */
export function ToggleChip({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button" aria-pressed={checked} onClick={() => onChange(!checked)}
      className={cn(
        'rounded-lg border px-3 py-1.5 text-xs transition-colors',
        checked ? 'border-white/30 bg-white/[0.14] text-white' : 'border-white/10 bg-white/[0.06] text-white/60 hover:border-white/20 hover:bg-white/[0.10]',
      )}
    >
      {label}
    </button>
  );
}
