'use client';

/**
 * /analytics — Engagement & plays dashboard with advanced filters.
 *
 * Plays, track popularity, and engagement by date range / BPM / type.
 * Revenue and transactions live on /sales, not here.
 */

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import {
  Headphones, Music, AlertCircle, BarChart3,
  TrendingUp, Radio, ExternalLink, SlidersHorizontal, X, ChevronDown, ChevronUp, Link2,
} from '@/lib/ui/silverline';
import { TAG_TAXONOMY } from '@/lib/types/tags';
import { SkeletonStatStrip, SkeletonList } from '@/components/ui/Skeleton';
import { PageContainer, PageHeader } from '@/components/layout/PageHeader';
import { CoverImage } from '@/components/ui/CoverImage';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Field } from '@/components/ui/Field';

// ── Types ────────────────────────────────────────────────────────
interface Totals { plays: number; sales_count: number; gross_usd: number }
interface FunnelRow { stage: string; sessions: number; pctOfTop: number; pctOfPrev: number }
const FUNNEL_LABELS: Record<string, string> = {
  store_view: 'Visited the store',
  preview_play: 'Played a preview',
  pdp_view: 'Viewed a beat',
  add_to_cart: 'Added to cart',
  checkout_start: 'Started checkout',
  purchase: 'Purchased',
};
interface ByTrack { track_id: string; title: string; plays: number; sales: number; gross: number }
interface ByDay { date: string; sales: number; gross: number }
interface ShareLinkRow {
  token: string;
  recipient_kind: string | null;
  plays: number;
  unique_opens: number;
  track_count: number;
  top_source: string;
  platforms: Record<string, number>;
  last_play: string | null;
  created_at: string | null;
}

interface TrackMeta {
  cover_url?: string | null;
  id: string;
  type: string | null;
  bpm: number | null;
  key: string | null;
  scale: string | null;
  status: string | null;
  track_tags?: Array<{ tag: string; category: string }>;
}

type DatePreset = '7d' | '30d' | '90d' | 'all';
type TypeFilter = 'all' | 'beat' | 'instrumental' | 'song' | 'remix' | 'loop' | 'topline';

const STATUS_OPTIONS = [
  { value: 'maq',        label: 'MAQ',      color: 'bg-white/[0.04] text-white/70 border-white/15' },
  { value: 'needs_work', label: 'WIP',      color: 'bg-[#191919] text-white border-[#555555]'   },
  { value: 'finished',   label: 'Finished', color: 'bg-[#282828] text-[#ffffff] border-[#777777]'   },
  { value: 'archived',   label: 'Archived', color: 'bg-[#101010] text-white/60 border-white/10'   },
];

function fmtDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

const DATE_OPTIONS: { value: DatePreset; label: string }[] = [
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: 'all', label: 'All time' },
];

const TYPE_OPTIONS: { value: TypeFilter; label: string }[] = [
  { value: 'all', label: 'All types' },
  { value: 'beat', label: 'Beats' },
  { value: 'instrumental', label: 'Instrumentals' },
  { value: 'song', label: 'Songs' },
  { value: 'remix', label: 'Remixes' },
  { value: 'loop', label: 'Loops' },
  { value: 'topline', label: 'Toplines' },
];

