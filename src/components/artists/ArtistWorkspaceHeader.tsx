'use client';

/**
 * The artist workspace's portal controls, in the contact's identity card:
 * relationship stage, "Portal live · opened 2d ago", Notify · N new, Copy
 * portal link, and a ⋯ menu for revoke / reissue and the link's optional
 * password. The link never changes unless the producer reissues it.
 */

import { useState, type FormEvent } from 'react';
import { BellRing, Copy, DoorOpen } from '@/lib/ui/silverline';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { copyToClipboard } from '@/lib/clipboard';
import { toast, confirmToast } from '@/hooks/useToast';
import { RELATIONSHIP_META } from '@/lib/contacts/relationship';
import { relativeDays } from '@/components/crm/contacts-shared';
import { jsonOrThrow, type ReadyWorkspace } from './types';

export function ArtistWorkspaceHeader({
  contactId,
  contactName,
  workspace,
  onChanged,
}: {
  contactId: string;
  contactName: string;
  workspace: ReadyWorkspace;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [passwordDraft, setPasswordDraft] = useState('');
  const { portal, relationship, notify, totals } = workspace;

  /** Set (a string) or clear (null) the link's password; the token stays the same. */
  const setPassword = async (password: string | null) => {
    setBusy(true);
    try {
      await jsonOrThrow(await fetch(`/api/contacts/${contactId}/portal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'settings', password }),
      }));
      toast.success(
        password ? 'Password set' : 'Password removed',
        password ? `Send ${contactName} the password separately from the link.` : 'The link opens without a password again.',
      );
      setPasswordOpen(false);
      setPasswordDraft('');
      onChanged();
    } catch (err) {
      toast.error('Could not change the password', err instanceof Error ? err.message : 'Try again');
    } finally {
      setBusy(false);
    }
  };

  const submitPassword = (e: FormEvent) => {
    e.preventDefault();
    if (passwordDraft.trim().length < 4) {
      toast.error('Password too short', 'Use at least 4 characters.');
      return;
    }
    void setPassword(passwordDraft);
  };

  const setAutoDigest = async (on: boolean) => {
    setBusy(true);
    try {
      await jsonOrThrow(await fetch(`/api/contacts/${contactId}/portal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'settings', auto_digest: on }),
      }));
      toast.success(on ? 'Daily digest on' : 'Daily digest off', on ? `${contactName} gets one email a day when something is new.` : 'Nothing emails unless you press Notify.');
      onChanged();
    } catch (err) {
      toast.error('Could not change the digest', err instanceof Error ? err.message : 'Try again');
    } finally {
      setBusy(false);
    }
  };

  const setRequireSignIn = async (on: boolean) => {
    setBusy(true);
    try {
      await jsonOrThrow(await fetch(`/api/contacts/${contactId}/portal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'settings', require_sign_in: on }),
      }));
      toast.success(
        on ? 'Email sign-in on' : 'Email sign-in off',
        on ? `The link now asks ${contactName} to confirm their email first. A forwarded link opens nothing.` : 'The link opens the portal on its own again.',
      );
      onChanged();
    } catch (err) {
      toast.error('Could not change sign-in', err instanceof Error ? err.message : 'Try again');
    } finally {
      setBusy(false);
    }
  };

  const portalAction = async (action: 'create' | 'revoke' | 'reissue') => {
    setBusy(true);
    try {
      const data = await jsonOrThrow<{ portal: { url: string } }>(await fetch(`/api/contacts/${contactId}/portal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      }));
      if (action === 'revoke') toast.success('Portal revoked', 'The link no longer opens.');
      else {
        const copied = await copyToClipboard(data.portal.url);
        toast.success(action === 'reissue' ? 'New portal link' : 'Portal created', copied ? 'Link copied.' : data.portal.url);
      }
      onChanged();
    } catch (err) {
      toast.error('Portal', err instanceof Error ? err.message : 'Try again');
    } finally {
      setBusy(false);
    }
  };

  const notifyArtist = async () => {
    setBusy(true);
    try {
      const data = await jsonOrThrow<{ itemCount: number; recipient: string }>(await fetch(`/api/contacts/${contactId}/notify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      }));
      toast.success(`Notified ${contactName}`, `${data.itemCount} new · sent to ${data.recipient}`);
      onChanged();
    } catch (err) {
      toast.error('Notify failed', err instanceof Error ? err.message : 'Try again');
    } finally {
      setBusy(false);
    }
  };

  const copyLink = async () => {
    if (!portal) return;
    const ok = await copyToClipboard(portal.url);
    if (ok) toast.success('Portal link copied');
    else toast.error('Copy failed', portal.url);
  };

  const live = portal && !portal.revoked_at;

  return (
    <div className="mt-4 space-y-3" data-testid="artist-workspace-header">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-lg border border-white/20 px-2 py-1 text-[11px] text-white/80" data-testid="relationship-stage">
          {RELATIONSHIP_META[relationship.stage].label}
        </span>
        {relationship.parked && (
          <span className="rounded-lg border border-white/10 px-2 py-1 text-[11px] text-white/40">Parked · {relationship.parked}</span>
        )}
      </div>

      <p className="flex items-center gap-1.5 text-[11px] text-white/60">
        <DoorOpen size={12} aria-hidden="true" className={live ? 'text-[#6DC6A4]' : 'text-white/30'} />
        {!portal && 'No portal yet'}
        {portal?.revoked_at && 'Portal revoked'}
        {live && (portal.last_viewed_at ? `Portal live · opened ${relativeDays(portal.last_viewed_at)}` : 'Portal live · not opened yet')}
        {live && portal.auto_digest && <span className="text-white/40"> · daily digest</span>}
        {live && portal.require_sign_in && <span className="text-white/40"> · email sign-in</span>}
        {live && portal.hasPassword && <span className="text-white/40" data-testid="portal-has-password"> · password</span>}
      </p>

      {passwordOpen && live && (
        <form onSubmit={submitPassword} className="flex flex-wrap items-center gap-2" data-testid="portal-password-form">
          <label className="min-w-0 flex-1">
            <span className="sr-only">Portal password</span>
            <input
              autoFocus
              type="password"
              autoComplete="new-password"
              value={passwordDraft}
              minLength={4}
              maxLength={200}
              onChange={(e) => setPasswordDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Escape') { setPasswordOpen(false); setPasswordDraft(''); } }}
              placeholder={`Password for ${contactName}’s link`}
              className="w-full rounded-lg border border-white/10 bg-white/[0.06] px-3 py-1.5 text-[11px] text-white/80 placeholder:text-white/30 focus:border-white/30 focus:outline-none"
            />
          </label>
          <button type="submit" disabled={busy} className="rounded-lg border border-white/10 bg-white/[0.06] px-3 py-1.5 text-[11px] text-white/80 hover:border-white/20 hover:bg-white/[0.10] disabled:opacity-40">
            Save password
          </button>
          <button type="button" onClick={() => { setPasswordOpen(false); setPasswordDraft(''); }} className="px-2 text-[11px] text-white/50 hover:text-white">Cancel</button>
        </form>
      )}

      {(totals.plays > 0 || totals.downloads > 0) && (
        <p className="text-[11px] text-white/40" data-testid="artist-totals">
          {[totals.plays > 0 ? `Played ${totals.plays}×` : null, totals.downloads > 0 ? `${totals.downloads} download${totals.downloads === 1 ? '' : 's'}` : null].filter(Boolean).join(' · ')}
          <span className="text-white/30"> · 90 days</span>
        </p>
      )}

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={notifyArtist}
          disabled={busy || !live || notify.total === 0}
          title={notify.total === 0 ? 'Nothing new since the last notify' : `Email ${contactName} about ${notify.total} new`}
          className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2 text-[11px] text-white/80 transition-colors hover:border-white/20 hover:bg-white/[0.10] disabled:opacity-40"
        >
          <BellRing size={12} aria-hidden="true" />
          Notify{notify.total > 0 ? ` · ${notify.total} new` : ''}
        </button>
        {live ? (
          <button
            type="button"
            onClick={copyLink}
            className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2 text-[11px] text-white/80 transition-colors hover:border-white/20 hover:bg-white/[0.10]"
          >
            <Copy size={12} aria-hidden="true" />
            Copy link
          </button>
        ) : (
          <button
            type="button"
            onClick={() => portalAction(portal ? 'reissue' : 'create')}
            disabled={busy}
            className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2 text-[11px] text-white/80 transition-colors hover:border-white/20 hover:bg-white/[0.10] disabled:opacity-40"
          >
            <DoorOpen size={12} aria-hidden="true" />
            {portal ? 'Reissue portal' : 'Create portal'}
          </button>
        )}
        <ActionMenu
          label="Portal actions"
          busy={busy}
          sections={[
            {
              id: 'portal',
              items: [
                { id: 'open', label: 'Open portal', hidden: !live, onSelect: () => { window.open(portal!.url, '_blank', 'noopener'); } },
                {
                  id: 'reissue',
                  label: 'Reissue link',
                  hint: 'Old link stops working',
                  hidden: !portal,
                  onSelect: async () => {
                    const ok = await confirmToast('Reissue the portal link?', `The current link stops working. ${contactName} needs the new one.`, { confirmLabel: 'Reissue', cancelLabel: 'Keep' });
                    if (ok) await portalAction('reissue');
                  },
                },
              ],
            },
            {
              id: 'digest',
              items: [
                {
                  id: 'auto-digest',
                  label: 'Daily digest',
                  hint: 'Emails once a day when something is new',
                  checked: !!portal?.auto_digest,
                  hidden: !live,
                  onSelect: () => setAutoDigest(!portal?.auto_digest),
                },
                {
                  id: 'set-password',
                  label: portal?.hasPassword ? 'Change password…' : 'Set a password…',
                  hint: 'Asked before the portal opens',
                  hidden: !live,
                  onSelect: () => { setPasswordOpen(true); },
                },
                {
                  id: 'remove-password',
                  label: 'Remove password',
                  hidden: !live || !portal?.hasPassword,
                  onSelect: () => setPassword(null),
                },
                {
                  id: 'require-sign-in',
                  label: 'Require email sign-in',
                  hint: 'A forwarded link opens nothing',
                  checked: !!portal?.require_sign_in,
                  hidden: !live,
                  onSelect: () => setRequireSignIn(!portal?.require_sign_in),
                },
              ],
            },
            {
              id: 'danger',
              danger: true,
              items: [
                {
                  id: 'revoke',
                  label: 'Revoke portal',
                  danger: true,
                  hidden: !live,
                  onSelect: async () => {
                    const ok = await confirmToast('Revoke the portal?', 'The link stops working until you reissue it.', { confirmLabel: 'Revoke', cancelLabel: 'Keep', danger: true });
                    if (ok) await portalAction('revoke');
                  },
                },
              ],
            },
          ]}
        />
      </div>
    </div>
  );
}
