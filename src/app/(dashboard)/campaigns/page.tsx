'use client';

import { useEffect, useMemo, useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Megaphone, Plus, Loader2, ChevronRight, Search, Users, CheckCircle2 } from '@/lib/ui/silverline';
import { toast } from '@/hooks/useToast';
import Link from 'next/link';
import { PageContainer, PageHeader } from '@/components/layout/PageHeader';
import styles from './CampaignTable.module.css';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Field } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';

/**
 * /campaigns — outreach batches dashboard.
 *
 * Each campaign groups a set of beat_sends so the producer can ask
 * "how did the March drill push convert?" instead of staring at a
 * flat send log. The list view shows per-campaign stats (total
 * targets, placed, pass, pending) and a create modal lets the user
 * spin up a new one.
 *
 * Wiring sends into a campaign happens elsewhere — the SendBeatModal
 * will eventually grow a "Tag this batch as part of…" selector. For
 * now this page is the index: see your campaigns, create new ones,
 * eyeball the funnel.
 */

interface CampaignStats {
  total: number;
  placed: number;
  pass: number;
  pending: number;
}

interface Campaign {
  id: string;
  name: string;
  description: string | null;
  nudge_after_days: number | null;
  started_at: string | null;
  ended_at: string | null;
  created_at: string;
  updated_at: string;
  stats: CampaignStats;
}

