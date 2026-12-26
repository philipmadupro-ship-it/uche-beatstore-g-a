'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Link2, Plus, Sparkles, Users, X } from '@/lib/ui/silverline';
import { Dropdown } from '@/components/ui/Dropdown';
import { Popover } from '@/components/ui/Popover';
import { confirmToast, toast } from '@/hooks/useToast';
import { errorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';
import {
  KNOWN_COLLABORATOR_ROLES,
  groupCredits,
  roleLabel,
  sortCollaborators,
  suggestContactForCredit,
  visibleCredits,
  type CreditGroup,
  type TrackCollaborator,
} from '@/lib/tracks/collaborators';

interface Props {
  trackId: string;
  className?: string;
}

interface ApiErrorResponse {
  error?: string;
}

/**
 * Who's credited on this track — producer, features, collaborators.
 *
 * Same interaction shape as `ui/InlineTagStrip`: applied credits are pills
 * that remove in one click, adding opens a small popover. Not built on top
 * of InlineTagStrip itself, because a credit is a (name, role) pair rather
 * than a single string, but it deliberately does not hand-roll a menu for
 * anything beyond that — there is nothing here CLAUDE.md would call a menu.
 *
 * A credit pulled from the upload filename (source: 'filename') is
 * visually distinct from one the producer typed (source: 'manual') — a
 * small marker plus its own title text — because migration 115's whole
 * point is that a re-parse of the filename only ever replaces the former.
 * Deleting either kind is allowed here; only the automatic REPLACE-on-reparse
 * is scoped to 'filename' rows, and that logic lives in
 * lib/upload/collaborators.ts, not here.
 *
 * One pill per PERSON (`groupCredits`): an artist credited in two roles reads
 * "Nova · Feature, Collaborator", not two pills. Past three people the rest
 * fold behind "+N more" (`visibleCredits`), so a heavily credited track
 * doesn't bury the row it sits in.
 */
export function TrackCollaboratorStrip({ trackId, className }: Props) {
  const [collaborators, setCollaborators] = useState<TrackCollaborator[] | null>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [role, setRole] = useState<(typeof KNOWN_COLLABORATOR_ROLES)[number]>('collaborator');
  const [saving, setSaving] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const fetchCollaborators = useCallback(async () => {
    try {
      const res = await fetch(`/api/tracks/${trackId}/collaborators`);
      if (!res.ok) {
        setCollaborators([]);
        return;
      }
      const data = await res.json();
      setCollaborators(Array.isArray(data) ? data : []);
    } catch {
      setCollaborators([]);
    }
  }, [trackId]);

  useEffect(() => {
    setCollaborators(null);
    fetchCollaborators();
  }, [fetchCollaborators]);

  const ordered = sortCollaborators(collaborators ?? []);
  const groups = groupCredits(collaborators ?? []);
  const [expanded, setExpanded] = useState(false);
  const { shown, hidden } = visibleCredits(groups, expanded);

  // Contacts are fetched the first time a credit's link popover opens.
  const [contacts, setContacts] = useState<Array<{ id: string; name: string }> | null>(null);
  const loadContacts = useCallback(() => {
    if (contacts !== null) return;
    setContacts([]);
    fetch('/api/contacts').then((r) => (r.ok ? r.json() : [])).then((d) => {
      const rows = (Array.isArray(d) ? d : d.contacts ?? []) as Array<{ id: string; name: string }>;
      setContacts(rows.map((c) => ({ id: c.id, name: c.name })));
    }).catch(() => {});
  }, [contacts]);

  const linkContact = async (credit: TrackCollaborator, contactId: string | null) => {
    const prev = collaborators;
    setCollaborators((c) => (c ?? []).map((row) => (row.id === credit.id ? { ...row, contact_id: contactId } : row)));
    try {
      const res = await fetch(`/api/tracks/${trackId}/collaborators`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: credit.id, contact_id: contactId }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({})) as ApiErrorResponse;
        setCollaborators(prev);
        toast.error('Could not link the credit', json.error || `HTTP ${res.status}`);
      }
    } catch (err) {
      setCollaborators(prev);
      toast.error('Could not link the credit', errorMessage(err));
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;

    setSaving(true);
    try {
      const res = await fetch(`/api/tracks/${trackId}/collaborators`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmed, role }),
      });
      const json = await res.json().catch(() => ({})) as ApiErrorResponse & TrackCollaborator;
      if (!res.ok) {
        toast.error('Could not add credit', json.error || `HTTP ${res.status}`);
        return;
      }
      setCollaborators((c) => [...(c ?? []), json as TrackCollaborator]);
      setName('');
    } catch (err) {
      toast.error('Could not add credit', errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  /** A person with several credits goes in one action, after a confirmation. */
  const removeGroup = async (g: CreditGroup) => {
    if (g.credits.length > 1) {
      const ok = await confirmToast(
        `Remove ${g.name}’s ${g.credits.length} credits?`,
        g.roles.map(roleLabel).join(', '),
        { confirmLabel: 'Remove', cancelLabel: 'Keep', danger: true },
      );
      if (!ok) return;
    }
    for (const credit of g.credits) await handleRemove(credit.id);
  };

  const handleRemove = async (id: string) => {
    setRemovingId(id);
    const prev = collaborators;
    setCollaborators((c) => (c ?? []).filter((row) => row.id !== id));
    try {
      const res = await fetch(`/api/tracks/${trackId}/collaborators`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({})) as ApiErrorResponse;
        setCollaborators(prev);
        toast.error('Could not remove credit', json.error || `HTTP ${res.status}`);
      }
    } catch (err) {
      setCollaborators(prev);
      toast.error('Could not remove credit', errorMessage(err));
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <div className={cn('flex flex-wrap items-center gap-1.5', className)}>
      <Users size={11} className="shrink-0 text-white/30" />

      {shown.map((g) => {
        const auto = g.auto;
        const c = { ...g.credits[0], name: g.name, contact_id: g.contactId };
        return (
          <span
            key={g.key}
            data-testid="credit-person"
            title={auto ? 'Read from the uploaded filename' : 'Added by hand'}
            className="group/credit inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.06] py-1 pl-2.5 pr-1 text-[10px] font-medium text-white/70 transition-colors hover:border-white/20 hover:text-white"
          >
            {auto && <Sparkles size={9} className="shrink-0 text-white/40" aria-hidden="true" />}
            {c.contact_id
              ? <Link href={`/contacts/${c.contact_id}`} className="underline decoration-white/20 underline-offset-2 hover:text-white">{c.name}</Link>
              : <span>{c.name}</span>}
            <span className="text-white/30">· {g.roles.map(roleLabel).join(', ')}</span>
            {auto && <span className="sr-only">(from filename)</span>}
            <CreditContactLink
              credit={c}
              contacts={contacts}
              onOpen={loadContacts}
              onChange={(contactId) => { for (const credit of g.credits) void linkContact(credit, contactId); }}
            />
            <button
              type="button"
              onClick={() => void removeGroup(g)}
              disabled={g.credits.some((x) => x.id === removingId)}
              aria-label={g.credits.length > 1 ? `Remove all ${g.credits.length} credits for ${g.name}` : `Remove credit for ${g.name}`}
              className="grid size-4 place-items-center rounded-full text-white/30 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-40"
            >
              <X size={9} />
            </button>
          </span>
        );
      })}

      {hidden > 0 && (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="rounded-full border border-white/10 px-2.5 py-1 text-[10px] font-medium text-white/50 transition-colors hover:border-white/20 hover:text-white"
          aria-label={`Show ${hidden} more credited ${hidden === 1 ? 'person' : 'people'}`}
        >
          +{hidden} more
        </button>
      )}
      {expanded && groups.length > 4 && (
        <button type="button" onClick={() => setExpanded(false)} className="px-1 text-[10px] text-white/40 hover:text-white">
          Show less
        </button>
      )}

      <Popover
        width={280}
        open={open}
        onOpenChange={setOpen}
        initialFocus
        label="Add a credit"
        trigger={({ open: isOpen, toggle: toggleOpen, ref }) => (
          <button
            type="button"
            ref={ref as (el: HTMLButtonElement | null) => void}
            onClick={toggleOpen}
            aria-label="Add a track credit"
            aria-expanded={isOpen}
            className={cn(
              'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-medium transition-colors',
              isOpen
                ? 'border-white/40 bg-white/10 text-white'
                : 'border-dashed border-white/15 text-white/40 hover:border-white/30 hover:text-white',
            )}
          >
            <Plus size={10} />
            {ordered.length === 0 ? 'Add credit' : 'Credit'}
          </button>
        )}
      >
        <form onSubmit={handleAdd} className="space-y-3 p-3">
          <div>
            <label htmlFor="collaborator-name" className="mb-1 block text-[9px] font-mono uppercase tracking-[0.2em] text-white/40">
              Name
            </label>
            <input
              id="collaborator-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Metro Boomin"
              maxLength={120}
              autoFocus
              className="w-full rounded-lg border border-white/10 bg-[#090907] px-3 py-2 text-[11px] text-white placeholder:text-white/30 focus:border-white/30 focus:outline-none"
            />
          </div>
          <div>
            <p className="mb-1 block text-[9px] font-mono uppercase tracking-[0.2em] text-white/40">Role</p>
            <div className="flex flex-wrap gap-1.5">
              {KNOWN_COLLABORATOR_ROLES.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRole(r)}
                  aria-pressed={role === r}
                  className={cn(
                    'rounded-lg border px-2.5 py-1 text-[10px] font-medium transition-colors',
                    role === r
                      ? 'border-white/40 bg-white/10 text-white'
                      : 'border-white/10 text-white/40 hover:border-white/20 hover:text-white/80',
                  )}
                >
                  {roleLabel(r)}
                </button>
              ))}
            </div>
          </div>
          <button
            type="submit"
            disabled={saving || !name.trim()}
            className="w-full rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2 text-[10px] font-black uppercase tracking-[0.2em] text-white/80 transition-colors hover:border-white/20 hover:bg-white/[0.10] disabled:opacity-40"
          >
            {saving ? 'Adding…' : 'Add credit'}
          </button>
        </form>
      </Popover>
    </div>
  );
}