// ── Page ─────────────────────────────────────────────────────────
export default function AnalyticsPage() {
  const [totals, setTotals] = useState<Totals | null>(null);
  const [byTrack, setByTrack] = useState<ByTrack[]>([]);
  const [byDay, setByDay] = useState<ByDay[]>([]);
  const [byShareLink, setByShareLink] = useState<ShareLinkRow[]>([]);
  const [funnel, setFunnel] = useState<FunnelRow[]>([]);
  const [trackMeta, setTrackMeta] = useState<Map<string, TrackMeta>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // ── Filter state ─────────────────────────────────────────────
  const [datePreset, setDatePreset] = useState<DatePreset>('30d');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [selectedGenres, setSelectedGenres] = useState<Set<string>>(new Set());
  const [selectedStatuses, setSelectedStatuses] = useState<Set<string>>(new Set());
  const [bpmMin, setBpmMin] = useState<string>('');
  const [bpmMax, setBpmMax] = useState<string>('');
  const [showFilters, setShowFilters] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const toggleGenre = (g: string) => setSelectedGenres((prev) => {
    const n = new Set(prev);
    if (n.has(g)) n.delete(g);
    else n.add(g);
    return n;
  });
  const toggleStatus = (s: string) => setSelectedStatuses((prev) => {
    const n = new Set(prev);
    if (n.has(s)) n.delete(s);
    else n.add(s);
    return n;
  });

  const hasActiveFilters = datePreset !== '30d' || typeFilter !== 'all' || selectedGenres.size > 0 || selectedStatuses.size > 0 || bpmMin !== '' || bpmMax !== '';
  const activeFilterCount = [datePreset !== '30d', typeFilter !== 'all', selectedGenres.size > 0, selectedStatuses.size > 0, bpmMin !== '' || bpmMax !== ''].filter(Boolean).length;

  useEffect(() => {
    (async () => {
      try {
        const [analyticsRes, tracksRes] = await Promise.all([
          fetch('/api/analytics'),
          fetch('/api/tracks'),
        ]);
        if (!analyticsRes.ok) {
          const j = await analyticsRes.json().catch(() => ({}));
          throw new Error(j.error || `HTTP ${analyticsRes.status}`);
        }
        const analyticsData = await analyticsRes.json();
        setTotals(analyticsData.totals);
        setByTrack(analyticsData.by_track ?? []);
        setByDay(analyticsData.by_day ?? []);
        setByShareLink(analyticsData.by_share_link ?? []);
        setFunnel(analyticsData.funnel ?? []);

        if (tracksRes.ok) {
          const tracksData = await tracksRes.json();
          const meta = new Map<string, TrackMeta>();
          for (const t of (Array.isArray(tracksData) ? tracksData : tracksData?.tracks ?? [])) {
            meta.set(t.id, { id: t.id, cover_url: t.cover_url, type: t.type, bpm: t.bpm, key: t.key, scale: t.scale, status: t.status ?? null, track_tags: t.track_tags ?? [] });
          }
          setTrackMeta(meta);
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to load analytics');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // ── Date cutoff from preset ──────────────────────────────────
  const dateCutoff = useMemo(() => {
    if (datePreset === 'all') return null;
    const days = datePreset === '7d' ? 7 : datePreset === '30d' ? 30 : 90;
    const d = new Date();
    d.setDate(d.getDate() - days);
    return d.toISOString().slice(0, 10);
  }, [datePreset]);

  // ── Filter by_day for chart ──────────────────────────────────
  const filteredByDay = useMemo(() => {
    if (!dateCutoff) return byDay;
    return byDay.filter((d) => d.date >= dateCutoff);
  }, [byDay, dateCutoff]);

  // ── Filter byTrack by genre + state + type + BPM ────────────
  const filteredByTrack = useMemo(() => {
    const bpmLow  = bpmMin !== '' ? Number(bpmMin) : null;
    const bpmHigh = bpmMax !== '' ? Number(bpmMax) : null;

    return byTrack.filter((t) => {
      const meta = trackMeta.get(t.track_id);
      // Type
      if (typeFilter !== 'all' && meta?.type !== typeFilter) return false;
      // State
      if (selectedStatuses.size > 0 && !selectedStatuses.has(meta?.status ?? '')) return false;
      // Genre (from track_tags)
      if (selectedGenres.size > 0) {
        const genres = (meta?.track_tags ?? []).filter((tt) => tt.category === 'genre').map((tt) => tt.tag);
        if (!Array.from(selectedGenres).some((g) => genres.includes(g))) return false;
      }
      // BPM
      if (bpmLow != null || bpmHigh != null) {
        const bpm = meta?.bpm ?? null;
        if (bpm == null) return false;
        if (bpmLow != null && bpm < bpmLow) return false;
        if (bpmHigh != null && bpm > bpmHigh) return false;
      }
      return true;
    });
  }, [byTrack, trackMeta, typeFilter, selectedGenres, selectedStatuses, bpmMin, bpmMax]);

  // ── Filtered plays total ─────────────────────────────────────
  const filteredTotalPlays = useMemo(
    () => filteredByTrack.reduce((a, t) => a + t.plays, 0),
    [filteredByTrack],
  );

  // ── Activity chart ───────────────────────────────────────────
  const activityLine = useMemo(() => {
    if (filteredByDay.length === 0) return null;
    const vals = filteredByDay.map((d) => d.sales);
    const max = Math.max(1, ...vals);
    const w = 400; const h = 44;
    const step = w / Math.max(1, vals.length - 1);
    const pts = vals.map((v, i) => `${(i * step).toFixed(1)},${(h - (v / max) * (h - 4)).toFixed(1)}`).join(' ');
    return { pts, vals, max, w, h };
  }, [filteredByDay]);

  const maxPlays = useMemo(() => Math.max(1, ...filteredByTrack.map((t) => t.plays)), [filteredByTrack]);

  const isEmpty = !loading && !error && (totals?.plays ?? 0) === 0;

  const resetFilters = () => { setDatePreset('30d'); setTypeFilter('all'); setSelectedGenres(new Set()); setSelectedStatuses(new Set()); setBpmMin(''); setBpmMax(''); };

  return (
    <DashboardLayout>
      <PageContainer className="max-w-[1100px] pb-32">
        <PageHeader
          eyebrow="Dashboard"
          title="Analytics"
          description="Plays and track engagement."
          actions={
            <Link
              href="/sales"
              className="workspace-pill tap inline-flex min-h-9 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--text-readable)] transition-colors hover:border-[var(--border-hover)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            >
              Revenue & sales
              <span className="grid size-6 place-items-center rounded-full bg-white/[0.06]" aria-hidden="true">
                <ExternalLink size={10} />
              </span>
            </Link>
          }
        />

        {/* ── Filter bar ──────────────────────────────────────────── */}
        <div className="mb-5">
          {/* Date preset chips + filter toggle */}
          <div className="flex items-center gap-2 flex-wrap">
            {DATE_OPTIONS.map(({ value, label }) => (
              <button
                key={value}
                onClick={() => setDatePreset(value)}
                aria-pressed={datePreset === value}
                className={`workspace-pill px-3 py-1.5 rounded-full text-[11px] font-medium transition-colors ${
                  datePreset === value
                    ? 'bg-white/[0.14] text-white'
                    : 'bg-white/[0.04] border border-white/[0.06] text-white/60 hover:text-white hover:bg-white/[0.08]'
                }`}
              >{label}</button>
            ))}
            <button
              onClick={() => setShowFilters((v) => !v)}
              aria-expanded={showFilters}
              className={`workspace-pill ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium border transition-colors ${
                showFilters || hasActiveFilters
                  ? 'bg-white/15 border-white/40 text-white font-bold'
                  : 'bg-white/[0.04] border-white/[0.06] text-white/60 hover:text-white'
              }`}
            >
              <SlidersHorizontal size={12} />
              Filters
              {activeFilterCount > 0 && (
                <span className="w-4 h-4 rounded-full border border-white/20 text-white/70 text-[8px] font-bold flex items-center justify-center leading-none">{activeFilterCount}</span>
              )}
            </button>
          </div>

          {/* Expanded filter panel */}
          {showFilters && (
 <div className="mt-3 bg-white/[0.02] border border-white/10 rounded-xl p-4 space-y-4 ui-pop duration-200">

              {/* Genre — first-class */}
              <div>
                <p className="text-[9px] font-mono uppercase tracking-[0.2em] text-white/50 mb-2">Genre</p>
                <div className="flex flex-wrap gap-1.5">
                  {TAG_TAXONOMY.genre.map((g) => (
                    <button key={g} onClick={() => toggleGenre(g)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-all ${
                        selectedGenres.has(g) ? 'bg-white/[0.14] text-white border-white/30 font-bold' : 'border-white/10 text-white/60 hover:text-white hover:border-white/20'
                      }`}>{g}</button>
                  ))}
                </div>
              </div>

              {/* State — first-class */}
              <div>
                <p className="text-[9px] font-mono uppercase tracking-[0.2em] text-white/50 mb-2">State</p>
                <div className="flex flex-wrap gap-1.5">
                  {STATUS_OPTIONS.map(({ value, label, color }) => (
                    <button key={value} onClick={() => toggleStatus(value)}
                      className={`px-3 py-1 rounded-full text-[11px] font-medium border transition-all ${
                        selectedStatuses.has(value) ? color : 'bg-white/[0.04] border-white/10 text-white/60 hover:text-white hover:border-white/20'
                      }`}>{label}</button>
                  ))}
                </div>
              </div>

              {/* Advanced: type + BPM */}
              <div>
                <button onClick={() => setAdvancedOpen((v) => !v)} className="flex items-center gap-1.5 text-[9px] font-mono uppercase tracking-[0.2em] text-white/50 hover:text-white transition-colors">
                  {advancedOpen ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
                  Advanced (type, BPM)
                </button>
                {advancedOpen && (
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <p className="text-[9px] font-mono uppercase tracking-[0.2em] text-white/50 mb-2">Track type</p>
                      <div className="flex flex-wrap gap-1.5">
                        {TYPE_OPTIONS.map(({ value, label }) => (
                          <button key={value} onClick={() => setTypeFilter(value)}
                            className={`px-2.5 py-1 rounded-md text-[10px] font-medium border transition-colors ${typeFilter === value ? 'bg-white/[0.14] text-white border-white/30 font-bold' : 'border-white/10 text-white/60 hover:text-white hover:border-white/20'}`}
                          >{label}</button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="text-[9px] font-mono uppercase tracking-[0.2em] text-white/50 mb-2">BPM range</p>
                      <div className="flex items-center gap-2">
                        <Field
                          type="number"
                          label="Min BPM"
                          placeholder="min"
                          value={bpmMin}
                          onChange={(e) => setBpmMin(e.target.value)}
                          className="w-24"
                          inputClassName="min-h-9 py-1.5 text-[11px] tabular-nums"
                        />
                        <span className="text-white/40 text-[10px]">–</span>
                        <Field
                          type="number"
                          label="Max BPM"
                          placeholder="max"
                          value={bpmMax}
                          onChange={(e) => setBpmMax(e.target.value)}
                          className="w-24"
                          inputClassName="min-h-9 py-1.5 text-[11px] tabular-nums"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {hasActiveFilters && (
                <button onClick={resetFilters} className="flex items-center gap-1.5 text-[10px] font-mono text-white/60 hover:text-white transition-colors">
                  <X size={11} /> Reset all filters
                </button>
              )}
            </div>
          )}
        </div>

        {loading ? (
          <>
            <SkeletonStatStrip count={3} />
            <SkeletonList rows={8} />
          </>
        ) : error ? (
          <div className="rounded-2xl border border-neutral-500/20 bg-neutral-500/5 px-5 py-6 flex items-start gap-3">
            <AlertCircle size={16} className="text-neutral-400 shrink-0 mt-0.5" />
            <p className="text-[11px] text-neutral-300 font-medium">{error}</p>
          </div>
        ) : isEmpty ? (
          <EmptyState
            icon={<Radio size={28} aria-hidden="true" />}
            title="No plays yet"
            description="Once someone streams a beat via a share link or your store, plays appear here by track and by day."
            action={
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Link
                  href="/store-editor"
                  className="workspace-pill tap inline-flex min-h-9 items-center rounded-full border border-transparent bg-[var(--accent)] px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#090909] transition-colors hover:bg-[var(--accent-light)]"
                >
                  List tracks
                </Link>
                <Link
                  href="/contacts"
                  className="workspace-pill tap inline-flex min-h-9 items-center rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--text-readable)] transition-colors hover:border-[var(--border-hover)] hover:text-[var(--text-primary)]"
                >
                  Send a beat
                </Link>
              </div>
            }
            className="py-16"
          />
        ) : (
          <>
            {/* Engagement KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 lg:gap-5 mb-6">
              <EngagementCard label={`Total plays (${DATE_OPTIONS.find(d => d.value === datePreset)?.label ?? ''})`} value={String(filteredByTrack.length > 0 ? filteredTotalPlays : totals?.plays ?? 0)} icon={<Headphones size={14} />} accent="#FFFFFF" />
              <EngagementCard label="Tracks with plays" value={String(filteredByTrack.filter((t) => t.plays > 0).length)} icon={<Music size={14} />} accent="#FFFFFF" />
              <EngagementCard
                label="Avg plays / track"
                value={filteredByTrack.filter((t) => t.plays > 0).length > 0
                  ? (filteredByTrack.reduce((a, t) => a + t.plays, 0) / filteredByTrack.filter((t) => t.plays > 0).length).toFixed(1)
                  : '—'}
                icon={<TrendingUp size={14} />}
                accent="#dddddd"
              />
            </div>

            {/* Activity chart */}
            {activityLine && activityLine.vals.some(Boolean) && (
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-4 mb-5">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-[9px] font-mono uppercase tracking-[0.2em] text-white/50">Activity · {DATE_OPTIONS.find(d => d.value === datePreset)?.label}</p>
                  <p className="text-[9px] font-mono text-white/40">
                    {filteredByDay[0] ? fmtDate(filteredByDay[0].date) : ''} → today
                  </p>
                </div>
                <svg viewBox={`0 0 ${activityLine.w} ${activityLine.h}`} className="w-full" preserveAspectRatio="none" style={{ height: activityLine.h }}>
                  <defs>
                    <linearGradient id="engageGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.25" />
                      <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <polyline points={`0,${activityLine.h} ${activityLine.pts} ${activityLine.w},${activityLine.h}`} fill="url(#engageGrad)" stroke="none" />
                  <polyline points={activityLine.pts} fill="none" stroke="#FFFFFF" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
                </svg>
              </div>
            )}

            {/* Storefront funnel — visit → preview → cart → checkout → paid (last 30 days,
                independent of the play filters above). */}
            {funnel.some((s) => s.sessions > 0) && (
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-4 mb-5">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <TrendingUp size={12} className="text-white/60" />
                    <p className="text-[9px] font-mono uppercase tracking-[0.2em] text-white/60">Storefront funnel</p>
                  </div>
                  <p className="text-[9px] font-mono text-white/40">Last 30 days · by session</p>
                </div>
                <div className="space-y-2.5">
                  {funnel.map((s) => (
                    <div key={s.stage}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[11px] text-white/60">{FUNNEL_LABELS[s.stage] ?? s.stage}</span>
                        <span className="text-[10px] font-mono tabular-nums text-white/50">
                          {s.sessions.toLocaleString()}
                          {s.stage !== 'store_view' && (
                            <span className="text-white/40"> · {s.pctOfPrev}% from prev</span>
                          )}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#101010] overflow-hidden" role="presentation">
                        <div
                          className="h-full rounded-full bg-[var(--accent)]"
                          style={{ width: `${Math.max(s.pctOfTop, s.sessions > 0 ? 2 : 0)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-[9px] font-mono text-white/40">
                  Visit→paid conversion: {(() => {
                    const top = funnel.find((s) => s.stage === 'store_view')?.sessions ?? 0;
                    const paid = funnel.find((s) => s.stage === 'purchase')?.sessions ?? 0;
                    return top > 0 ? `${((paid / top) * 100).toFixed(1)}%` : '—';
                  })()}
                </p>
              </div>
            )}

            {/* Filter summary chips */}
            {hasActiveFilters && (
              <div className="flex items-center gap-2 mb-3 flex-wrap">
                <span className="text-[9px] font-mono text-white/50 uppercase tracking-wider">Active filters:</span>
                {datePreset !== '30d' && <Chip label={DATE_OPTIONS.find(d => d.value === datePreset)?.label ?? ''} onRemove={() => setDatePreset('30d')} />}
                {Array.from(selectedGenres).map((g) => <Chip key={g} label={g} onRemove={() => toggleGenre(g)} />)}
                {Array.from(selectedStatuses).map((s) => <Chip key={s} label={STATUS_OPTIONS.find(o => o.value === s)?.label ?? s} onRemove={() => toggleStatus(s)} />)}
                {typeFilter !== 'all' && <Chip label={TYPE_OPTIONS.find(t => t.value === typeFilter)?.label ?? ''} onRemove={() => setTypeFilter('all')} />}
                {(bpmMin !== '' || bpmMax !== '') && <Chip label={`${bpmMin || '?'}–${bpmMax || '?'} BPM`} onRemove={() => { setBpmMin(''); setBpmMax(''); }} />}
                <span className="text-[10px] font-mono text-white/50 ml-1">
                  Showing {filteredByTrack.length} / {byTrack.length} tracks
                </span>
              </div>
            )}

            {/* Top tracks leaderboard — plays only, no revenue */}
            {filteredByTrack.length > 0 ? (
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] mb-5 overflow-hidden">
                <div className="px-5 py-3 border-b border-white/10 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <BarChart3 size={12} className="text-white/60" />
                    <p className="text-[9px] font-mono uppercase tracking-[0.2em] text-white/60">Top tracks by plays</p>
                  </div>
                  <p className="text-[9px] font-mono text-white/40">{filteredByTrack.length} tracks</p>
                </div>
                <div className="divide-y divide-white/10">
                  {filteredByTrack.slice(0, 15).map((t, rank) => {
                    const meta = trackMeta.get(t.track_id);
                    return (
                      <div key={t.track_id} className="flex items-center gap-3 px-5 py-3 hover:bg-[#101010] transition-colors">
                        <span className="text-[10px] font-mono text-white/40 tabular-nums w-5 shrink-0">{rank + 1}</span>
                        {meta?.cover_url && (
                          <div className="relative size-10 shrink-0 overflow-hidden rounded-lg shadow-lg shadow-black/50">
                            <CoverImage src={meta.cover_url} alt="" sizes="40px" className="object-cover" />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between mb-1.5 gap-2">
                            <Link href={`/library/${t.track_id}`} className="font-mono text-[11px] font-semibold text-white truncate hover:text-white/80 transition-colors flex-1">
                              {t.title}
                            </Link>
                            <div className="flex items-center gap-3 shrink-0">
                              {meta?.bpm && <span className="hidden sm:inline text-[10px] font-mono text-white/60">{meta.bpm} BPM</span>}
                              {meta?.type && <span className="hidden sm:inline text-[10px] font-mono text-white/60 capitalize">{meta.type}</span>}
                              <span className="text-[11px] font-mono font-bold text-white tabular-nums">{t.plays} plays</span>
                            </div>
                          </div>
                          <div className="h-[3px] rounded-full bg-white/20 overflow-hidden">
                            <div className="h-full rounded-full bg-white/60 transition-all duration-500"
                              style={{ width: `${Math.max(2, (t.plays / maxPlays) * 100).toFixed(1)}%` }} />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <EmptyState
                icon={<Music size={20} aria-hidden="true" />}
                title="No matching tracks"
                description="No tracks match the current filters."
                className="mb-5 py-10"
              />
            )}

            {/* Share-link analytics (Task 6) — per-token engagement + source */}
            {byShareLink.length > 0 && (
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] mb-5 overflow-hidden">
                <div className="px-5 py-3 border-b border-white/10 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Link2 size={12} className="text-white/60" />
                    <p className="text-[9px] font-mono uppercase tracking-[0.2em] text-white/60">Share links</p>
                  </div>
                  <p className="text-[9px] font-mono text-white/40">{byShareLink.length} opened</p>
                </div>
                {/* Column headers */}
                <div className="hidden sm:flex items-center gap-3 px-5 py-2 border-b border-white/10 text-[8px] font-mono uppercase tracking-[0.18em] text-white/40">
                  <span className="flex-1">Link</span>
                  <span className="w-16 text-right">Plays</span>
                  <span className="w-20 text-right">Unique</span>
                  <span className="w-28 text-right">Source</span>
                </div>
                <div className="divide-y divide-white/10">
                  {byShareLink.slice(0, 20).map((s) => (
                    <div key={s.token} className="flex items-center gap-3 px-5 py-3 hover:bg-[#101010] transition-colors">
                      <div className="flex-1 min-w-0">
                        <a
                          href={`/share/${s.token}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] text-white hover:text-white/80 transition-colors font-mono truncate inline-flex items-center gap-1.5"
                          title={s.token}
                        >
                          /{s.token.slice(0, 12)}{s.token.length > 12 ? '…' : ''}
                          <ExternalLink size={9} className="text-white/50 shrink-0" />
                        </a>
                        <p className="text-[9px] font-mono text-white/50 mt-0.5">
                          {s.track_count} track{s.track_count === 1 ? '' : 's'}
                          {s.recipient_kind ? ` · ${s.recipient_kind}` : ''}
                        </p>
                      </div>
                      <span className="w-16 text-right text-[11px] font-mono font-bold text-white tabular-nums">{s.plays}</span>
                      <span className="w-20 text-right text-[11px] font-mono text-white/60 tabular-nums">{s.unique_opens}</span>
                      <span className="w-28 text-right text-[10px] font-mono text-white/60 truncate" title={s.top_source}>{s.top_source}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <p className="text-[9px] font-mono text-white/40 text-center mt-6">
              For revenue and order history → <Link href="/sales" className="text-white/60 hover:text-white underline underline-offset-2 transition-colors">Sales</Link>
            </p>
          </>
        )}
      </PageContainer>
    </DashboardLayout>
  );
}

function EngagementCard({ label, value, icon, accent }: { label: string; value: string; icon: React.ReactNode; accent: string }) {
  return (
    <Card className="rounded-xl px-4 py-4 lg:px-6 lg:py-5 last:col-span-2 sm:last:col-span-1">
      <div className="flex items-center gap-1.5 mb-1.5" style={{ color: accent }}>
        {icon}
        <span className="text-[10px] font-mono tracking-wide text-white/70 line-clamp-2">{label}</span>
      </div>
      <p className="text-[20px] lg:text-[28px] font-bold text-white tabular-nums leading-none">{value}</p>
    </Card>
  );
}

function Chip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 border border-white/30 text-[9px] font-mono text-white">
      {label}
      <button onClick={onRemove} aria-label={`Remove ${label} filter`} className="text-white/60 hover:text-white transition-colors ml-0.5">
        <X size={9} aria-hidden="true" />
      </button>
    </span>
  );
}
