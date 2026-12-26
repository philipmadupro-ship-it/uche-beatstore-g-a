'use client';

import { useCallback, useEffect, useState } from 'react';
import { Share2, Unplug } from '@/lib/ui/silverline';
import { Button } from '@/components/ui/Button';
import { toast, confirmToast } from '@/hooks/useToast';
import { CONNECT_ERRORS, isConnectError } from '@/lib/publishing/settings-url';
import type { PlatformInfo } from '@/lib/publishing/platforms';
import type { AccountView } from '@/lib/publishing/view';

interface AccountsResponse {
  schemaReady: boolean;
  configured: { youtube: boolean };
  platforms: PlatformInfo[];
  accounts: AccountView[];
}

/**
 * Connected accounts: the producer's own social channels, for the YouTube
 * publisher (lib/publishing). Connecting is a navigation to Google and back;
 * the token stays on the server. TikTok and Instagram Reels are shown as
 * coming, without a button.
 */
export function ConnectedAccountsCard() {
  const [data, setData] = useState<AccountsResponse | null>(null);

  const fetchAccounts = useCallback(async (): Promise<AccountsResponse | null> => {
    const res = await fetch('/api/publishing/accounts', { cache: 'no-store' });
    return res.ok ? ((await res.json()) as AccountsResponse) : null;
  }, []);
  const load = useCallback(async () => setData(await fetchAccounts().catch(() => null)), [fetchAccounts]);
  useEffect(() => {
    let live = true;
    fetchAccounts().then((d) => { if (live) setData(d); }).catch(() => undefined);
    return () => { live = false; };
  }, [fetchAccounts]);

  // Back from Google: say what happened once, then clean the URL.
  useEffect(() => {
    const url = new URL(window.location.href);
    const ok = url.searchParams.get('publishing');
    const err = url.searchParams.get('publishing_error');
    if (!ok && !err) return;
    if (ok === 'connected') toast.success('YouTube connected');
    else if (isConnectError(err)) toast.error('YouTube was not connected', CONNECT_ERRORS[err]);
    url.searchParams.delete('publishing');
    url.searchParams.delete('publishing_error');
    window.history.replaceState(null, '', url.toString());
  }, []);

  const disconnect = async (a: AccountView) => {
    if (!(await confirmToast(`Disconnect ${a.name}?`, 'Videos already on YouTube stay there. Uploads that have not finished stop.', { confirmLabel: 'Disconnect', danger: true }))) return;
    const res = await fetch(`/api/publishing/accounts/${a.id}`, { method: 'DELETE' });
    if (!res.ok) { toast.error('Could not disconnect'); return; }
    toast.success(`Disconnected ${a.name}`);
    await load();
  };

  return (
    <section id="connected-accounts" className="scroll-mt-20 rounded-xl border border-white/10 bg-white/[0.02] p-4">
      <div className="flex items-center gap-2">
        <Share2 size={13} className="text-white/40" />
        <h2 className="text-[11px] font-bold uppercase tracking-wider text-white">Connected accounts</h2>
      </div>
      <p className="mt-1 text-[11px] leading-snug text-white/50">
        Publish a finished beat to your own channel with its store title, description, tags and video. Open a beat&apos;s ⋯ menu and choose Publish to YouTube.
      </p>

      {data && !data.schemaReady && <p className="mt-3 text-[11px] text-white/60">Publishing needs database migration 211 applied first.</p>}

      <ul className="mt-3 divide-y divide-white/10">
        {(data?.platforms ?? []).map((p) => {
          const account = data?.accounts.find((a) => a.platform === p.id) ?? null;
          const canConnect = p.status === 'available' && data?.schemaReady && p.id === 'youtube' && data.configured.youtube;
          return (
            <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
              <div className="flex min-w-0 items-center gap-3">
                {account?.avatarUrl
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={account.avatarUrl} alt="" className="h-7 w-7 rounded-full" />
                  : <span className="h-7 w-7 rounded-full bg-white/[0.06]" />}
                <div className="min-w-0">
                  <p className="truncate text-xs text-white/80">{p.name}{account ? ` · ${account.name}` : ''}</p>
                  <p className="text-[10px] font-mono text-white/40">
                    {p.status === 'planned' ? 'Coming later'
                      : account ? (account.needsReconnect ? 'Access expired, connect again' : `Connected ${new Date(account.connectedAt).toLocaleDateString()}`)
                        : data && !data.configured.youtube ? 'Not set up on this site yet'
                          : 'Not connected'}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {canConnect && (!account || account.needsReconnect) && (
                  <a href="/api/publishing/youtube/connect" className="rounded-lg border border-white/20 bg-white/[0.10] px-3 py-1.5 text-xs text-white/80 hover:bg-white/[0.14]">
                    {account ? 'Reconnect' : 'Connect'}
                  </a>
                )}
                {account && (
                  <Button variant="ghost" size="sm" aria-label={`Disconnect ${account.name}`} leadingIcon={<Unplug size={12} aria-hidden />} onClick={() => void disconnect(account)}>
                    Disconnect
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {data && !data.configured.youtube && (
        <p className="mt-2 text-[11px] leading-snug text-white/40">
          YouTube needs a Google Cloud OAuth client on this deploy (YOUTUBE_CLIENT_ID and YOUTUBE_CLIENT_SECRET). The steps are in docs/youtube-publisher.md.
        </p>
      )}
    </section>
  );
}
