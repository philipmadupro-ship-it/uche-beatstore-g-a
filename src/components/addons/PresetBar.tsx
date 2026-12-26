'use client';

/**
 * Presets for one add-on: pick one to fill the form, save the form as your
 * own, delete your own. The chip that matches the current settings is shown
 * as selected, so the producer always sees which preset they are on.
 */
import { useState } from 'react';
import { Check, Plus, X } from '@/lib/ui/silverline';
import { toast } from '@/hooks/useToast';
import { useAddonPresets } from '@/hooks/useAddonPresets';
import { PRESET_NAME_MAX, sameSettings, type PresetKind, type PresetSettings } from '@/lib/addons/presets';
import type { AddonPresetBody } from '@/lib/addons/presets';
import { cn } from '@/lib/utils';

export function PresetBar<K extends PresetKind>({ kind, settings, onApply }: {
  kind: K;
  settings: PresetSettings<K>;
  onApply: (s: PresetSettings<K>) => void;
}) {
  const { presets, accountReady, save, remove } = useAddonPresets(kind);
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');

  const submit = async () => {
    const trimmed = name.trim();
    if (!trimmed) { setNaming(false); return; }
    const r = await save({ kind, name: trimmed, settings } as AddonPresetBody);
    if ('error' in r) { toast.error(r.error); return; }
    toast.success(r.where === 'account' ? `Saved “${trimmed}”` : `Saved “${trimmed}” in this browser`);
    setNaming(false);
    setName('');
  };

  return (
    <div>
      <p className="mb-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-white/40">Presets</p>
      <div className="flex flex-wrap items-center gap-1.5">
        {presets.map((p) => {
          const on = sameSettings(p.settings, settings);
          return (
            <span key={p.id} className={cn(
              'group inline-flex items-center rounded-lg border text-xs transition-colors',
              on ? 'border-white/30 bg-white/[0.14] text-white' : 'border-white/10 bg-white/[0.06] text-white/60 hover:border-white/20 hover:bg-white/[0.10]',
            )}>
              <button type="button" aria-pressed={on} onClick={() => onApply(p.settings as PresetSettings<K>)} className="px-3 py-1.5">
                {p.name}
                {p.source === 'device' && <span className="ml-1.5 text-[10px] text-white/30">this browser</span>}
              </button>
              {p.source !== 'builtin' && (
                <button
                  type="button" aria-label={`Delete preset ${p.name}`}
                  onClick={async () => { if (await remove(p)) toast.success(`Deleted “${p.name}”`); else toast.error('Could not delete the preset'); }}
                  className="pr-2 text-white/30 hover:text-white/80"
                >
                  <X size={12} aria-hidden />
                </button>
              )}
            </span>
          );
        })}
        {naming ? (
          <form onSubmit={(e) => { e.preventDefault(); void submit(); }} className="inline-flex items-center gap-1">
            <input
              autoFocus value={name} maxLength={PRESET_NAME_MAX} onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Escape') { setNaming(false); setName(''); } }}
              placeholder="Preset name" aria-label="Preset name"
              className="h-8 w-40 rounded-lg border border-white/20 bg-white/[0.06] px-2 text-xs text-white/80 placeholder:text-white/30 focus:border-white/30 focus:outline-none"
            />
            <button type="submit" aria-label="Save preset" className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.06] text-white/70 hover:bg-white/[0.10]">
              <Check size={13} aria-hidden />
            </button>
          </form>
        ) : (
          <button type="button" onClick={() => setNaming(true)} className="inline-flex items-center gap-1 rounded-lg border border-dashed border-white/20 px-3 py-1.5 text-xs text-white/60 hover:border-white/30 hover:text-white/80">
            <Plus size={12} aria-hidden /> Save as preset
          </button>
        )}
      </div>
      {!accountReady && (
        <p className="mt-1.5 text-[11px] text-white/30">Your presets are kept in this browser until account presets are switched on.</p>
      )}
    </div>
  );
}