/**
 * Link a credit to a CRM contact, so the song shows up in that artist's
 * workspace. Offers the one contact whose name matches the credit first.
 */
function CreditContactLink({ credit, contacts, onOpen, onChange }: {
  credit: TrackCollaborator;
  contacts: Array<{ id: string; name: string }> | null;
  onOpen: () => void;
  onChange: (contactId: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const suggestion = contacts && !credit.contact_id ? suggestContactForCredit(credit.name, contacts) : null;
  const options = [
    { value: 'none', label: 'Not linked' },
    ...(suggestion ? [{ value: suggestion.id, label: suggestion.name, hint: 'Same name' }] : []),
    ...(contacts ?? []).filter((c) => c.id !== suggestion?.id).map((c) => ({ value: c.id, label: c.name })),
  ];
  return (
    <Popover
      width={260}
      open={open}
      onOpenChange={(v) => { setOpen(v); if (v) onOpen(); }}
      initialFocus
      label={`Link ${credit.name} to a contact`}
      trigger={({ toggle, ref }) => (
        <button
          type="button"
          ref={ref as (el: HTMLButtonElement | null) => void}
          onClick={toggle}
          aria-label={credit.contact_id ? `Change the contact for ${credit.name}` : `Link ${credit.name} to a contact`}
          className={cn(
            'grid size-4 place-items-center rounded-full transition-colors hover:bg-white/10 hover:text-white',
            credit.contact_id ? 'text-[#6DC6A4]' : 'text-white/30',
          )}
        >
          <Link2 size={9} />
        </button>
      )}
    >
      <div className="space-y-2 p-3">
        <p className="text-[9px] font-mono uppercase tracking-[0.2em] text-white/40">Contact</p>
        {contacts === null || (contacts.length === 0 && !credit.contact_id) ? (
          <p className="text-[11px] text-white/40">{contacts === null ? 'Loading…' : 'No contacts yet.'}</p>
        ) : (
          <Dropdown
            value={credit.contact_id ?? 'none'}
            onChange={(v) => { onChange(v === 'none' ? null : v); setOpen(false); }}
            options={options}
            aria-label={`Contact for ${credit.name}`}
            menuWidth={236}
          />
        )}
        <p className="text-[10px] text-white/30">A linked credit puts this track in the contact’s workspace.</p>
      </div>
    </Popover>
  );
}
