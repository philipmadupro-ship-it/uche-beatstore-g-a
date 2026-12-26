'use client';

/**
 * /sales — Producer sales feed.
 *
 * Merges per-track `license_purchases` with project-bundle
 * `project_access_links` into one chronological list. The dashboard
 * surface where producers can actually see their incoming purchases.
 */

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import {
  Loader2, Receipt, Music, Layers, ExternalLink, Search,
  DollarSign, ShoppingBag, AlertCircle, Send, TrendingUp,
  ArrowUpRight, Tag, Crown, Download, Check, X,
} from '@/lib/ui/silverline';
import { toast } from '@/hooks/useToast';
import { SkeletonList } from '@/components/ui/Skeleton';
import { PageContainer, PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';

interface Sale {
  id: string;
  kind: 'track' | 'project';
  buyer_email: string;
  item_label: string;
  item_count: number;
  license_type: 'lease' | 'exclusive' | null;
  amount_usd: number | null;
  stripe_session_id: string | null;
  status: 'paid' | 'refunded' | 'disputed' | 'failed' | 'expired';
  download_unlocked: boolean | null;
  needs_stems_upload?: boolean;
  needs_refund_review?: boolean;
  created_at: string;
}

interface Totals {
  count: number;
  revenue_usd: number;
  track_count: number;
  project_count: number;
}

const FILTERS = ['All', 'Tracks', 'Projects'] as const;
type Filter = (typeof FILTERS)[number];
const STATUS_FILTERS = ['Any status', 'Paid', 'Needs stems', 'Needs refund review', 'Issues'] as const;
type StatusFilter = (typeof STATUS_FILTERS)[number];

interface Offer {
  id: string;
  track_id: string;
  track_title: string | null;
  buyer_email: string;
  offered_price_usd: number;
  message: string | null;
  status: 'pending' | 'accepted' | 'countered' | 'declined';
  created_at: string;
}

const OFFER_STATUS_STYLES: Record<Offer['status'], string> = {
  pending: 'text-black bg-white font-semibold shadow-md hover:bg-white/90 border-white/20',
  accepted: 'text-[#dddddd] bg-[#dddddd]/10 border-[#dddddd]/20',
  countered: 'text-neutral-400 bg-neutral-500/10 border-neutral-500/20',
  declined: 'text-white/80 bg-white/[0.04] border-white/[0.06]',
};

function fmtDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function fmtMoney(n: number | null): string {
  if (n == null) return '—';
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

const STATUS_STYLES: Record<Sale['status'], string> = {
  paid: 'text-[#dddddd] bg-[#dddddd]/10 border-[#dddddd]/20',
  refunded: 'text-white/80 bg-white/[0.04] border-white/[0.06]',
  disputed: 'text-neutral-400 bg-neutral-500/10 border-neutral-500/20',
  failed: 'text-neutral-400 bg-neutral-500/10 border-neutral-500/20',
  expired: 'text-white/80 bg-white/[0.04] border-white/[0.06]',
};

export default function SalesPage() {
  const [sales, setSales] = useState<Sale[]>([]);
  const [totals, setTotals] = useState<Totals | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('All');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('Any status');
  const [search, setSearch] = useState('');
  // Top-level view: completed sales vs. incoming offers.
  const [view, setView] = useState<'sales' | 'offers'>('sales');
  const [offers, setOffers] = useState<Offer[]>([]);
  // Mobile: only the 4 primary KPIs render until expanded.
  const [statsExpanded, setStatsExpanded] = useState(false);
  // Client-side pagination — keeps the list fast at any catalogue size.
  const PAGE_SIZE = 50;

  // Deep-link support for the Home action digest (?status=..., ?view=offers).
  // Reads window.location directly (rather than useSearchParams) so this page
  // doesn't need a Suspense boundary just for a one-time initial read.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const status = params.get('status');
    if (status && (STATUS_FILTERS as readonly string[]).includes(status)) {
      setStatusFilter(status as StatusFilter);
    }
    if (params.get('view') === 'offers') setView('offers');
  }, []);
  const [page, setPage] = useState(0);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/sales');
        if (!res.ok) {
          const j = await res.json().catch(() => ({}));
          throw new Error(j.error || `HTTP ${res.status}`);
        }
        const data = await res.json();
        setSales(data.sales ?? []);
        setTotals(data.totals ?? null);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to load sales');
      } finally {
        setLoading(false);
      }
    })();
    // Offers load independently (separate entity) so the sales view never blocks on them.
    fetch('/api/store/offer').then(r => r.ok ? r.json() : null).then(d => { if (d?.offers) setOffers(d.offers); }).catch(() => undefined);
  }, []);

  const pendingOffers = useMemo(() => offers.filter((o) => o.status === 'pending').length, [offers]);
  const updateOfferStatus = (id: string, status: Offer['status']) =>
    setOffers((prev) => prev.map((o) => (o.id === id ? { ...o, status } : o)));

  const visibleSales = useMemo(() => {
    return sales.filter((s) => {
      if (filter === 'Tracks' && s.kind !== 'track') return false;
      if (filter === 'Projects' && s.kind !== 'project') return false;
      if (statusFilter === 'Paid' && s.status !== 'paid') return false;
      if (statusFilter === 'Needs stems' && !s.needs_stems_upload) return false;
      if (statusFilter === 'Needs refund review' && !s.needs_refund_review) return false;
      if (statusFilter === 'Issues' && !['refunded', 'disputed', 'failed', 'expired'].includes(s.status)) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (
          !s.buyer_email.toLowerCase().includes(q) &&
          !s.item_label.toLowerCase().includes(q) &&
          !(s.stripe_session_id ?? '').toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [sales, filter, statusFilter, search]);

  // Snap back to page 1 whenever the visible set changes shape.
  useEffect(() => { setPage(0); }, [filter, statusFilter, search]);

  const pageCount = Math.max(1, Math.ceil(visibleSales.length / PAGE_SIZE));
  const pagedSales = useMemo(
    () => visibleSales.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE),
    [visibleSales, page],
  );

  // ── Derived KPIs ───────────────────────────────────────────────
  const kpis = useMemo(() => {
    const now = Date.now();
    const ms7  =  7 * 24 * 60 * 60 * 1000;
    const ms30 = 30 * 24 * 60 * 60 * 1000;
    const ms90 = 90 * 24 * 60 * 60 * 1000;
    const paid = sales.filter((s) => s.status === 'paid');
    const rev7  = paid.filter((s) => now - new Date(s.created_at).getTime() < ms7 ).reduce((a, s) => a + (s.amount_usd ?? 0), 0);
    const rev30 = paid.filter((s) => now - new Date(s.created_at).getTime() < ms30).reduce((a, s) => a + (s.amount_usd ?? 0), 0);
    const rev90 = paid.filter((s) => now - new Date(s.created_at).getTime() < ms90).reduce((a, s) => a + (s.amount_usd ?? 0), 0);
    const leases     = paid.filter((s) => s.license_type === 'lease').length;
    const exclusives = paid.filter((s) => s.license_type === 'exclusive').length;
    const avgSale    = paid.length > 0 ? paid.reduce((a, s) => a + (s.amount_usd ?? 0), 0) / paid.length : 0;
    // Top selling track by revenue
    const trackRevMap: Record<string, { label: string; rev: number; count: number }> = {};
    for (const s of paid) {
      if (s.item_label) {
        const k = s.item_label;
        trackRevMap[k] = { label: k, rev: (trackRevMap[k]?.rev ?? 0) + (s.amount_usd ?? 0), count: (trackRevMap[k]?.count ?? 0) + 1 };
      }
    }
    const topTrack = Object.values(trackRevMap).sort((a, b) => b.rev - a.rev)[0] ?? null;
    return { rev7, rev30, rev90, leases, exclusives, avgSale, topTrack };
  }, [sales]);

  // ── Revenue sparkline (last 30 days by day) ────────────────────
  const sparkline = useMemo(() => {
    const paid = sales.filter((s) => s.status === 'paid');
    const map: Record<string, number> = {};
    for (let i = 29; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      map[d.toISOString().slice(0, 10)] = 0;
    }
    for (const s of paid) {
      const d = new Date(s.created_at).toISOString().slice(0, 10);
      if (d in map) map[d] = (map[d] ?? 0) + (s.amount_usd ?? 0);
    }
    const vals = Object.values(map);
    const max = Math.max(1, ...vals);
    const w = 400; const h = 52;
    const step = w / Math.max(1, vals.length - 1);
    const pts = vals.map((v, i) => `${(i * step).toFixed(1)},${(h - (v / max) * (h - 4)).toFixed(1)}`).join(' ');
    return { pts, vals, max };
  }, [sales]);

  return (
    <DashboardLayout>
      <PageContainer className="max-w-[1100px] pb-32">
        <PageHeader
          eyebrow="Dashboard"
          title="Sales"
          description="Revenue, orders, and license breakdown."
          meta={totals ? `${totals.count} order${totals.count === 1 ? '' : 's'}` : undefined}
          actions={
            <div className="flex flex-wrap items-center gap-2 sm:justify-end">
              <Button
                onClick={() => {
                  const rows = [
                    ['Date', 'Type', 'Item', 'Buyer', 'Amount (USD)', 'License', 'Status'],
                    ...visibleSales.map((s) => [
                      new Date(s.created_at).toISOString().slice(0, 10),
                      s.kind,
                      s.item_label,
                      s.buyer_email,
                      s.amount_usd != null ? s.amount_usd.toFixed(2) : '',
                      s.license_type ?? '',
                      s.status,
                    ]),
                  ];
                  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
                  const blob = new Blob([csv], { type: 'text/csv' });
                  const a = document.createElement('a');
                  a.href = URL.createObjectURL(blob);
                  a.download = `sales-${new Date().toISOString().slice(0, 10)}.csv`;
                  a.click();
                  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
                }}
                variant="secondary"
                size="sm"
                leadingIcon={<Download size={11} aria-hidden="true" />}
                className="workspace-pill"
                title="Export visible sales as CSV"
              >
                Export CSV
              </Button>
              <Link
                href="/analytics"
                className="workspace-pill ctl-tap [--tap-y:4px] inline-flex h-9 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg-card)] px-3 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--text-readable)] transition-colors hover:border-[var(--border-hover)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              >
                Plays
                <span className="grid size-5 place-items-center rounded-full bg-white/[0.06]" aria-hidden="true">
                  <ExternalLink size={10} />
                </span>
              </Link>
            </div>
          }
        />

        {/* ── KPI strip — 4 primary on mobile (+expander), all 8 from sm ── */}
        {totals && (
          <div className="mb-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2">
              <KpiCard label="All time" value={fmtMoney(totals.revenue_usd)} icon={<DollarSign size={13} />} accent="#dddddd" />
              <KpiCard label="Last 30d" value={fmtMoney(kpis.rev30)} icon={<TrendingUp size={13} />} accent='#FFFFFF' />
              <KpiCard label="Orders" value={String(totals.count)} icon={<ShoppingBag size={13} />} accent='rgba(255,255,255,0.8)' />
              <KpiCard label="Avg sale" value={totals.count > 0 ? fmtMoney(kpis.avgSale) : '—'} icon={<Tag size={13} />} accent='rgba(255,255,255,0.8)' />
              <KpiCard label="Last 90d" value={fmtMoney(kpis.rev90)} icon={<TrendingUp size={13} />} accent='#FFFFFF' className={statsExpanded ? '' : 'hidden sm:block'} />
              <KpiCard label="Last 7d" value={fmtMoney(kpis.rev7)} icon={<ArrowUpRight size={13} />} accent='#FFFFFF' className={statsExpanded ? '' : 'hidden sm:block'} />
              <KpiCard label="Leases" value={String(kpis.leases)} icon={<Tag size={13} />} accent='rgba(255,255,255,0.8)' className={statsExpanded ? '' : 'hidden sm:block'} />
              <KpiCard label="Exclusives" value={String(kpis.exclusives)} icon={<Crown size={13} />} accent="#bbbbbb" className={statsExpanded ? '' : 'hidden sm:block'} />
            </div>
            <button
              type="button"
              onClick={() => setStatsExpanded((v) => !v)}
              className="mt-2 w-full rounded-full border border-white/10 bg-white/[0.04] py-1.5 text-micro text-white/60 transition-colors hover:text-white sm:hidden"
            >
              {statsExpanded ? 'Fewer stats' : 'More stats'}
            </button>
          </div>
        )}

        {/* ── Sparkline + top track ────────────────────────────────── */}
        {sales.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-5">
            {/* Revenue chart */}
            <div className="sm:col-span-2 rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-4">
              <p className="text-[9px] font-mono uppercase tracking-[0.2em] text-white/40 mb-3">Revenue · last 30 days</p>
              <svg viewBox={`0 0 400 52`} className="w-full" preserveAspectRatio="none" style={{ height: 52 }}>
                <defs>
                  <linearGradient id="sparkGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#dddddd" stopOpacity="0.3" />
                    <stop offset="100%" stopColor="#dddddd" stopOpacity="0" />
                  </linearGradient>
                </defs>
                {/* Fill area */}
                <polyline
                  points={`0,52 ${sparkline.pts} 400,52`}
                  fill="url(#sparkGrad)"
                  stroke="none"
                />
                {/* Line */}
                <polyline
                  points={sparkline.pts}
                  fill="none"
                  stroke="#dddddd"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              </svg>
              <p className="text-[9px] font-mono text-white/30 mt-2">
                {sparkline.vals.filter(Boolean).length} days with sales
              </p>
            </div>
            {/* Top track */}
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-4 flex flex-col justify-between">
              <p className="text-[9px] font-mono uppercase tracking-[0.2em] text-white/40 mb-3">Top seller</p>
              {kpis.topTrack ? (
                <>
                  <div className="flex items-center gap-2 mt-1">
                    <Crown size={16} className="text-white shrink-0" />
                    <p className="text-[13px] font-semibold text-white truncate leading-snug">{kpis.topTrack.label}</p>
                  </div>
                  <p className="text-[20px] font-bold text-white tabular-nums mt-2">{fmtMoney(kpis.topTrack.rev)}</p>
                  <p className="text-[9px] font-mono text-white/40">from track licenses</p>
                </>
              ) : (
                <p className="text-[11px] text-white/40">No track sales yet</p>
              )}
            </div>
          </div>
        )}

        {/* View switch — Sales vs. Offers */}
        <div className="flex items-center gap-2 mb-4">
          <button
            type="button"
            onClick={() => setView('sales')}
            className={`px-4 py-1.5 rounded-full text-[10px] font-mono uppercase tracking-wider border transition-colors ${
              view === 'sales' ? 'bg-white/[0.14] text-white border-white/30' : 'bg-white/[0.04] border-white/10 text-white/60 hover:text-white hover:border-white/20'
            }`}
          >Sales</button>
          <button
            type="button"
            onClick={() => setView('offers')}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-[10px] font-mono uppercase tracking-wider border transition-colors ${
              view === 'offers' ? 'bg-white/[0.14] text-white border-white/30' : 'bg-white/[0.04] border-white/10 text-white/60 hover:text-white hover:border-white/20'
            }`}
          >
            Offers
            {pendingOffers > 0 && (
              <span className={`w-4 h-4 rounded-full text-[8px] font-bold flex items-center justify-center leading-none ${view === 'offers' ? 'border border-white/30 text-white' : 'border border-white/20 text-white/70'}`}>{pendingOffers}</span>
            )}
          </button>
        </div>

        {view === 'sales' && (
        <>
        {/* Filters */}
        <div className="mb-4 rounded-2xl border border-white/10 bg-white/[0.02] p-2.5">
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
            <div className="relative min-w-0 flex-1">
              <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search buyer, item, session…"
                className="w-full rounded-full border border-white/10 bg-[#090909] py-2 pl-8 pr-3 text-[11px] text-white transition-colors placeholder:text-white/30 focus:border-white/50 focus:outline-none"
              />
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1 lg:pb-0">
              <div className="flex shrink-0 rounded-full border border-white/10 bg-[#090909] p-1">
                {FILTERS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFilter(f)}
                    className={`rounded-full px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider transition-colors ${
                      filter === f
                        ? 'bg-white/10 text-white'
                        : 'text-white/60 hover:text-white'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <div className="flex shrink-0 rounded-full border border-white/10 bg-[#090909] p-1">
                {STATUS_FILTERS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setStatusFilter(f)}
                    className={`rounded-full px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider transition-colors ${
                      statusFilter === f
                        ? 'bg-white/10 text-white'
                        : 'text-white/60 hover:text-white'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="mt-2 flex items-center justify-between gap-3 px-1">
            <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-white/30">
              {visibleSales.length} shown
              {visibleSales.length !== sales.length && ` · ${sales.length} total`}
            </p>
            {(filter !== 'All' || statusFilter !== 'Any status' || search.trim()) && (
              <button
                type="button"
                onClick={() => { setFilter('All'); setStatusFilter('Any status'); setSearch(''); }}
                className="text-[10px] font-mono uppercase tracking-[0.16em] text-white/60 transition-colors hover:text-white"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Body */}
        {loading ? (
          <SkeletonList rows={8} />
        ) : error ? (
          <div className="rounded-2xl border border-neutral-500/20 bg-neutral-500/5 px-5 py-6 flex items-start gap-3">
            <AlertCircle size={16} className="text-neutral-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-[11px] text-neutral-300 font-medium">Could not load sales</p>
              <p className="text-[10px] text-white/80 mt-1 font-mono">{error}</p>
            </div>
          </div>
        ) : visibleSales.length === 0 ? (
          <EmptyState
            icon={<Receipt size={28} aria-hidden="true" />}
            title={sales.length === 0 ? 'No sales yet' : 'No matching sales'}
            description={sales.length === 0
              ? 'Once a buyer completes checkout this is where they show up.'
              : 'Try clearing the search or switching filters.'}
            action={sales.length === 0 ? (
              <Link
                href="/store-editor"
                className="tap inline-flex min-h-9 items-center gap-2 rounded-full border border-transparent bg-[var(--accent)] px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#090909] transition-colors hover:bg-[var(--accent-light)]"
              >
                Open store editor
                <ExternalLink size={11} aria-hidden="true" />
              </Link>
            ) : undefined}
            className="border-dashed py-16"
          />
        ) : (
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04]">
            {/* Header row (desktop only) */}
            <div className="hidden md:grid grid-cols-[110px_80px_1fr_1.2fr_90px_100px_24px] gap-3 px-5 py-3 border-b border-white/10 text-[9px] font-mono uppercase tracking-[0.2em] text-white/40">
              <span>Date</span>
              <span>Type</span>
              <span>Item</span>
              <span>Buyer</span>
              <span className="text-right">Amount</span>
              <span>Status</span>
              <span />
            </div>
            <div className="space-y-1.5 p-2">
              {pagedSales.map((s) => (
                <SaleRow key={`${s.kind}:${s.id}`} sale={s} />
              ))}
            </div>
            {pageCount > 1 && (
              <div className="flex items-center justify-between border-t border-white/10 px-5 py-3">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  disabled={page === 0}
                  className="rounded-full border border-white/10 bg-white/[0.02] px-3 py-1.5 text-micro text-white/60 transition-colors hover:text-white disabled:opacity-30"
                >
                  Previous
                </button>
                <span className="text-[10px] font-mono text-white/30 tabular-nums">
                  {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, visibleSales.length)} of {visibleSales.length}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
                  disabled={page >= pageCount - 1}
                  className="rounded-full border border-white/10 bg-white/[0.02] px-3 py-1.5 text-micro text-white/60 transition-colors hover:text-white disabled:opacity-30"
                >
                  Next
                </button>
              </div>
            )}
          </div>
        )}
        </>
        )}

        {view === 'offers' && (
          offers.length === 0 ? (
            <EmptyState
              icon={<Tag size={28} aria-hidden="true" />}
              title="No offers yet"
              description="When a buyer makes an offer on an exclusive beat, it shows up here to accept, counter, or decline."
              className="border-dashed py-16"
            />
          ) : (
            <div className="space-y-2.5">
              {offers.map((o) => (
                <OfferRow key={o.id} offer={o} onStatusChange={updateOfferStatus} />
              ))}
            </div>
          )
        )}
      </PageContainer>
    </DashboardLayout>
  );
}

function OfferRow({ offer, onStatusChange }: { offer: Offer; onStatusChange: (id: string, status: Offer['status']) => void }) {
  const [busy, setBusy] = useState<null | 'accept' | 'decline' | 'counter'>(null);
  const [counterOpen, setCounterOpen] = useState(false);
  const [counterPrice, setCounterPrice] = useState('');

  const respond = async (action: 'accept' | 'decline' | 'counter') => {
    if (busy) return;
    if (action === 'counter') {
      const price = Number.parseFloat(counterPrice);
      if (!Number.isFinite(price) || price <= 0) { toast.error('Enter a counter price'); return; }
    }
    setBusy(action);
    try {
      const res = await fetch(`/api/store/offer/${offer.id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...(action === 'counter' ? { counter_price_usd: Number.parseFloat(counterPrice) } : {}) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      onStatusChange(offer.id, data.status);
      setCounterOpen(false);
      toast.success(
        action === 'accept'
          ? (data.payment_url ? 'Offer accepted — payment link emailed to buyer' : 'Offer accepted — buyer notified')
          : action === 'counter' ? 'Counter sent to buyer' : 'Offer declined',
      );
    } catch (err: unknown) {
      toast.error('Could not respond', err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setBusy(null);
    }
  };

  const isPending = offer.status === 'pending';

  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 sm:px-5 py-4">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 mb-1">
            <Tag size={12} className="text-white shrink-0" />
            <p className="text-[13px] font-semibold text-white truncate">{offer.track_title || 'Untitled'}</p>
            <span className={`inline-flex items-center px-2 py-0.5 rounded text-[8px] font-mono uppercase tracking-wider border shrink-0 ${OFFER_STATUS_STYLES[offer.status]}`}>{offer.status}</span>
          </div>
          <p className="text-[11px] text-white/80 truncate" title={offer.buyer_email}>{offer.buyer_email} · {fmtDate(offer.created_at)}</p>
          {offer.message && <p className="text-[11px] text-white/60 mt-1.5 italic">“{offer.message}”</p>}
        </div>
        <div className="text-right shrink-0">
          <p className="text-[9px] font-mono uppercase tracking-wider text-white/40">Offer</p>
          <p className="text-[20px] font-bold text-white tabular-nums leading-none">{fmtMoney(offer.offered_price_usd)}</p>
        </div>
      </div>

      {isPending && (
        <div className="flex items-center gap-2 mt-3 pt-3 border-t border-white/10 flex-wrap">
          <button onClick={() => respond('accept')} disabled={!!busy}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#dddddd]/15 border border-[#dddddd]/30 text-[#dddddd] hover:bg-[#dddddd]/25 transition-colors disabled:opacity-40">
            {busy === 'accept' ? <Loader2 size={11} className="animate-spin" /> : <Check size={11} />}Accept
          </button>
          {!counterOpen ? (
            <button onClick={() => setCounterOpen(true)} disabled={!!busy}
              className="px-3 py-1.5 rounded-full text-[10px] font-medium uppercase tracking-wider border border-white/20 text-white/80 hover:text-white hover:border-white/30 transition-colors disabled:opacity-40">
              Counter
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-white/60 text-[11px]">$</span>
                <input type="number" min="1" value={counterPrice} onChange={(e) => setCounterPrice(e.target.value)} placeholder="price" autoFocus
                  className="w-24 bg-[#090909] border border-white/10 rounded-full pl-6 pr-2 py-1.5 text-[11px] text-white placeholder:text-white/30 focus:outline-none focus:border-white/20 tabular-nums" />
              </div>
              <button onClick={() => respond('counter')} disabled={!!busy}
                className="flex items-center gap-1 px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white text-black hover:bg-white/90 transition-colors disabled:opacity-40">
                {busy === 'counter' ? <Loader2 size={11} className="animate-spin" /> : <Send size={11} />}Send
              </button>
              <button onClick={() => { setCounterOpen(false); setCounterPrice(''); }} className="text-white/40 hover:text-white"><X size={13} /></button>
            </div>
          )}
          <button onClick={() => respond('decline')} disabled={!!busy}
            className="ml-auto px-3 py-1.5 rounded-full text-[10px] font-medium uppercase tracking-wider border border-white/10 text-white/40 hover:text-neutral-300 hover:border-neutral-900/40 transition-colors disabled:opacity-40">
            {busy === 'decline' ? <Loader2 size={11} className="animate-spin" /> : 'Decline'}
          </button>
        </div>
      )}
    </div>
  );
}

function KpiCard({ label, value, icon, accent = 'rgba(255,255,255,0.8)', className = '' }: { label: string; value: string; icon: React.ReactNode; accent?: string; className?: string }) {
  return (
    <Card className={`rounded-xl px-4 py-3 ${className}`}>
      <div className="flex items-center gap-1.5 mb-1.5" style={{ color: accent }}>
        {icon}
        <span className="text-[9px] font-mono uppercase tracking-[0.2em] text-white/40">{label}</span>
      </div>
      <p className="text-[20px] font-bold text-white tabular-nums leading-none">{value}</p>
    </Card>
  );
}

function SaleRow({ sale }: { sale: Sale }) {
  const Icon = sale.kind === 'project' ? Layers : Music;
  const stripeUrl = sale.stripe_session_id
    ? `https://dashboard.stripe.com/payments/${sale.stripe_session_id}`
    : null;
  const [resending, setResending] = useState(false);
  const [delivering, setDelivering] = useState(false);
  const [delivered, setDelivered] = useState(false);
  const [resolvingRefundReview, setResolvingRefundReview] = useState(false);
  const [refundReviewResolved, setRefundReviewResolved] = useState(false);

  const handleDeliverStems = async () => {
    if (delivering) return;
    setDelivering(true);
    try {
      const res = await fetch('/api/sales/deliver-stems', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ purchase_id: sale.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      setDelivered(true);
      toast.success('Stems delivered', `${sale.buyer_email} was emailed the download link.`);
    } catch (err: unknown) {
      toast.error('Could not deliver', err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setDelivering(false);
    }
  };
  const handleResolveRefundReview = async () => {
    if (resolvingRefundReview) return;
    setResolvingRefundReview(true);
    try {
      const res = await fetch('/api/sales/resolve-refund-review', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ purchase_id: sale.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      setRefundReviewResolved(true);
      toast.success('Marked reviewed');
    } catch (err: unknown) {
      toast.error('Could not update', err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setResolvingRefundReview(false);
    }
  };
  const handleResend = async () => {
    if (resending) return;
    setResending(true);
    try {
      const res = await fetch('/api/sales/resend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: sale.id, kind: sale.kind }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      toast.success('Delivery email resent', `Sent to ${sale.buyer_email}`);
    } catch (err: unknown) {
      toast.error('Resend failed', err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setResending(false);
    }
  };

  const statusBadges = (
    <>
      {sale.needs_stems_upload && !delivered && (
        <span className="shrink-0 inline-flex items-center gap-1.5">
          <span
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-mono uppercase tracking-[0.15em] bg-neutral-500/15 border border-neutral-500/35 text-neutral-300"
            title="Buyer paid for exclusive — upload stems then deliver"
          >
            Awaiting stems
          </span>
          <button
            onClick={handleDeliverStems}
            disabled={delivering}
            title="Email the buyer that their stems are ready"
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-mono uppercase tracking-[0.15em] bg-[#dddddd]/15 border border-[#dddddd]/30 text-[#dddddd] hover:bg-[#dddddd]/25 transition-colors disabled:opacity-40"
          >
            {delivering ? <Loader2 size={9} className="animate-spin" /> : <Send size={9} />}
            Deliver
          </button>
        </span>
      )}
      {delivered && (
        <span className="shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-mono uppercase tracking-[0.15em] bg-[#dddddd]/15 border border-[#dddddd]/30 text-[#dddddd]">
          <Check size={9} /> Delivered
        </span>
      )}
      {sale.needs_refund_review && !refundReviewResolved && (
        <span className="shrink-0 inline-flex items-center gap-1.5">
          <span
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-mono uppercase tracking-[0.15em] bg-neutral-500/15 border border-neutral-500/35 text-neutral-400"
            title="This exclusive was already sold to someone else when this payment landed — refund the buyer via Stripe. Their downloads are on hold until then."
          >
            Needs refund review
          </span>
          <button
            onClick={handleResolveRefundReview}
            disabled={resolvingRefundReview}
            title="Mark reviewed once you've refunded the buyer"
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-mono uppercase tracking-[0.15em] bg-white/[0.06] border border-white/10 text-white/70 hover:bg-white/[0.10] hover:text-white transition-colors disabled:opacity-40"
          >
            {resolvingRefundReview ? <Loader2 size={9} className="animate-spin" /> : <Check size={9} />}
            Mark reviewed
          </button>
        </span>
      )}
    </>
  );

  const actions = (
    <>
      <button
        type="button"
        onClick={handleResend}
        disabled={resending || sale.status !== 'paid'}
        className="tap text-white/30 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
        title={sale.status !== 'paid' ? `Cannot resend (${sale.status})` : `Resend delivery email to ${sale.buyer_email}`}
        aria-label="Resend delivery email"
      >
        {resending ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />}
      </button>
      {stripeUrl && (
        <a
          href={stripeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="tap text-white/30 hover:text-white transition-colors"
          title="Open in Stripe Dashboard"
        >
          <ExternalLink size={12} />
        </a>
      )}
    </>
  );

  return (
    <>
      {/* Desktop: table grid row */}
      <div className="hidden rounded-xl bg-white/[0.02] md:grid md:grid-cols-[110px_80px_1fr_1.2fr_90px_100px_24px] gap-3 px-3.5 py-3 transition-colors hover:bg-[#101010]">
        <span className="text-[11px] font-mono text-white/80 tabular-nums">{fmtDate(sale.created_at)}</span>

        <span className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-white/60">
          <Icon size={11} className="text-white/40" />
          {sale.kind}
        </span>

        <div className="min-w-0">
          <p className="text-[11px] text-white truncate flex items-center gap-2">
            <span className="truncate">{sale.item_label}</span>
            {statusBadges}
          </p>
          {sale.license_type && (
            <p className="text-[9px] font-mono text-white/40 uppercase tracking-wider mt-0.5">
              {sale.license_type}
            </p>
          )}
        </div>

        <span className="text-[11px] text-white/80 truncate" title={sale.buyer_email}>
          {sale.buyer_email}
        </span>

        <span className="text-[11px] font-mono font-bold text-white tabular-nums text-right">
          {fmtMoney(sale.amount_usd)}
        </span>

        <span className={`inline-flex items-center justify-center px-2 py-0.5 rounded text-[8px] font-mono uppercase tracking-wider border self-center ${STATUS_STYLES[sale.status]}`}>
          {sale.status}
        </span>

        <div className="flex items-center justify-end gap-1.5">{actions}</div>
      </div>

      {/* Mobile: stacked card — item + amount lead, metadata quiet below */}
      <div className="flex flex-col gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-3.5 py-3.5 md:hidden">
        <div className="flex items-start justify-between gap-3">
          <p className="min-w-0 flex-1 text-[13px] font-semibold leading-snug text-white line-clamp-2">{sale.item_label}</p>
          <span className="shrink-0 text-[14px] font-mono font-bold text-white tabular-nums">{fmtMoney(sale.amount_usd)}</span>
        </div>
        <p className="truncate text-meta" title={sale.buyer_email}>
          {sale.buyer_email}
          <span className="text-white/30"> · </span>
          <span className="font-mono tabular-nums">{fmtDate(sale.created_at)}</span>
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex items-center px-2 py-0.5 rounded text-[8px] font-mono uppercase tracking-wider border ${STATUS_STYLES[sale.status]}`}>
            {sale.status}
          </span>
          <span className="inline-flex items-center gap-1 text-[9px] font-mono uppercase tracking-wider text-white/40">
            <Icon size={10} />
            {sale.kind}{sale.license_type ? ` · ${sale.license_type}` : ''}
          </span>
          {statusBadges}
          <span className="ml-auto flex min-h-8 items-center gap-2.5 rounded-full border border-white/10 bg-[#090909] px-2.5">{actions}</span>
        </div>
      </div>
    </>
  );
}
