'use client';

import {
  X, Lock, Link2, Download, Calendar, Check, Copy, Loader2,
  Eye, MessageSquare, Pencil, Mail, Trash2, Send, ShoppingBag, Headphones,
} from '@/lib/ui/silverline';
import { PlaybackChoice } from '@/components/share/PlaybackChoice';
import { Dropdown } from '@/components/ui/Dropdown';
import { useCallback, useEffect, useState } from 'react';
import { copyToClipboard } from '@/lib/clipboard';
import { shareOpensLabel } from '@/lib/links/share-link';
import { toast, confirmToast } from '@/hooks/useToast';
import { useDialogBehavior } from '@/hooks/useDialogBehavior';
import { ArtworkFallback } from '@/components/ui/ArtworkFallback';

interface ContentShare {
  id: string;
  token: string;
  role: 'viewer' | 'commenter' | 'editor';
  allow_downloads: boolean;
  /** Full track (default) or the 75 s preview only. Mig 121. */
  full_playback?: boolean;
  expires_at: string | null;
  invited_email: string | null;
  label: string | null;
  plays: number;
  created_at: string;
  revoked_at?: string | null;
}

interface Props {
  contentType: 'project' | 'playlist' | 'track';
  contentId: string;
  contentTitle: string;
  coverUrl?: string | null;
  onClose: () => void;
}

const ROLE_INFO: Record<ContentShare['role'], { label: string; help: string; icon: React.ComponentType<{ size?: number }> }> = {
  viewer:    { label: 'Viewer',    help: 'Can stream tracks',               icon: Eye },
  commenter: { label: 'Commenter', help: 'Can stream + leave comments',     icon: MessageSquare },
  editor:    { label: 'Editor',    help: 'Reserved — same as commenter',    icon: Pencil },
};

function apiBase(contentType: 'project' | 'playlist' | 'track', contentId: string) {
  if (contentType === 'project') return `/api/projects/${contentId}/shares`;
  if (contentType === 'playlist') return `/api/playlists/${contentId}/shares`;
  return `/api/tracks/${contentId}/shares`;
}

const CONTENT_LABELS: Record<Props['contentType'], string> = {
  project: 'Share project',
  playlist: 'Share playlist',
  track: 'Share track',
};

function errorDetail(error: unknown) {
  return error instanceof Error ? error.message : undefined;
}

async function responseError(res: Response) {
  const body = await res.json().catch(() => ({})) as { error?: string };
  return body.error || `HTTP ${res.status}`;
}

