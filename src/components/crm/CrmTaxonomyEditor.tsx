'use client';

import { useState } from 'react';
import { ChevronDown, ChevronUp, Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Dropdown } from '@/components/ui/Dropdown';
import { InlineText } from '@/components/ui/InlineText';
import { toast } from '@/hooks/useToast';
import {
  removeTaxonomyValue, saveTaxonomyOrder, saveTaxonomyValue, useCrmTaxonomy, type TaxonomyChange,
} from '@/hooks/useCrmTaxonomy';
import { PALETTE, PALETTE_IDS, TAXONOMY_LABEL_MAX, moveKey, paletteCss, type TaxonomyEntry, type TaxonomyKind } from '@/lib/crm/taxonomy';
import { ROLE_GROUP_LABEL, ROLE_GROUPS } from '@/lib/contacts/roles';

const GROUP_OPTIONS = ROLE_GROUPS.map((g) => ({ value: g, label: ROLE_GROUP_LABEL[g] }));

/**
 * Edit the producer's stages and roles in place: rename, recolour (stages),
 * reorder, hide, add, delete (custom only). Built-in values can be renamed,
 * recoloured, regrouped, reordered and hidden, never removed, because derived
 * logic switches on their keys.
 */
export function CrmTaxonomyEditor({ onClose, initialKind = 'stage' }: { onClose: () => void; initialKind?: TaxonomyKind }) {
  const { stages, roles, schemaReady } = useCrmTaxonomy();
  const [kind, setKind] = useState<TaxonomyKind>(initialKind);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const entries = kind === 'stage' ? stages : roles;
  const noun = kind === 'stage' ? 'stage' : 'role';
  const disabled = !schemaReady || busy;

  const run = async (p: Promise<{ ok: true } | { ok: false; error: string }>, failed: string) => {
    setBusy(true);
    const r = await p;
    setBusy(false);
    if (!r.ok) toast.error(failed, r.error);
    return r.ok;
  };

  const change = (c: Omit<TaxonomyChange, 'kind'>) => run(saveTaxonomyValue({ kind, ...c }), `Couldn't update the ${noun}`);

  const add = async () => {
    const label = draft.trim();
    if (!label) return;
    if (await change({ label, ...(kind === 'role' ? { role_group: 'other' } : { color: 'muted' }) })) setDraft('');
  };

  const move = async (key: string, step: -1 | 1) => {
    const order = moveKey(entries, key, step);
    if (order) await run(saveTaxonomyOrder(kind, order), "Couldn't save the order");
  };

  const remove = async (e: TaxonomyEntry) => {
    if (await run(removeTaxonomyValue(kind, e.key), `Couldn't remove ${e.label}`)) toast.success(`Removed ${e.label}`);
  };

  return (
    <Modal
      onClose={onClose}
      title="Stages and roles"
      description="Rename, recolour, reorder or hide the values the CRM offers, and add your own."
      size="lg"
    >
      <div className="space-y-4">
        {!schemaReady && (
          <p role="status" className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-[11px] text-white/60">
            Customising needs the crm_taxonomy migration (212), which has not been applied yet. The built-in lists are in use.
          </p>
        )}

        <div role="tablist" aria-label="What to edit" className="inline-flex rounded-lg border border-white/10 p-0.5">
          {(['stage', 'role'] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={kind === k}
              onClick={() => { setKind(k); setDraft(''); }}
              className={`rounded-md px-3 py-1 text-[11px] transition-colors ${kind === k ? 'bg-white/[0.12] text-white' : 'text-white/60 hover:text-white'}`}
            >
              {k === 'stage' ? 'Stages' : 'Roles'}
            </button>
          ))}
        </div>

        <ul aria-label={kind === 'stage' ? 'Stages' : 'Roles'} className="divide-y divide-white/[0.06] rounded-xl border border-white/10 bg-[#0D0D0A]">
          {entries.map((e, i) => (
            <li key={e.key} data-testid={`taxonomy-row-${e.key}`} className="flex flex-wrap items-center gap-2 px-3 py-2">
              {kind === 'stage' && (
                <span className="order-last flex w-full items-center gap-1.5 sm:order-first sm:w-auto sm:gap-1" role="group" aria-label={`Colour for ${e.label}`}>
                  {PALETTE_IDS.map((id) => (
                    <button
                      key={id}
                      type="button"
                      disabled={disabled}
                      aria-label={`${PALETTE[id].label} for ${e.label}`}
                      aria-pressed={e.color === id}
                      onClick={() => void change({ key: e.key, color: id })}
                      className={`h-3.5 w-3.5 rounded-full border transition-opacity disabled:opacity-40 ${e.color === id ? 'border-white' : 'border-transparent opacity-50 hover:opacity-100'}`}
                      style={{ background: paletteCss(id) }}
                    />
                  ))}
                </span>
              )}
              <span className={`min-w-[6rem] flex-1 text-[13px] ${e.hidden ? 'text-white/40 line-through' : 'text-white/80'}`}>
                <InlineText
                  value={e.label}
                  label={`${noun} name for ${e.label}`}
                  maxLength={TAXONOMY_LABEL_MAX}
                  onSave={async (next) => (disabled ? false : change({ key: e.key, label: next }))}
                />
              </span>
              {kind === 'role' && (
                <Dropdown
                  value={e.group ?? 'other'}
                  options={GROUP_OPTIONS}
                  onChange={(v) => void change({ key: e.key, role_group: v })}
                  aria-label={`Tab for ${e.label}`}
                  menuWidth={170}
                  className="!h-7 !px-2 !text-[11px]"
                />
              )}
              <span className="ml-auto flex items-center gap-0.5">
                <IconBtn label={`Move ${e.label} up`} disabled={disabled || i === 0} onClick={() => void move(e.key, -1)}><ChevronUp size={14} /></IconBtn>
                <IconBtn label={`Move ${e.label} down`} disabled={disabled || i === entries.length - 1} onClick={() => void move(e.key, 1)}><ChevronDown size={14} /></IconBtn>
                <IconBtn
                  label={e.hidden ? `Show ${e.label}` : `Hide ${e.label}`}
                  pressed={e.hidden}
                  disabled={disabled}
                  onClick={() => void change({ key: e.key, hidden: !e.hidden })}
                >
                  {e.hidden ? <EyeOff size={14} /> : <Eye size={14} />}
                </IconBtn>
                {!e.builtin && (
                  <IconBtn label={`Delete ${e.label}`} disabled={disabled} onClick={() => void remove(e)}><Trash2 size={14} /></IconBtn>
                )}
              </span>
            </li>
          ))}
        </ul>

        <form
          onSubmit={(ev) => { ev.preventDefault(); void add(); }}
          className="flex items-center gap-2"
        >
          <input
            value={draft}
            onChange={(ev) => setDraft(ev.target.value)}
            maxLength={TAXONOMY_LABEL_MAX}
            disabled={disabled}
            aria-label={`New ${noun} name`}
            placeholder={kind === 'stage' ? 'New stage, e.g. Hot lead' : 'New role, e.g. Vocalist'}
            className="h-9 min-w-0 flex-1 rounded-lg border border-white/10 bg-white/[0.06] px-3 text-[13px] text-white/80 placeholder:text-white/30 focus:border-white/30 focus:outline-none disabled:opacity-40"
          />
          <button
            type="submit"
            disabled={disabled || !draft.trim()}
            aria-label={`Add ${noun}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.06] px-3 text-[11px] text-white/80 transition-colors hover:border-white/20 hover:bg-white/[0.10] disabled:opacity-40"
          >
            <Plus size={14} /> Add {noun}
          </button>
        </form>
      </div>
    </Modal>
  );
}

function IconBtn({ label, onClick, disabled, pressed, children }: {
  label: string; onClick: () => void; disabled?: boolean; pressed?: boolean; children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-white/40 transition-colors hover:bg-white/[0.08] hover:text-white disabled:opacity-30"
    >
      {children}
    </button>
  );
}
