'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, Plug, X } from '@/lib/ui/silverline';
import { Button } from '@/components/ui/Button';

interface Pending { code: string; client_name: string; expires_at: string }

/**
 * The browser half of the plugin sign-in (mig 210). The plugin shows a code;
 * here the signed-in producer sees which device asks and approves or denies.
 * Approving gives that device a token that can send beats and beat videos to
 * this account's own tracks, nothing else; it is listed (and revocable) in
 * Settings → Access tokens.
 */
export function PluginLinkApproval({ initialCode }: { initialCode: string }) {
  const [code, setCode] = useState(initialCode);
  const [pending, setPending] = useState<Pending | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<'approved' | 'denied' | null>(null);
  const [busy, setBusy] = useState(false);

  const look = useCallback(async (c: string) => {
    setError(null); setPending(null);
    if (!c.trim()) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/plugin/link/decide?code=${encodeURIComponent(c)}`, { cache: 'no-store' });
      const j = (await res.json()) as { request?: Pending; error?: string };
      if (!res.ok || !j.request) { setError(j.error ?? 'That code was not found.'); return; }
      setPending(j.request);
    } finally { setBusy(false); }
  }, []);
  useEffect(() => { if (initialCode) void look(initialCode); }, [initialCode, look]);

  const decide = async (approve: boolean) => {
    if (!pending) return;
    setBusy(true);
    try {
      const res = await fetch('/api/plugin/link/decide', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code: pending.code, approve }),
      });
      const j = (await res.json()) as { status?: 'approved' | 'denied'; error?: string };
      if (!res.ok || !j.status) { setError(j.error ?? 'Could not save that.'); return; }
      setDone(j.status);
    } finally { setBusy(false); }
  };

  return (
    <div className="mx-auto mt-16 w-full max-w-md px-4">
      <section className="rounded-xl border border-white/10 bg-white/[0.02] p-6">
        <div className="flex items-center gap-2">
          <Plug size={14} className="text-white/50" />
          <h1 className="text-[11px] font-bold uppercase tracking-wider text-white">Connect the plugin</h1>
        </div>

        {done === 'approved' && (
          <div className="mt-4" data-testid="link-approved">
            <p className="text-sm text-white">Connected. Go back to FL Studio.</p>
            <p className="mt-1 text-[11px] leading-snug text-white/50">The plugin can now send beats and videos to your library. Remove it any time in Settings → Access tokens.</p>
          </div>
        )}
        {done === 'denied' && <p className="mt-4 text-sm text-white/70">Refused. The plugin was not connected.</p>}

        {!done && !pending && (
          <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); void look(code); }}>
            <input
              value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="ABCD-EFGH" maxLength={12}
              aria-label="Code shown in the plugin" autoFocus
              className="min-w-0 flex-1 rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2 font-mono text-sm tracking-widest text-white placeholder:text-white/25 focus:border-white/30 focus:outline-none"
            />
            <Button type="submit" variant="primary" size="sm" loading={busy} disabled={!code.trim()}>Continue</Button>
          </form>
        )}

        {!done && pending && (
          <div className="mt-4" data-testid="link-pending">
            <p className="text-[11px] uppercase tracking-wider text-white/40">Code</p>
            <p className="font-mono text-2xl tracking-[0.3em] text-white">{pending.code}</p>
            <p className="mt-3 text-sm text-white/80"><span className="text-white">{pending.client_name}</span> wants to send beats and beat videos to your library.</p>
            <p className="mt-1 text-[11px] leading-snug text-white/50">Only approve if this code is showing in your plugin right now. It cannot see sales, contacts or settings, and new beats arrive as drafts, never listed.</p>
            <div className="mt-4 flex gap-2">
              <Button variant="primary" size="sm" loading={busy} leadingIcon={<Check size={12} />} onClick={() => decide(true)}>Approve</Button>
              <Button variant="ghost" size="sm" disabled={busy} leadingIcon={<X size={12} />} onClick={() => decide(false)}>Deny</Button>
            </div>
          </div>
        )}

        {error && <p className="mt-3 text-[11px] text-red-300/80" role="alert">{error}</p>}
      </section>
    </div>
  );
}