export function ContentShareModal({ contentType, contentId, contentTitle, coverUrl, onClose }: Props) {
  const panelRef = useDialogBehavior({ open: true, onClose });
  const [role, setRole] = useState<ContentShare['role']>('viewer');
  const [recipientKind, setRecipientKind] = useState<'client' | 'producer' | 'rapper' | 'friend'>('client');
  const [salesEnabled, setSalesEnabled] = useState(false);
  const [allowDownloads, setAllowDownloads] = useState(true);
  const [fullPlayback, setFullPlayback] = useState(true);
  const [passwordProtect, setPasswordProtect] = useState(false);
  const [password, setPassword] = useState('');
  const [expiryEnabled, setExpiryEnabled] = useState(false);
  const [expiryDays, setExpiryDays] = useState(7);
  const [invitedEmail, setInvitedEmail] = useState('');
  const [label, setLabel] = useState('');
  const [generating, setGenerating] = useState(false);
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [shares, setShares] = useState<ContentShare[]>([]);
  const [loadingShares, setLoadingShares] = useState(true);

  const fetchShares = useCallback(async () => {
    setLoadingShares(true);
    try {
      const res = await fetch(apiBase(contentType, contentId));
      const data = await res.json();
      if (res.ok) setShares(data.shares ?? []);
    } catch {
      // Silent — empty list is the right fallback.
    } finally {
      setLoadingShares(false);
    }
  }, [contentId, contentType]);

  useEffect(() => { fetchShares(); }, [fetchShares]);

  const generateLink = async () => {
    setGenerating(true);
    setGeneratedUrl(null);
    try {
      const res = await fetch(apiBase(contentType, contentId), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role,
          recipient_kind: recipientKind,
          sales_enabled: salesEnabled,
          allow_downloads: allowDownloads,
          full_playback: fullPlayback,
          password: passwordProtect && password ? password : null,
          expires_days: expiryEnabled ? expiryDays : 0,
          invited_email: invitedEmail.trim() || null,
          label: label.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      setGeneratedUrl(data.url);
      setPassword('');
      fetchShares();
    } catch (err: unknown) {
      toast.error('Couldn’t create share link', errorDetail(err));
    } finally {
      setGenerating(false);
    }
  };

  const doCopy = async (url: string) => {
    const ok = await copyToClipboard(url);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const revokeShare = async (s: ContentShare) => {
    const ok = await confirmToast(
      'Revoke this share link?',
      'The recipient will lose access immediately and any open tabs will stop working on the next reload.',
      { confirmLabel: 'Revoke', cancelLabel: 'Cancel' },
    );
    if (!ok) return;
    try {
      const res = await fetch(`/api/shares/${s.id}`, { method: 'DELETE' });
      if (!res.ok) {
        throw new Error(await responseError(res));
      }
      toast.success('Share revoked');
      fetchShares();
    } catch (err: unknown) {
      toast.error('Revoke failed', errorDetail(err));
    }
  };

  const sendInvite = async (s: ContentShare) => {
    const recipient = s.invited_email?.trim();
    if (!recipient) {
      toast.error('No recipient set', 'Add an email to this share before sending an invite.');
      return;
    }
    try {
      const res = await fetch(`/api/projects/${contentId}/shares/${s.id}/invite`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: recipient }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error('Invite failed', data.error || `HTTP ${res.status}`);
        return;
      }
      toast.success('Invite sent', `Email queued for ${recipient}`);
    } catch (err: unknown) {
      toast.error('Invite failed', errorDetail(err));
    }
  };

  const togglePlayback = async (s: ContentShare) => {
    try {
      const res = await fetch(`/api/shares/${s.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ full_playback: s.full_playback === false }),
      });
      if (!res.ok) {
        throw new Error(await responseError(res));
      }
      fetchShares();
    } catch (err: unknown) {
      toast.error('Update failed', errorDetail(err));
    }
  };

  const toggleDownloads = async (s: ContentShare) => {
    try {
      const res = await fetch(`/api/shares/${s.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ allow_downloads: !s.allow_downloads }),
      });
      if (!res.ok) {
        throw new Error(await responseError(res));
      }
      fetchShares();
    } catch (err: unknown) {
      toast.error('Update failed', errorDetail(err));
    }
  };

  const fmtDate = (iso: string | null) => {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <div
 className="fixed inset-0 bg-black/70 backdrop-blur-md z-[100] flex items-center justify-center p-4 ui-fade-in duration-300"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Share — ${contentTitle}`}
        tabIndex={-1}
 className="w-full max-w-[640px] max-h-[90vh] flex flex-col rounded-2xl overflow-hidden ui-pop-up duration-500 bg-gradient-to-b from-[#121214]/95 via-[#0e0e10]/95 to-[#090907]/98 backdrop-blur-2xl border border-white/[0.06] shadow-[0_30px_80px_rgba(0,0,0,0.6),0_0_0_1px_rgba(255,255,255,0.03)_inset] focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative p-6 border-b border-white/[0.04] overflow-hidden">
          <div
            className="absolute -top-16 -left-16 w-44 h-44 rounded-full pointer-events-none opacity-25"
            style={{ background: 'radial-gradient(circle, #FFFFFF 0%, transparent 70%)' }}
          />
          <div className="relative z-10 flex items-start gap-4">
            <div data-testid="share-content-cover" className="relative w-14 h-14 bg-white/[0.05] rounded-xl overflow-hidden shrink-0 border border-white/[0.08] shadow-[0_4px_16px_rgba(0,0,0,0.4)]">
              <ArtworkFallback
                src={coverUrl}
                seed={contentId}
                kind={contentType === 'playlist' ? 'playlist' : contentType === 'track' ? 'track' : 'project'}
                sizes="64px"
                className="object-cover"
              >
                <span className="font-black text-xl uppercase">{contentTitle.charAt(0)}</span>
              </ArtworkFallback>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[10px] font-bold text-white uppercase tracking-[0.2em] mb-1">{CONTENT_LABELS[contentType]}</p>
              <h2 className="text-[18px] font-medium text-white truncate">{contentTitle}</h2>
              <p className="text-[11px] text-white/60 mt-1">
                Create a link with a specific permission level. Each recipient can get their own.
              </p>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full flex items-center justify-center text-white/60 hover:text-black bg-white font-semibold shadow-md hover:bg-white/90 border border-white/[0.06] hover:border-white/[0.12] transition-colors backdrop-blur-sm"
            >
              <X size={14} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          <div className="p-6 border-b border-white/10 space-y-5">
            <p className="text-[10px] font-bold text-white/80 uppercase tracking-[0.2em]">New link</p>

            <div>
              <p className="text-[10px] text-white/60 uppercase tracking-wider mb-2">Audience</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {([
                  { key: 'client',   label: 'Client / A&R',  help: 'Bio + curated tracks + license card' },
                  { key: 'producer', label: 'Producer',      help: 'Stems + full metadata' },
                  { key: 'rapper',   label: 'Rapper',        help: 'Vocal-friendly preview' },
                  { key: 'friend',   label: 'Friend',        help: 'Minimal, just play' },
                ] as const).map((k) => {
                  const active = recipientKind === k.key;
                  return (
                    <button
                      key={k.key}
                      onClick={() => setRecipientKind(k.key)}
                      className={`flex flex-col gap-1 px-3 py-3 rounded-lg border text-left transition-all ${
                        active
                          ? 'bg-white/10 border-white/50 text-white'
                          : 'bg-[#090907] border-white/10 text-white/80 hover:border-white/20'
                      }`}
                    >
                      <span className="text-[11px] font-medium">{k.label}</span>
                      <span className="text-[9px] text-white/40 leading-tight">{k.help}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-[10px] text-white/60 uppercase tracking-wider mb-2">Permission</p>
              <div className="grid grid-cols-3 gap-2">
                {(['viewer', 'commenter', 'editor'] as const).map((r) => {
                  const Icon = ROLE_INFO[r].icon;
                  const active = role === r;
                  return (
                    <button
                      key={r}
                      onClick={() => setRole(r)}
                      className={`flex flex-col gap-1 px-3 py-3 rounded-lg border text-left transition-all ${
                        active
                          ? 'bg-white/10 border-white/50 text-white'
                          : 'bg-[#090907] border-white/10 text-white/80 hover:border-white/20'
                      }`}
                    >
                      <Icon size={13} />
                      <span className="text-[11px] font-medium">{ROLE_INFO[r].label}</span>
                      <span className="text-[9px] text-white/40 leading-tight">{ROLE_INFO[r].help}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <PlaybackChoice fullPlayback={fullPlayback} onChange={setFullPlayback} />

            <div className="space-y-2">
              <ToggleRow
                icon={<Download size={12} />}
                label="Allow downloads"
                active={allowDownloads}
                onToggle={() => setAllowDownloads((v) => !v)}
              />
              {recipientKind === 'client' && (
                <ToggleRow
                  icon={<ShoppingBag size={12} />}
                  label="For sale (enables Stripe checkout)"
                  active={salesEnabled}
                  onToggle={() => setSalesEnabled((v) => !v)}
                />
              )}
              <ToggleRow
                icon={<Lock size={12} />}
                label="Password protect"
                active={passwordProtect}
                onToggle={() => setPasswordProtect((v) => !v)}
              />
              {passwordProtect && (
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full bg-[#090907] border border-white/10 rounded-md px-3 py-2 text-[11px] text-white placeholder:text-white/40 focus:outline-none focus:border-white/50"
                />
              )}
              <ToggleRow
                icon={<Calendar size={12} />}
                label="Expires"
                active={expiryEnabled}
                onToggle={() => setExpiryEnabled((v) => !v)}
              />
              {expiryEnabled && (
                <Dropdown
                  value={String(expiryDays)}
                  onChange={(val) => setExpiryDays(Number(val))}
                  options={[
                    { value: '1', label: '1 day' },
                    { value: '3', label: '3 days' },
                    { value: '7', label: '7 days' },
                    { value: '14', label: '14 days' },
                    { value: '30', label: '30 days' },
                  ]}
                  className="w-full bg-[#090907] border border-white/10 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-white/50"
                />
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <p className="text-[10px] text-white/60 uppercase tracking-wider mb-1">Recipient (label)</p>
                <input
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="e.g. Label A&R"
                  className="w-full bg-[#090907] border border-white/10 rounded-md px-3 py-2 text-[11px] text-white placeholder:text-white/40 focus:outline-none focus:border-white/50"
                />
              </div>
              <div>
                <p className="text-[10px] text-white/60 uppercase tracking-wider mb-1 flex items-center gap-1">
                  <Mail size={9} /> Email (optional)
                </p>
                <input
                  type="email"
                  value={invitedEmail}
                  onChange={(e) => setInvitedEmail(e.target.value)}
                  placeholder="them@example.com"
                  className="w-full bg-[#090907] border border-white/10 rounded-md px-3 py-2 text-[11px] text-white placeholder:text-white/40 focus:outline-none focus:border-white/50"
                />
              </div>
            </div>

            {generatedUrl ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2 bg-white/[0.02] border border-white/20 rounded-xl px-3 py-2.5 backdrop-blur-sm">
                  <Link2 size={12} className="text-white shrink-0" />
                  <input
                    readOnly
                    value={generatedUrl}
                    className="flex-1 bg-transparent text-[11px] text-white font-mono focus:outline-none truncate"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => doCopy(generatedUrl)}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-full bg-white text-black text-[11px] font-medium hover:bg-white/90 active:scale-[0.98] transition-all"
                  >
                    {copied ? <Check size={13} /> : <Copy size={13} />}
                    {copied ? 'Copied' : 'Copy link'}
                  </button>
                  <button
                    onClick={() => setGeneratedUrl(null)}
                    className="px-4 py-3 rounded-full bg-white/[0.04] border border-white/[0.06] text-white text-[11px] font-medium hover:bg-white/[0.08] hover:border-white/[0.12] transition-colors"
                  >
                    Create another
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={generateLink}
                disabled={generating}
                className="w-full bg-white hover:bg-white/90 disabled:opacity-40 text-black text-[11px] font-medium py-3 rounded-full transition-all active:scale-[0.99] flex items-center justify-center gap-2"
              >
                {generating ? <Loader2 size={13} className="animate-spin" /> : <Link2 size={13} />}
                Generate link
              </button>
            )}
          </div>

          <div className="p-6">
            <p className="text-[10px] font-bold text-white/80 uppercase tracking-[0.2em] mb-3">
              Active links {shares.length > 0 && <span className="text-white/40">({shares.length})</span>}
            </p>
            {loadingShares ? (
              <div className="flex items-center justify-center py-6">
                <Loader2 size={14} className="animate-spin text-white/40" />
              </div>
            ) : shares.length === 0 ? (
              <p className="text-[11px] text-white/40 py-3">No shares yet — generate one above.</p>
            ) : (
              <div className="space-y-2">
                {shares.map((s) => {
                  const Icon = ROLE_INFO[s.role].icon;
                  const APP_URL = typeof window !== 'undefined' ? window.location.origin : '';
                  const url = `${APP_URL}/projects/share/${s.token}`;
                  const expired = s.expires_at && new Date(s.expires_at).getTime() < Date.now();
                  const revoked = Boolean(s.revoked_at);
                  return (
                    <div
                      key={s.id}
                      className={`group flex items-center gap-3 px-3 py-2.5 rounded-md border ${
                        revoked || expired ? 'bg-[#090907] border-[#161616] opacity-50' : 'bg-[#090907] border-white/10 hover:border-white/20'
                      } transition-all`}
                    >
                      <div className="w-7 h-7 rounded bg-white/10 border border-white/20 flex items-center justify-center shrink-0">
                        <Icon size={11} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-medium text-white truncate">
                            {s.label || s.invited_email || 'Untitled link'}
                          </span>
                          <span className="text-[8px] font-bold text-black bg-white font-semibold shadow-md hover:bg-white/90 border border-white/20 rounded px-1.5 py-0.5 uppercase">
                            {ROLE_INFO[s.role].label}
                          </span>
                          {revoked && <span className="text-[8px] text-red-400 uppercase">Revoked</span>}
                          {expired && !revoked && <span className="text-[8px] text-yellow-500 uppercase">Expired</span>}
                        </div>
                        <p className="text-[9px] font-mono text-white/40 mt-0.5 truncate">
                          {shareOpensLabel(s.plays)} · created {fmtDate(s.created_at)}
                          {s.expires_at ? ` · expires ${fmtDate(s.expires_at)}` : ''}
                          {s.full_playback === false ? ' · 1:15 preview' : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => doCopy(url)}
                          className="p-1.5 rounded text-white/60 hover:text-white hover:bg-white/[0.05]"
                          title="Copy link"
                        >
                          <Copy size={11} />
                        </button>
                        <button
                          onClick={() => togglePlayback(s)}
                          className={`p-1.5 rounded hover:bg-white/[0.05] transition-colors ${s.full_playback !== false ? 'text-white' : 'text-white/40'}`}
                          title={s.full_playback !== false ? 'Full track: click to limit to the 1:15 preview' : '1:15 preview: click to share the full track'}
                          aria-label={s.full_playback !== false ? 'Limit to the 1:15 preview' : 'Share the full track'}
                        >
                          <Headphones size={11} />
                        </button>
                        <button
                          onClick={() => toggleDownloads(s)}
                          className={`p-1.5 rounded hover:bg-white/[0.05] transition-colors ${s.allow_downloads ? 'text-white' : 'text-white/40'}`}
                          title={s.allow_downloads ? 'Downloads allowed — click to disable' : 'Downloads disabled — click to enable'}
                        >
                          <Download size={11} />
                        </button>
                        {contentType === 'project' && s.invited_email && !revoked && (
                          <button
                            onClick={() => sendInvite(s)}
                            className="p-1.5 rounded text-white/60 hover:text-white hover:bg-white/[0.05]"
                            title={`Email this link to ${s.invited_email}`}
                          >
                            <Send size={11} />
                          </button>
                        )}
                        {!revoked && (
                          <button
                            onClick={() => revokeShare(s)}
                            className="p-1.5 rounded text-white/60 hover:text-red-400 hover:bg-white/[0.05]"
                            title="Revoke link"
                          >
                            <Trash2 size={11} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ToggleRow({ icon, label, active, onToggle }: { icon: React.ReactNode; label: string; active: boolean; onToggle: () => void }) {
  return (
    <button
      onClick={onToggle}
      className={`w-full flex items-center justify-between px-3 py-2 rounded-md border transition-colors ${
        active ? 'bg-white/10 border-white/20 text-white' : 'bg-[#090907] border-white/10 text-white/80 hover:border-white/20'
      }`}
    >
      <span className="flex items-center gap-2 text-[11px] font-medium">
        {icon}
        {label}
      </span>
      <span className={`text-[9px] font-mono uppercase tracking-wider ${active ? 'text-white' : 'text-white/40'}`}>
        {active ? 'ON' : 'OFF'}
      </span>
    </button>
  );
}