const CAMPAIGN_FILTERS = ['All', 'Active', 'Has wins', 'Needs targets'] as const;
type CampaignFilter = (typeof CAMPAIGN_FILTERS)[number];

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<CampaignFilter>('All');

  const load = async () => {
    try {
      const res = await fetch('/api/campaigns');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setCampaigns(data.campaigns ?? []);
    } catch (err) {
      console.error('Load campaigns failed:', err);
      toast.error('Couldn’t load campaigns', err instanceof Error ? err.message : 'Network error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const campaignSummary = useMemo(() => {
    return campaigns.reduce(
      (acc, c) => {
        acc.targets += c.stats.total;
        acc.placed += c.stats.placed;
        if (c.stats.total === 0) acc.empty += 1;
        if (c.stats.pending > 0) acc.active += 1;
        return acc;
      },
      { targets: 0, placed: 0, empty: 0, active: 0 },
    );
  }, [campaigns]);

  const visibleCampaigns = useMemo(() => {
    const q = search.trim().toLowerCase();
    return campaigns.filter((c) => {
      if (filter === 'Active' && c.stats.pending === 0) return false;
      if (filter === 'Has wins' && c.stats.placed === 0) return false;
      if (filter === 'Needs targets' && c.stats.total > 0) return false;
      if (q && !c.name.toLowerCase().includes(q) && !(c.description ?? '').toLowerCase().includes(q)) return false;
      return true;
    });
  }, [campaigns, filter, search]);

  return (
    <DashboardLayout>
      <PageContainer>
        <PageHeader
          eyebrow="CRM"
          title="Campaigns"
          description="Track who received your beats and which sends led to placements."
          meta={`${campaigns.length} campaign${campaigns.length === 1 ? '' : 's'}`}
          actions={
            <Button
              className="workspace-pill"
              onClick={() => setShowCreate(true)}
              variant="primary"
              leadingIcon={<Plus size={13} aria-hidden="true" />}
            >
              New campaign
            </Button>
          }
        />

        {!loading && campaigns.length > 0 && (
          <>
            <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <CampaignMetric label="Campaigns" value={campaigns.length} icon={<Megaphone size={13} />} />
              <CampaignMetric label="Targets" value={campaignSummary.targets} icon={<Users size={13} />} />
              <CampaignMetric label="Placed" value={campaignSummary.placed} icon={<CheckCircle2 size={13} />} tone="good" />
              <CampaignMetric label="Need targets" value={campaignSummary.empty} icon={<Plus size={13} />} tone="warm" />
            </div>

            <div className="mb-5 rounded-2xl border border-white/10 bg-white/[0.02] p-2.5">
              <div className="flex flex-col gap-2 md:flex-row md:items-center">
                <div className="relative min-w-0 flex-1">
                  <Search size={12} className="z-10 pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search campaigns…"
                    className="workspace-field w-full rounded-full border border-white/10 bg-white/[0.025] backdrop-blur-md py-2 pl-8 pr-3 text-base sm:text-xs text-white transition-colors placeholder:text-white/40 focus:border-white/60 focus:outline-none"
                  />
                </div>
                <div className="flex overflow-x-auto rounded-full border border-white/10 bg-white/[0.025] backdrop-blur-md p-1">
                  {CAMPAIGN_FILTERS.map((f) => (
                    <button
                      key={f}
                      aria-pressed={filter === f}
                      type="button"
                      onClick={() => setFilter(f)}
                      className={`shrink-0 rounded-full px-3 py-2 text-xs font-medium transition-colors ${
                        filter === f ? 'bg-white/15 text-white font-bold' : 'text-white/60 hover:text-white'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-2 flex items-center justify-between px-1">
                <p className="text-[10px] font-mono tracking-normal text-white/30">
                  {visibleCampaigns.length} shown
                  {visibleCampaigns.length !== campaigns.length && ` · ${campaigns.length} total`}
                </p>
                {(search.trim() || filter !== 'All') && (
                  <button
                    type="button"
                    onClick={() => { setSearch(''); setFilter('All'); }}
                    className="text-[10px] font-mono tracking-normal text-white/60 transition-colors hover:text-white"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          </>
        )}

        {/* Body */}
        {loading ? (
          <div className="flex items-center justify-center py-32 text-white/60">
            <Loader2 size={18} className="animate-spin" />
          </div>
        ) : campaigns.length === 0 ? (
          <EmptyState
            icon={<Megaphone size={24} aria-hidden="true" />}
            title="No campaigns yet"
            description="Group beat sends into named batches so you can track how each push converts."
            action={
              <Button
                className="workspace-pill"
                onClick={() => setShowCreate(true)}
                variant="primary"
                leadingIcon={<Plus size={13} aria-hidden="true" />}
              >
                Create campaign
              </Button>
            }
            className="border-dashed py-32"
          />
        ) : visibleCampaigns.length === 0 ? (
          <EmptyState
            icon={<Search size={24} aria-hidden="true" />}
            title="No matching campaigns"
            description="Clear the search or switch filters to see the rest of your outreach batches."
            className="border-dashed py-24"
          />
        ) : (
          <div className={styles.frame}>
            <table className={styles.table} aria-label="Campaigns">
              <thead>
                <tr>
                  {['Campaign', 'Targets', 'Pending', 'Placed', 'Pass', 'Placement'].map(label => (
                    <th key={label} scope="col">{label}</th>
                  ))}
                  <th scope="col"><span className="sr-only">Open</span></th>
                </tr>
              </thead>
              <tbody>
                {visibleCampaigns.map(({ id, name, created_at, description, nudge_after_days, stats }) => (
                  <tr key={id}>
                    <td>
                      <Link href={`/campaigns/${id}`} title={`Open ${name}`}>{name}</Link>
                      {description && <p className="mt-1 line-clamp-2 break-words text-xs text-white/65">{description}</p>}
                      <p className="mt-1 text-[11px] text-white/60">
                        {new Date(created_at).toLocaleDateString()}
                        {nudge_after_days != null && ` · Nudge after ${nudge_after_days}d`}
                      </p>
                      <div className={styles.summary}>
                        <p className="mt-1 text-[11px] text-white/70">{stats.total} targets · {stats.pending} pending · {stats.placed} placed · {stats.pass} pass</p>
                      </div>
                    </td>
                    <td>{stats.total}</td>
                    <td>{stats.pending}</td>
                    <td className={stats.placed ? 'text-white font-semibold' : undefined}>{stats.placed}</td>
                    <td>{stats.pass}</td>
                    <td>
                      {stats.total ? (
                        <>
                          {Math.round(stats.placed * 100 / stats.total)}%
                          <span className={styles.rate} aria-hidden>
                            <span style={{ width: `${stats.placed * 100 / stats.total}%` }} />
                          </span>
                        </>
                      ) : '—'}
                    </td>
                    <td><ChevronRight size={15} className="mx-auto text-white/55" aria-hidden /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </PageContainer>

      {showCreate && (
        <CreateCampaignModal
          onClose={() => setShowCreate(false)}
          onCreated={(c) => {
            // Prepend so the new campaign lands at the top of the
            // recency-sorted grid without a full refetch.
            setCampaigns((prev) => [{ ...c, stats: { total: 0, placed: 0, pass: 0, pending: 0 } }, ...prev]);
            setShowCreate(false);
          }}
          busy={creating}
          setBusy={setCreating}
        />
      )}
    </DashboardLayout>
  );
}

function CampaignMetric({
  label,
  value,
  icon,
  tone = 'default',
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  tone?: 'default' | 'good' | 'warm';
}) {
  const toneClass = tone === 'good' ? 'text-white font-bold' : tone === 'warm' ? 'text-white' : 'text-white/80';
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3">
      <div className="mb-1.5 flex items-center gap-1.5 text-white/50">
        {icon}
        <p className="text-[9px] font-mono uppercase tracking-wider">{label}</p>
      </div>
      <p className={`text-[20px] font-semibold leading-none tabular-nums ${toneClass}`}>{value}</p>
    </div>
  );
}

function CreateCampaignModal({
  onClose,
  onCreated,
  busy,
  setBusy,
}: {
  onClose: () => void;
  onCreated: (c: Campaign) => void;
  busy: boolean;
  setBusy: (b: boolean) => void;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [nudgeAfterDays, setNudgeAfterDays] = useState<string>('5');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    try {
      const res = await fetch('/api/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || null,
          nudge_after_days: nudgeAfterDays ? Number(nudgeAfterDays) : null,
        }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j?.error || `HTTP ${res.status}`);
      }
      const { campaign } = await res.json();
      toast.success('Campaign created');
      onCreated(campaign);
    } catch (err) {
      console.error(err);
      toast.error('Couldn’t create campaign', err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      onClose={onClose}
      title="New campaign"
      description="Name the outreach batch and set when silent contacts should surface for a nudge."
      icon={<Megaphone size={18} aria-hidden="true" />}
      size="md"
      contentClassName="p-0"
    >
      <form
        onSubmit={handleSubmit}
        className="space-y-4 p-5 sm:p-6"
      >
        <Field
          required
          autoFocus
          type="text"
          label="Name"
          placeholder="MARCH DRILL PUSH"
          inputClassName="uppercase tracking-widest"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={200}
        />

        <Field
          multiline
          rows={3}
          label="Description"
          placeholder="What is this batch for? Who is it going to?"
          inputClassName="leading-relaxed"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={5000}
        />

        <Field
          type="number"
          min={1}
          max={60}
          label="Nudge after (days)"
          helperText="Contacts in this campaign show up under Needs nudge after this many days of silence."
          placeholder="5"
          className="max-w-48"
          inputClassName="uppercase tracking-widest"
          value={nudgeAfterDays}
          onChange={(e) => setNudgeAfterDays(e.target.value)}
        />

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button
            className="workspace-pill"
            type="button"
            onClick={onClose}
            variant="secondary"
            size="sm"
          >
            Cancel
          </Button>
          <Button
            className="workspace-pill"
            type="submit"
            disabled={!name.trim() || busy}
            loading={busy}
            variant="accent"
            size="sm"
            leadingIcon={<Plus size={11} aria-hidden="true" />}
          >
            Create
          </Button>
        </div>
      </form>
    </Modal>
  );
}
