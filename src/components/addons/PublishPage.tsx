'use client';

/**
 * Publish one beat to YouTube: the store's title, description and tags
 * (written from a template the producer can save as a preset), one of the
 * beat's rendered videos, privacy or a schedule, then Publish. The upload runs
 * on the server (lib/publishing/publish-run.ts), so the tab can be closed;
 * this page polls the beat's publish history while one is open.
 *
 * Local first: everything above the Publish button works without a connected
 * account. The text can be copied straight into YouTube Studio by hand.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Copy, ExternalLink, RotateCcw, Upload, X } from '@/lib/ui/silverline';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/layout/PageHeader';
import { toast } from '@/hooks/useToast';
import { PresetBar } from '@/components/addons/PresetBar';
import { Segmented, ToggleChip } from '@/components/addons/Segmented';
import { copyToClipboard as copyText } from '@/lib/clipboard';
import {
  DEFAULT_TEMPLATE, DESCRIPTION_MAX_BYTES, PLACEHOLDERS, PLACEHOLDER_HELP, TAGS_MAX_CHARS, TITLE_MAX,
  buildPublishCopy, byteLength, checkCopy, fitTags, tagsCost, type BeatFacts, type PublishCopy,
} from '@/lib/publishing/metadata';
import { PRIVACY_LABELS, PRIVACY_OPTIONS, isOpenStatus, type Privacy } from '@/lib/publishing/platforms';
import type { PublishPresetSettings } from '@/lib/publishing/contracts';
import type { AccountView, PublicationView } from '@/lib/publishing/view';
import type { VisualizerView } from '@/lib/visualizers/view';
import { cn } from '@/lib/utils';

interface FormData {
  schemaReady: boolean;
  videosReady: boolean;
  configured: { youtube: boolean };
  track: { id: string; title: string | null; storeListed: boolean; coverUrl: string | null };
  facts: BeatFacts;
  suggested: PublishCopy;
  videos: VisualizerView[];
  accounts: AccountView[];
  publications: PublicationView[];
}

const label = 'mb-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-white/40';
const field = 'w-full rounded-lg border border-white/10 bg-white/[0.06] px-3 text-sm text-white/80 placeholder:text-white/30 focus:border-white/30 focus:outline-none';

const STATUS_WORDS: Record<PublicationView['status'], string> = {
  queued: 'Waiting to upload',
  uploading: 'Uploading',
  published: 'On YouTube',
  failed: 'Failed',
  canceled: 'Canceled',
};

function fmtWhen(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

/** `datetime-local` wants local time without a zone. */
function toLocalInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Best first: the platform's preferred shape, then the longest. */
function sortVideos(videos: VisualizerView[]): VisualizerView[] {
  return [...videos].sort((a, b) => (a.aspect === b.aspect ? b.lengthSeconds - a.lengthSeconds : a.aspect === '16:9' ? -1 : 1));
}

