'use client';

import { useCallback, useEffect, useState } from 'react';
import { Copy, KeyRound, Trash2 } from '@/lib/ui/silverline';
import { Button } from '@/components/ui/Button';
import { toast, confirmToast } from '@/hooks/useToast';
import { copyToClipboard } from '@/lib/clipboard';
import type { TokenView } from '@/lib/auth/api-token-view';
import { ADDONS } from '@/lib/addons/registry';
import { tokenPresetsFor } from '@/lib/addons/token-presets';

/**
 * Personal access tokens: how the Studio plugin, the Python tool and the native
 * renderer send a beat video to the cloud without a browser. A token can only
 * add, read and delete visualizer videos of the producer's own tracks. The
 * secret is shown once; only its hash is stored.
 */
export function AccessTokensCard() {
  const [tokens, setTokens] = useState<TokenView[] | null>(null);
  const [ready, setReady] = useState(true);
  const [name, setName] = useState('');
  const [days, setDays] = useState<number | null>(90);
  const presets = tokenPresetsFor(ADDONS);
  const [presetId, setPresetId] = useState<string>(presets[0]?.id ?? '');
  const [fresh, setFresh] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch('/api/settings/tokens', { cache: 'no-store' });
    if (!res.ok) { setTokens([]); return; }
    const j = (await res.json()) as { schemaReady?: boolean; tokens: TokenView[] };
    setReady(j.schemaReady !== false);
    setTokens(j.tokens);
  }, []);
  useEffect(() => { load().catch(() => setTokens([])); }, [load]);

  const create = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/settings/tokens', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(), expires_in_days: days,
          scopes: presets.find((p) => p.id === presetId)?.scopes ?? ['visualizer:write'],
        }),
      });
      const j = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !j.token) { toast.error(j.error ?? 'Could not create the token'); return; }
      setFresh(j.token);
      setName('');
      await load();
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (t: TokenView) => {
    if (!(await confirmToast(`Revoke “${t.name}”?`, 'Anything using it stops working immediately.', { confirmLabel: 'Revoke', danger: true }))) return;
    const res = await fetch(`/api/settings/tokens/${t.id}`, { method: 'DELETE' });
    if (!res.ok) { toast.error('Could not revoke the token'); return; }
    setTokens((cur) => (cur ?? []).filter((x) => x.id !== t.id));
  };

  return (
    <section className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
      <div className="flex items-center gap-2">
        <KeyRound size={13} className="text-white/40" />
        <h2 className="text-[11px] font-bold uppercase tracking-wider text-white">Access tokens</h2>
      </div>
      <p className="mt-1 text-[11px] leading-snug text-white/50">
        For the Studio plugin and the Python tool. A token can send beats and beat videos to your own tracks, and nothing else. The FL Studio plugin makes its own when you choose Sign in there and approve the code.
      </p>

      {!ready && <p className="mt-3 text-[11px] text-white/60">Tokens need database migration 207 applied first.</p>}

      {fresh && (
        <div className="mt-3 rounded-lg border border-white/20 bg-white/[0.06] p-3">
          <p className="text-[11px] text-white/70">Copy it now. It is not shown again.</p>
          <div className="mt-2 flex items-center gap-2">
            <code className="min-w-0 flex-1 break-all text-[11px] text-white/90">{fresh}</code>
            <Button variant="secondary" size="sm" leadingIcon={<Copy size={12} />}
              onClick={async () => { await copyToClipboard(fresh); toast.success('Copied'); }}>Copy</Button>
            <Button variant="ghost" size="sm" onClick={() => setFresh(null)}>Done</Button>
          </div>
        </div>
      )}

      {ready && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input
            value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Name, e.g. FL Studio plugin"
            aria-label="Token name"
            className="min-w-[200px] flex-1 rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2 text-xs text-white placeholder:text-white/30 focus:border-white/30 focus:outline-none"
          />
          <select
            value={days ?? ''} onChange={(e) => setDays(e.target.value ? Number(e.target.value) : null)} aria-label="Expires"
            className="rounded-lg border border-white/10 bg-[#0D0D0A] px-2 py-2 text-xs text-white/80"
          >
            <option value="30">30 days</option>
            <option value="90">90 days</option>
            <option value="365">1 year</option>
            <option value="">Never</option>
          </select>
          <Button variant="primary" size="sm" loading={busy} disabled={!name.trim()} onClick={create}>Create token</Button>
          <label className="flex w-full items-center gap-2 text-[11px] text-white/50">
            For
            <select
              value={presetId} onChange={(e) => setPresetId(e.target.value)} aria-label="What this token is for"
              className="rounded-lg border border-white/10 bg-[#0D0D0A] px-2 py-1.5 text-[11px] text-white/80"
            >
              {presets.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
            <span className="text-white/30">{(presets.find((p) => p.id === presetId)?.scopes ?? []).join(' · ')}</span>
          </label>
        </div>
      )}

      <ul className="mt-3 divide-y divide-white/10">
        {(tokens ?? []).map((t) => (
          <li key={t.id} className="flex items-center justify-between gap-3 py-2">
            <div className="min-w-0">
              <p className="truncate text-xs text-white/80">{t.name}</p>
              <p className="text-[10px] font-mono text-white/40">
                {t.prefix}… · {t.scopes.includes('visualizer:render') ? 'render worker · ' : t.scopes.includes('visualizer:write') ? 'plugin or script · ' : ''}{t.lastUsedAt ? `used ${new Date(t.lastUsedAt).toLocaleDateString()}` : 'never used'}
                {t.expiresAt ? ` · expires ${new Date(t.expiresAt).toLocaleDateString()}` : ''}
              </p>
            </div>
            <button type="button" aria-label={`Revoke ${t.name}`} onClick={() => revoke(t)}
              className="rounded-lg p-2 text-white/40 transition-colors hover:bg-white/[0.06] hover:text-white">
              <Trash2 size={14} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