export function PublishPage({ trackId }: { trackId: string }) {
  const [data, setData] = useState<FormData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [template, setTemplate] = useState<PublishPresetSettings>({ ...DEFAULT_TEMPLATE, privacy: 'unlisted' });
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [privacy, setPrivacy] = useState<Privacy>('unlisted');
  const [scheduled, setScheduled] = useState(false);
  const [publishAt, setPublishAt] = useState(() => toLocalInput(new Date(Date.now() + 24 * 3600_000)));
  const [madeForKids, setMadeForKids] = useState(false);
  const [videoId, setVideoId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (initial: boolean) => {
    const res = await fetch(`/api/tracks/${trackId}/publish`, { cache: 'no-store' });
    if (!res.ok) {
      if (initial) setError(res.status === 404 ? 'Beat not found' : 'Could not load the beat');
      return;
    }
    const j = (await res.json()) as FormData;
    setData(j);
    if (initial) {
      setTitle(j.suggested?.title ?? '');
      setDescription(j.suggested?.description ?? '');
      setTags(j.suggested?.tags ?? []);
      setVideoId(sortVideos(j.videos ?? [])[0]?.id ?? null);
    }
  }, [trackId]);

  useEffect(() => { void load(true).catch(() => setError('Could not load the beat')); }, [load]);

  // Poll while an upload is open, so progress and the final link appear by themselves.
  const anyOpen = !!data?.publications?.some((p) => isOpenStatus(p.status));
  useEffect(() => {
    if (!anyOpen) return;
    const t = setInterval(() => { void load(false).catch(() => undefined); }, 4000);
    return () => clearInterval(t);
  }, [anyOpen, load]);

  // The publish return trip lands here with ?publishing=connected or ?publishing_error=…
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get('publishing') === 'connected') toast.success('YouTube connected');
    else if (q.get('publishing_error')) toast.error('YouTube was not connected', 'See Settings → Connected accounts for the reason.');
  }, []);

  const applyTemplate = (t: PublishPresetSettings) => {
    setTemplate(t);
    setPrivacy(t.privacy);
    if (!data) return;
    const copy = buildPublishCopy(data.facts, t);
    setTitle(copy.title);
    setDescription(copy.description);
  };

  const videos = useMemo(() => sortVideos(data?.videos ?? []), [data?.videos]);
  const video = videos.find((v) => v.id === videoId) ?? null;
  const account = data?.accounts.find((a) => a.platform === 'youtube') ?? null;
  const publishAtIso = scheduled && publishAt ? new Date(publishAt).toISOString() : null;
  const problems = checkCopy({ title, description, tags, publishAt: publishAtIso });
  const titleLen = [...title].length;
  const descBytes = byteLength(description);

  const addTags = (raw: string) => {
    const next = fitTags([...tags, ...raw.split(',')]);
    if (next.length === tags.length && raw.trim()) toast.info('Tag not added', 'It is already there, or the tags are at YouTube’s 500-character limit.');
    setTags(next);
    setTagInput('');
  };

  const copy = async (what: string, text: string) => {
    if (await copyText(text)) toast.success(`${what} copied`);
    else toast.error(`Could not copy the ${what.toLowerCase()}`);
  };

  const connectHref = `/api/publishing/youtube/connect?next=${encodeURIComponent(`/library/publish?track=${trackId}`)}`;

  const blocker: string | null = !data ? 'Loading…'
    : !data.schemaReady ? 'Publishing needs migration 211 applied on Supabase.'
      : !data.configured.youtube ? 'YouTube is not set up on this site yet (Google OAuth client ID and secret).'
        : !account ? 'Connect YouTube to publish.'
          : account.needsReconnect ? 'YouTube access expired. Connect again.'
            : !video ? 'This beat has no video yet. Make one first.'
              : problems.length ? problems[0].message
                : null;

  const publish = async () => {
    if (!data || !video || blocker) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/tracks/${trackId}/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform: 'youtube',
          visualizer_id: video.id,
          title,
          description,
          tags,
          privacy: scheduled ? 'private' : privacy,
          publish_at: publishAtIso,
          made_for_kids: madeForKids,
        }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) { toast.error('Not published', j.error ?? 'Could not start the upload'); return; }
      toast.success('Uploading to YouTube', 'You can close this page. The link appears here when it is done.');
      await load(false);
    } finally {
      setBusy(false);
    }
  };

  const act = async (p: PublicationView, action: 'retry' | 'cancel') => {
    const res = await fetch(`/api/publishing/publications/${p.id}`, action === 'retry'
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'retry' }) }
      : { method: 'DELETE' });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) toast.error(j.error ?? 'Could not do that');
    await load(false);
  };

  if (error) return <div className="mx-auto max-w-5xl px-6 py-8 text-sm text-white/60">{error}. <Link href="/library" className="underline">Back to the library</Link></div>;

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-6 py-8">
      <PageHeader
        title="Publish to YouTube"
        description={data ? `${data.track.title ?? 'This beat'}, with its store title, description, tags and a link to buy.` : 'Loading the beat…'}
        actions={
          <Button
            variant="primary" size="sm" loading={busy} disabled={!!blocker || busy}
            title={blocker ?? undefined}
            leadingIcon={<Upload size={13} aria-hidden />} onClick={() => void publish()}
          >
            {scheduled ? 'Schedule' : 'Publish'}
          </Button>
        }
      />

      {data && blocker && blocker !== 'Loading…' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0D0D0A] px-4 py-3 text-sm text-white/60" role="status">
          <span>{blocker}</span>
          {data.schemaReady && data.configured.youtube && (!account || account.needsReconnect) && (
            <a href={connectHref} className="rounded-lg border border-white/20 bg-white/[0.10] px-3 py-1.5 text-xs text-white/80 hover:bg-white/[0.14]">Connect YouTube</a>
          )}
          {account && !video && data.videosReady && (
            <Link href={`/visualizer/${trackId}`} className="rounded-lg border border-white/20 bg-white/[0.10] px-3 py-1.5 text-xs text-white/80 hover:bg-white/[0.14]">Make a video</Link>
          )}
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_340px]">
        <section className="space-y-6 rounded-xl border border-white/10 bg-[#0D0D0A] p-5">
          <PresetBar kind="publish" settings={template} onApply={applyTemplate} />

          <div>
            <div className="flex items-center justify-between">
              <p className={label}>Title</p>
              <span className={cn('text-[10px] font-mono', titleLen > TITLE_MAX ? 'text-[#ff8b73]' : 'text-white/30')}>{titleLen}/{TITLE_MAX}</span>
            </div>
            <div className="flex gap-2">
              <input value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Title" className={cn(field, 'h-9')} />
              <Button size="sm" variant="ghost" aria-label="Copy title" onClick={() => void copy('Title', title)} leadingIcon={<Copy size={13} aria-hidden />}>Copy</Button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <p className={label}>Description</p>
              <span className={cn('text-[10px] font-mono', descBytes > DESCRIPTION_MAX_BYTES ? 'text-[#ff8b73]' : 'text-white/30')}>{descBytes}/{DESCRIPTION_MAX_BYTES}</span>
            </div>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={10} aria-label="Description" className={cn(field, 'py-2 leading-relaxed')} />
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
              {data && !data.track.storeListed
                ? <p className="text-[11px] text-white/40">This beat is not on your store, so the description has no buy link. List it in the Store Editor first if you want one.</p>
                : <span />}
              <Button size="sm" variant="ghost" onClick={() => void copy('Description', description)} leadingIcon={<Copy size={13} aria-hidden />}>Copy</Button>
            </div>
            <details className="mt-2 text-[11px] text-white/40">
              <summary className="cursor-pointer select-none">Template</summary>
              <div className="mt-2 space-y-2">
                <input value={template.titleTemplate} onChange={(e) => setTemplate((t) => ({ ...t, titleTemplate: e.target.value }))} aria-label="Title template" className={cn(field, 'h-9 font-mono text-xs')} />
                <textarea value={template.descriptionTemplate} onChange={(e) => setTemplate((t) => ({ ...t, descriptionTemplate: e.target.value }))} rows={6} aria-label="Description template" className={cn(field, 'py-2 font-mono text-xs')} />
                <div className="flex flex-wrap items-center gap-2">
                  <Button size="sm" variant="secondary" onClick={() => applyTemplate(template)}>Fill from template</Button>
                  <span>Parts in [[ ]] disappear when a value inside is missing.</span>
                </div>
                <p className="leading-relaxed">{PLACEHOLDERS.map((p) => <span key={p} className="mr-3 inline-block"><code className="text-white/60">{`{${p}}`}</code> {PLACEHOLDER_HELP[p]}</span>)}</p>
              </div>
            </details>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <p className={label}>Tags</p>
              <span className={cn('text-[10px] font-mono', tagsCost(tags) > TAGS_MAX_CHARS ? 'text-[#ff8b73]' : 'text-white/30')}>{tagsCost(tags)}/{TAGS_MAX_CHARS}</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {tags.map((t) => (
                <span key={t} className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.06] py-1 pl-2.5 pr-1.5 text-xs text-white/70">
                  {t}
                  <button type="button" aria-label={`Remove tag ${t}`} onClick={() => setTags((l) => l.filter((x) => x !== t))} className="text-white/30 hover:text-white/80"><X size={12} aria-hidden /></button>
                </span>
              ))}
            </div>
            <div className="mt-2 flex gap-2">
              <input
                value={tagInput} placeholder="Add tags, comma separated" aria-label="Add tags"
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTags(tagInput); } }}
                className={cn(field, 'h-9')}
              />
              <Button size="sm" variant="secondary" disabled={!tagInput.trim()} onClick={() => addTags(tagInput)}>Add</Button>
              <Button size="sm" variant="ghost" onClick={() => void copy('Tags', tags.join(', '))} leadingIcon={<Copy size={13} aria-hidden />}>Copy</Button>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-3">
              <Segmented label="Visibility" value={scheduled ? 'private' : privacy} options={PRIVACY_OPTIONS} show={(p) => PRIVACY_LABELS[p]} onChange={(p) => { setScheduled(false); setPrivacy(p); }} />
              <div className="flex flex-wrap items-center gap-2">
                <ToggleChip label="Schedule" checked={scheduled} onChange={setScheduled} />
                {scheduled && (
                  <input type="datetime-local" value={publishAt} onChange={(e) => setPublishAt(e.target.value)} aria-label="Publish at" className={cn(field, 'h-9 w-auto')} />
                )}
              </div>
              {scheduled && <p className="text-[11px] text-white/40">It uploads now as private and YouTube makes it public at that time.</p>}
            </div>
            <div>
              <Segmented label="Made for kids" value={madeForKids ? 'Yes' : 'No'} options={['No', 'Yes'] as const} onChange={(v) => setMadeForKids(v === 'Yes')} />
              <p className="mt-1.5 text-[11px] text-white/40">YouTube asks this for every video. Beats are usually not made for kids.</p>
            </div>
          </div>
        </section>

        <aside className="space-y-6">
          <section className="space-y-3 rounded-xl border border-white/10 bg-[#0D0D0A] p-5">
            <p className={label}>Video</p>
            {!data?.videosReady && data && <p className="text-xs text-white/40">Beat videos need migration 206 applied on Supabase.</p>}
            {data?.videosReady && videos.length === 0 && (
              <p className="text-xs text-white/50">No video yet. <Link href={`/visualizer/${trackId}`} className="underline">Make one</Link>, then come back.</p>
            )}
            {video && (
              <video key={video.id} src={video.videoPath} controls preload="metadata" className={cn('w-full rounded-lg border border-white/10 bg-black', video.aspect === '9:16' ? 'mx-auto max-h-[360px] w-auto' : 'aspect-video')} />
            )}
            <div className="space-y-1.5">
              {videos.map((v) => (
                <button
                  key={v.id} type="button" aria-pressed={v.id === videoId} onClick={() => setVideoId(v.id)}
                  className={cn('flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition-colors',
                    v.id === videoId ? 'border-white/30 bg-white/[0.14] text-white' : 'border-white/10 bg-white/[0.06] text-white/60 hover:border-white/20')}
                >
                  <span>{v.aspect} · {Math.round(v.lengthSeconds)}s{v.look ? ` · ${v.look}` : ''}</span>
                  <span className="text-white/30">{new Date(v.createdAt).toLocaleDateString()}</span>
                </button>
              ))}
            </div>
            {video?.aspect === '9:16' && <p className="text-[11px] text-white/40">A vertical video under 3 minutes shows on YouTube as a Short.</p>}
          </section>

          <section className="space-y-3 rounded-xl border border-white/10 bg-[#0D0D0A] p-5">
            <p className={label}>Channel</p>
            {account ? (
              <div className="flex items-center gap-3">
                {account.avatarUrl
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={account.avatarUrl} alt="" className="h-8 w-8 rounded-full" />
                  : <span className="h-8 w-8 rounded-full bg-white/10" />}
                <div className="min-w-0">
                  <p className="truncate text-sm text-white/80">{account.name}</p>
                  <p className="text-[11px] text-white/40">{account.needsReconnect ? 'Needs reconnecting' : 'Connected'}</p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-white/50">Not connected. <Link href="/settings#connected-accounts" className="underline">Settings → Connected accounts</Link></p>
            )}
            <p className="text-[11px] leading-relaxed text-white/40">Until Google approves this site’s YouTube project, YouTube keeps uploads from it private. You can make them public in YouTube Studio.</p>
          </section>

          <section className="space-y-3 rounded-xl border border-white/10 bg-[#0D0D0A] p-5">
            <p className={label}>On YouTube</p>
            {(data?.publications ?? []).length === 0 && <p className="text-xs text-white/40">Nothing published from here yet.</p>}
            <ul className="space-y-2">
              {(data?.publications ?? []).map((p) => (
                <li key={p.id} className="rounded-lg border border-white/10 px-3 py-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className={cn(p.status === 'published' ? 'text-[#6DC6A4]' : p.status === 'failed' ? 'text-[#ffb7a8]' : 'text-white/70')}>
                      {STATUS_WORDS[p.status]}{p.status === 'uploading' && p.progress !== null ? ` · ${p.progress}%` : ''}
                    </span>
                    <span className="text-white/30">{fmtWhen(p.createdAt)}</span>
                  </div>
                  <p className="mt-1 truncate text-white/60">{p.title}</p>
                  {p.publishAt && p.status !== 'failed' && <p className="mt-0.5 text-white/40">Goes public {fmtWhen(p.publishAt)}</p>}
                  {p.error && <p className="mt-1 text-white/50">{p.error}</p>}
                  <div className="mt-1.5 flex gap-3">
                    {p.url && <a href={p.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-white/70 underline">Open <ExternalLink size={11} aria-hidden /></a>}
                    {p.status === 'failed' && <button type="button" onClick={() => void act(p, 'retry')} className="inline-flex items-center gap-1 text-white/70 hover:text-white"><RotateCcw size={11} aria-hidden /> Retry</button>}
                    {isOpenStatus(p.status) && <button type="button" onClick={() => void act(p, 'cancel')} className="text-white/40 hover:text-white/80">Cancel</button>}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
