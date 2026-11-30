'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Users, Upload, Send, Mail, Folder } from 'lucide-react';
import { Contact, BeatSend } from '@/lib/types';
import { filterAndSortContacts, paginate, type ContactCategoryFilter, type ContactFilterState, type ContactSortMode, type ContactStatusFilter, type SortDir } from '@/lib/contacts/filters';
import type { CrmStage } from '@/lib/contracts';
import { AddContactModal } from '@/components/crm/AddContactModal';
import { CrmTaxonomyEditor } from '@/components/crm/CrmTaxonomyEditor';
import { useCrmTaxonomy } from '@/hooks/useCrmTaxonomy';
import { stageRank } from '@/lib/crm/taxonomy';
import { SendBeatModal } from '@/components/crm/SendBeatModal';
import { BeatLog } from '@/components/crm/BeatLog';
import { ImportContactsModal } from '@/components/crm/ImportContactsModal';
import { ContactHistoryDrawer } from '@/components/crm/ContactHistoryDrawer';
import { NudgeModal } from '@/components/crm/NudgeModal';
import { toast, confirmToast } from '@/hooks/useToast';
import { BatchActionBar, DeleteIcon } from '@/components/ui/BatchActionBar';
import { isTrackDrag, readTrackDragData, type TrackDragPayload } from '@/lib/dnd';
import { contactsToCsv, downloadCsv } from '@/lib/contacts/export';
import { ContactsStatsBar } from '@/components/crm/ContactsStatsBar';
import { FollowUpsPanel } from '@/components/crm/FollowUpsPanel';
import { ContactsToolbar, type Segment } from '@/components/crm/ContactsToolbar';
import { ArtistsCardView } from '@/components/artists/ArtistsCardView';
import { ROLE_SENDS, splitByRole } from '@/lib/contacts/roles';
import { roleLine } from '@/lib/contacts/row-model';
import { ListContainer, ListRow } from '@/components/ui/ListRow';
import { RoleSummaryStrip, type RoleSendPreset } from '@/components/crm/RoleSummaryStrip';
import type { ArtistSummary } from '@/lib/contacts/artist-summary';
import { ContactsTable } from '@/components/crm/ContactsTable';
import type { ContactPatch } from '@/components/crm/ContactRow';
import { ContactsPagination } from '@/components/crm/ContactsPagination';
import { ContactAvatar, ContactsTableSkeleton, type ActivityTone } from '@/components/crm/contacts-shared';
import { deriveContactKind, type ContactKind } from '@/lib/contacts/kind';
import { deriveActivityTone } from '@/lib/contacts/tone';
import { BulkEditPanel } from '@/components/crm/BulkEditPanel';
import { PageContainer, PageHeader } from '@/components/layout/PageHeader';
import { LiquidGlassButton } from '@/components/ui/LiquidGlassButton';

const categoryFilters: ContactCategoryFilter[] = ['all', 'buyers', 'rappers', 'producers', 'a&r', 'friends', 'nudge'];
const statusFilters: ContactStatusFilter[] = ['all', 'active', 'engaged', 'cold'];
const sortModes: ContactSortMode[] = ['recent', 'name', 'category', 'lastSent', 'sends', 'lead', 'stage', 'revenue', 'tags'];

function asCategoryFilter(value: string | undefined): ContactCategoryFilter {
  return categoryFilters.includes(value as ContactCategoryFilter) ? value as ContactCategoryFilter : 'all';
}

function asStatusFilter(value: string | undefined): ContactStatusFilter {
  return statusFilters.includes(value as ContactStatusFilter) ? value as ContactStatusFilter : 'all';
}

function asSortMode(value: string | undefined): ContactSortMode {
  return sortModes.includes(value as ContactSortMode) ? value as ContactSortMode : 'recent';
}

/**
 * Client island that owns the interactive layer of /contacts.
 * Initial data is fetched on the server (RSC) and handed in as props.
 *
 * This component is the stateful container; presentation lives in the
 * extracted Toolbar / Table / Pagination / StatsBar / BulkEditPanel children.
 */
/** /contacts tabs: one per role group (lib/contacts/roles), then the beat log. */
const CONTACTS_TABS = ['artists', 'producers', 'labels', 'network', 'activity'] as const;
type ContactsTab = (typeof CONTACTS_TABS)[number];
const TAB_LABEL: Record<ContactsTab, string> = {
  artists: 'Artists', producers: 'Producers', labels: 'Labels & A&R', network: 'Other contacts', activity: 'Beat log',
};

export function ContactsView({
  initialContacts,
  initialBeatSends,
  fetchError,
  initialTab,
  logContactId,
}: {
  initialContacts: Contact[];
  initialBeatSends: BeatSend[];
  fetchError?: string | null;
  /** From the URL (?tab=): the contact page's "View all" opens the Beat log. */
  initialTab?: string | null;
  /** From the URL (?contact=): the Beat log shows only this contact's sends. */
  logContactId?: string | null;
}) {
  const [contacts, setContacts] = useState<Contact[]>(initialContacts);
  const [beatSends, setBeatSends] = useState<BeatSend[]>(initialBeatSends);
  const [refreshing, setRefreshing] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showTaxonomy, setShowTaxonomy] = useState(false);
  const { stages: stageList, lookup: roleLk } = useCrmTaxonomy();
  const [sendQueue, setSendQueue] = useState<Contact[] | null>(null);
  const [historyContact, setHistoryContact] = useState<Contact | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const urlTab = (CONTACTS_TABS as readonly string[]).includes(initialTab ?? '') ? (initialTab as ContactsTab) : null;
  const [activeTab, setActiveTabState] = useState<ContactsTab>(urlTab ?? 'network');
  const [logFilterId, setLogFilterId] = useState<string | null>(urlTab === 'activity' ? logContactId ?? null : null);
  // Artists (contacts in workspace mode) live in their own view; the table
  // below only lists everyone else (lib/contacts/audience).
  const [artists, setArtists] = useState<ArtistSummary[] | null>(null);
  const [artistsReady, setArtistsReady] = useState(true);
  const [artistsFailed, setArtistsFailed] = useState(false);
  const tabChosen = useRef(urlTab !== null);
  const setActiveTab = (t: ContactsTab) => {
    tabChosen.current = true;
    setActiveTabState(t);
    try { window.localStorage.setItem('contacts.view', t); } catch { /* per-device convenience only */ }
  };
  useEffect(() => {
    let alive = true;
    try {
      const saved = urlTab ? null : window.localStorage.getItem('contacts.view');
      if ((CONTACTS_TABS as readonly string[]).includes(saved ?? '')) { tabChosen.current = true; setActiveTabState(saved as ContactsTab); }
    } catch { /* ignore */ }
    fetch('/api/contacts/artists')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { schemaReady: boolean; artists: ArtistSummary[] }) => {
        if (!alive) return;
        setArtistsReady(d.schemaReady !== false);
        setArtists(d.artists ?? []);
        // First visit: open on the artists when there are any.
        if (!tabChosen.current && (d.artists ?? []).length > 0) setActiveTabState('artists');
      })
      .catch(() => { if (alive) { setArtistsFailed(true); setArtists([]); } });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- urlTab is the first-render URL value; this runs once
  }, []);
  const artistIds = useMemo(() => new Set((artists ?? []).map((a) => a.contact.id)), [artists]);
  // One tab per role (lib/contacts/roles): a contact's main role plus its one
  // extra role. The table, its stats and its filters count only the people of
  // the tab on screen — producers under Producers, labels under Labels, and
  // everyone without an artist/producer/label role under Other contacts.
  const byRole = useMemo(() => splitByRole(contacts, artistIds, roleLk), [contacts, artistIds, roleLk]);
  const others = useMemo(
    () => (activeTab === 'producers' ? byRole.producer : activeTab === 'labels' ? byRole.label : byRole.other),
    [activeTab, byRole],
  );
  // Artists by role with no workspace yet: listed under the cards so an
  // artist is never hidden from every tab.
  const artistsWithoutWorkspace = useMemo(() => byRole.artist.filter((c) => !artistIds.has(c.id)), [byRole, artistIds]);
  // Workspace cards per tab: a label with a workspace is a Labels card, not an
  // Artists one (unless it is also an artist).
  const workspaceCards = useMemo(() => {
    const ids = (list: Contact[]) => new Set(list.map((c) => c.id));
    const artistRole = ids(byRole.artist);
    const labelRole = ids(byRole.label);
    const all = artists ?? [];
    return {
      artist: artists === null ? null : all.filter((a) => artistRole.has(a.contact.id)),
      label: artists === null ? null : all.filter((a) => labelRole.has(a.contact.id)),
    };
  }, [artists, byRole]);
  const labelWorkspaceIds = useMemo(() => new Set((workspaceCards.label ?? []).map((a) => a.contact.id)), [workspaceCards]);
  // The send that fits the tab (loops for producers, toplines for labels).
  const [sendPreset, setSendPreset] = useState<RoleSendPreset | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<ContactCategoryFilter>('all');
  const [statusFilter, setStatusFilter] = useState<ContactStatusFilter>('all');
  const [sortMode, setSortMode] = useState<ContactSortMode>('recent');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [tagFilter, setTagFilter] = useState<Set<string>>(new Set());
  // Pagination — replaces the old infinite-scroll window.
  const [pageSize, setPageSize] = useState(50);
  const [currentPage, setCurrentPage] = useState(1);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [bulkNudging, setBulkNudging] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [dropHoverId, setDropHoverId] = useState<string | null>(null);
  const [prefilledTrackIds, setPrefilledTrackIds] = useState<string[] | null>(null);
  const [nudgeContact, setNudgeContact] = useState<{ contact: Contact; latestSend: BeatSend } | null>(null);
  // Bulk-edit panel: which batch operation is open.
  const [bulkPanel, setBulkPanel] = useState<'stage' | 'addTags' | 'removeTags' | null>(null);

  const [segments, setSegments] = useState<Segment[]>([]);
  const [activeSegmentId, setActiveSegmentId] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/contacts/segments')
      .then((r) => (r.ok ? r.json() : { segments: [] }))
      .then((d) => setSegments(d.segments ?? []))
      .catch(() => {});
  }, []);

  const saveSegment = async () => {
    const name = window.prompt('Name this segment (e.g. "Active buyers"):')?.trim();
    if (!name) return;
    const filters = {
      ...(searchQuery.trim() ? { search: searchQuery.trim() } : {}),
      ...(categoryFilter !== 'all' ? { category: categoryFilter } : {}),
      ...(statusFilter !== 'all' ? { status: statusFilter } : {}),
      sort: sortMode,
    };
    try {
      const res = await fetch('/api/contacts/segments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, filters }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
      setSegments((prev) => [...prev, data.segment]);
      setActiveSegmentId(data.segment.id);
      toast.success('Segment saved');
    } catch (err) { toast.error("Couldn't save segment", err instanceof Error ? err.message : ''); }
  };

  const applySegment = (seg: Segment) => {
    setActiveSegmentId(seg.id);
    setCategoryFilter(asCategoryFilter(seg.filters.category));
    setStatusFilter(asStatusFilter(seg.filters.status));
    setSortMode(asSortMode(seg.filters.sort));
    setSearchQuery(seg.filters.search ?? '');
  };

  /** Rename in place. The API accepts a name-only patch, so the filters the
   *  segment already stores don't have to be resent. */
  const renameSegment = async (seg: Segment) => {
    const name = window.prompt('Rename segment:', seg.name)?.trim();
    if (!name || name === seg.name) return;
    setSegments((prev) => prev.map((s) => (s.id === seg.id ? { ...s, name } : s)));
    try {
      const res = await fetch(`/api/contacts/segments/${seg.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      toast.success('Segment renamed');
    } catch (err) {
      setSegments((prev) => prev.map((s) => (s.id === seg.id ? { ...s, name: seg.name } : s)));
      toast.error("Couldn't rename segment", err instanceof Error ? err.message : '');
    }
  };

  /** Point an existing segment at whatever is filtered right now — the other
   *  half of editing, and previously only possible by deleting and recreating. */
  const updateSegmentFilters = async (seg: Segment) => {
    const filters = {
      ...(searchQuery.trim() ? { search: searchQuery.trim() } : {}),
      ...(categoryFilter !== 'all' ? { category: categoryFilter } : {}),
      ...(statusFilter !== 'all' ? { status: statusFilter } : {}),
      sort: sortMode,
    };
    const previous = seg.filters;
    setSegments((prev) => prev.map((s) => (s.id === seg.id ? { ...s, filters } : s)));
    try {
      const res = await fetch(`/api/contacts/segments/${seg.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filters }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setActiveSegmentId(seg.id);
      toast.success('Segment updated', `"${seg.name}" now matches the current filters.`);
    } catch (err) {
      setSegments((prev) => prev.map((s) => (s.id === seg.id ? { ...s, filters: previous } : s)));
      toast.error("Couldn't update segment", err instanceof Error ? err.message : '');
    }
  };

  const deleteSegment = async (seg: Segment) => {
    const ok = await confirmToast(`Delete segment "${seg.name}"?`, 'Your contacts are untouched.', { confirmLabel: 'Delete', cancelLabel: 'Keep', danger: true });
    if (!ok) return;
    setSegments((prev) => prev.filter((s) => s.id !== seg.id));
    if (activeSegmentId === seg.id) setActiveSegmentId(null);
    try { await fetch(`/api/contacts/segments/${seg.id}`, { method: 'DELETE' }); }
    catch { toast.error("Couldn't delete segment"); }
  };

  const handleDropOnContact = (contact: Contact, payload: TrackDragPayload) => {
    setPrefilledTrackIds([payload.id]);
    setSendQueue([contact]);
    setDropHoverId(null);
  };

  const refetch = async () => {
    setRefreshing(true);
    try {
      const [contactsRes, sendsRes] = await Promise.all([fetch('/api/contacts'), fetch('/api/beat_sends')]);
      if (!contactsRes.ok) throw new Error(`/api/contacts HTTP ${contactsRes.status}`);
      if (!sendsRes.ok) throw new Error(`/api/beat_sends HTTP ${sendsRes.status}`);
      const contactsList = (await contactsRes.json()) as Contact[];
      const sends = (await sendsRes.json()) as { sends: BeatSend[] };
      setContacts(contactsList);
      setBeatSends(sends.sends ?? []);
    } catch (err) {
      console.error('Refetch error:', err);
      toast.error('Refresh failed', err instanceof Error ? err.message : 'Network error');
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (fetchError && contacts.length === 0) refetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Derived maps ──────────────────────────────────────────────────────
  // Lead scores — batched from /api/contacts/scores (sends/opens/clicks +
  // purchases). Drives the "Hottest" sort + the per-row tier dot.
  const [leadScoreByContact, setLeadScoreByContact] = useState<Map<string, number>>(new Map());
  const [leadTierByContact, setLeadTierByContact] = useState<Map<string, string>>(new Map());
  // The drivers behind each score (strongest first), for the row tooltip — a
  // tier label with no explanation is not something you can act on.
  const [leadReasonsByContact, setLeadReasonsByContact] = useState<Map<string, string[]>>(new Map());
  // Riding along with score/tier: the raw signal counts (see kind.ts) so the
  // list can show a Buyer/Artist/Lead badge and revenue/favorites inline
  // without a second round-trip.
  const [revenueByContact, setRevenueByContact] = useState<Map<string, number>>(new Map());
  const [purchasesByContact, setPurchasesByContact] = useState<Map<string, number>>(new Map());
  const [favoritesByContact, setFavoritesByContact] = useState<Map<string, number>>(new Map());
  useEffect(() => {
    let cancelled = false;
    fetch('/api/contacts/scores')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled || !d?.scores) return;
        const sMap = new Map<string, number>();
        const tMap = new Map<string, string>();
        const rsnMap = new Map<string, string[]>();
        const revMap = new Map<string, number>();
        const purMap = new Map<string, number>();
        const favMap = new Map<string, number>();
        type ScoreRow = { score: number; tier: string; reasons?: string[]; revenue?: number; purchases?: number; favorites?: number };
        for (const [id, v] of Object.entries(d.scores as Record<string, ScoreRow>)) {
          sMap.set(id, v.score);
          tMap.set(id, v.tier);
          if (v.reasons?.length) rsnMap.set(id, v.reasons);
          if (v.revenue) revMap.set(id, v.revenue);
          if (v.purchases) purMap.set(id, v.purchases);
          if (v.favorites) favMap.set(id, v.favorites);
        }
        setLeadScoreByContact(sMap);
        setLeadTierByContact(tMap);
        setLeadReasonsByContact(rsnMap);
        setRevenueByContact(revMap);
        setPurchasesByContact(purMap);
        setFavoritesByContact(favMap);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const sendCountByContact = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of beatSends) map.set(s.contact_id, (map.get(s.contact_id) ?? 0) + 1);
    return map;
  }, [beatSends]);

  // Behavioral kind (buyer/artist/lead/contact) — see lib/contacts/kind.ts
  // for why this outranks the free-text role/label/category fields.
  const kindByContact = useMemo(() => {
    const map = new Map<string, ContactKind>();
    for (const c of contacts) {
      map.set(c.id, deriveContactKind({
        purchases: purchasesByContact.get(c.id) ?? 0,
        sends: sendCountByContact.get(c.id) ?? 0,
        favorites: favoritesByContact.get(c.id) ?? 0,
        crmStatus: c.crm_status ?? null,
      }));
    }
    return map;
  }, [contacts, purchasesByContact, sendCountByContact, favoritesByContact]);

  const lastSentByContact = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of beatSends) { const cur = map.get(s.contact_id); if (!cur || s.sent_at > cur) map.set(s.contact_id, s.sent_at); }
    return map;
  }, [beatSends]);

  const latestSendByContact = useMemo(() => {
    const map = new Map<string, BeatSend>();
    for (const s of beatSends) { const cur = map.get(s.contact_id); if (!cur || s.sent_at > cur.sent_at) map.set(s.contact_id, s); }
    return map;
  }, [beatSends]);

  const NUDGE_AFTER_DAYS = 5;
  const needsNudge = (contactId: string): boolean => {
    const latest = latestSendByContact.get(contactId);
    if (!latest || latest.status !== 'sent') return false;
    return (Date.now() - Date.parse(latest.sent_at)) / 86_400_000 > NUDGE_AFTER_DAYS;
  };

  // Every send per contact — each row words what was sent from these.
  const sendsByContact = useMemo(() => {
    const map = new Map<string, BeatSend[]>();
    for (const s of beatSends) { const list = map.get(s.contact_id); if (list) list.push(s); else map.set(s.contact_id, [s]); }
    return map;
  }, [beatSends]);

  // Derived activity tone (read-only) — distinct from the editable crm_status
  // stage. Purchases are part of the input: a buyer must never read as cold.
  const toneFor = (contactId: string): ActivityTone =>
    deriveActivityTone({
      lastSentAt: lastSentByContact.get(contactId) ?? null,
      purchases: purchasesByContact.get(contactId) ?? 0,
    });

  const stats = useMemo(() => {
    const total = others.length;
    const sends = beatSends.length;
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const active = new Set(beatSends.filter((s) => s.sent_at >= thirtyDaysAgo).map((s) => s.contact_id)).size;
    const responded = beatSends.filter((s) => !['sent'].includes(s.status ?? 'sent')).length;
    const responseRate = sends > 0 ? Math.round((responded / sends) * 100) : 0;
    const pipeline: Record<string, number> = { sent: 0, opened: 0, interested: 0, negotiating: 0, placed: 0, pass: 0 };
    for (const s of beatSends) { const st = (s.status as string) ?? 'sent'; if (st in pipeline) pipeline[st]++; }
    const openedCount = beatSends.filter((s) => s.opened_at).length;
    const needNudge = others.reduce((n, c) => n + (needsNudge(c.id) ? 1 : 0), 0);
    return { total, sends, active, needNudge, responseRate, pipeline, openedCount };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [others, beatSends, latestSendByContact]);

  const allTags = useMemo(() => {
    const seen = new Set<string>();
    for (const c of others) for (const t of c.tags ?? []) seen.add(t.tag);
    return [...seen].sort();
  }, [others]);
  // Tag → how many contacts carry it, for the folder strip. Tags are how
  // contacts are grouped (mig 091), so the strip shows them as folders: always
  // on screen, counted, one click to open — instead of behind a filter popover.
  const tagCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of others) for (const t of new Set((c.tags ?? []).map((x) => x.tag))) counts.set(t, (counts.get(t) ?? 0) + 1);
    return counts;
  }, [others]);

  const needsNudgeIds = useMemo(() => {
    const s = new Set<string>();
    for (const c of contacts) if (needsNudge(c.id)) s.add(c.id);
    return s;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contacts, latestSendByContact]);

  // Count for each category segment (toolbar dropdown).
  const categoryCount = (seg: string): number => {
    if (seg === 'all') return others.length;
    return others.filter((c) => {
      if (seg === 'nudge') return needsNudge(c.id);
      const cat = c.category?.toLowerCase() || '';
      const role = c.role?.toLowerCase() || '';
      if (seg === 'buyers') return cat === 'buyer';
      if (seg === 'producers') return cat === 'producer' || role.includes('producer');
      if (seg === 'rappers') return cat === 'rapper' || role.includes('rapper') || role.includes('artist') || role.includes('singer');
      if (seg === 'a&r') return cat === 'a&r' || cat === 'label' || role.includes('a&r') || role.includes('label');
      if (seg === 'friends') return cat === 'friend' || role.includes('friend');
      return false;
    }).length;
  };

  const filtered = useMemo(() => {
    const fState: ContactFilterState = { search: searchQuery, category: categoryFilter, status: statusFilter, sort: sortMode, sortDir, tags: tagFilter };
    return filterAndSortContacts(others, fState, { lastSentByContact, needsNudgeIds, sendCountByContact, leadScoreByContact, revenueByContact, stageRank: (k) => stageRank(stageList, k) });
  }, [others, searchQuery, categoryFilter, sortMode, sortDir, statusFilter, tagFilter, lastSentByContact, needsNudgeIds, sendCountByContact, leadScoreByContact, revenueByContact, stageList]);

  // Reset to page 1 whenever the result set changes.
  useEffect(() => { setCurrentPage(1); }, [searchQuery, categoryFilter, statusFilter, sortMode, sortDir, tagFilter, pageSize]);

  const paginated = useMemo(() => paginate(filtered, currentPage, pageSize), [filtered, currentPage, pageSize]);

  const selectedContacts = useMemo(() => contacts.filter((c) => selectedIds.has(c.id)), [contacts, selectedIds]);

  const toggleSelect = (id: string) => setSelectedIds((prev) => {
    const n = new Set(prev);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    return n;
  });
  const pageIds = paginated.map((c) => c.id);
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id));
  const toggleSelectPage = () => setSelectedIds((prev) => {
    const n = new Set(prev);
    if (allPageSelected) pageIds.forEach((id) => n.delete(id)); else pageIds.forEach((id) => n.add(id));
    return n;
  });
  const selectAllFiltered = () => setSelectedIds(new Set(filtered.map((c) => c.id)));

  // Sort: clicking a column toggles direction (or activates it descending first for recency/count).
  const onSort = (col: ContactSortMode) => {
    if (sortMode === col) { setSortDir((d) => (d === 'asc' ? 'desc' : 'asc')); return; }
    setSortMode(col);
    setSortDir(col === 'name' ? 'asc' : 'desc');
  };

  // Inline stage edit — update local state; the StageCell does the PATCH.
  const onStageChange = (id: string, next: CrmStage | null) =>
    setContacts((prev) => prev.map((c) => (c.id === id ? { ...c, crm_status: next } : c)));

  // One optimistic PATCH for everything a row edits in place (rename, role,
  // stage): apply it, send it, and put the old values back if it fails.
  const patchContact = async (c: Contact, patch: ContactPatch, okText?: string): Promise<boolean> => {
    const before: Record<string, unknown> = {};
    for (const k of Object.keys(patch)) before[k] = (c as unknown as Record<string, unknown>)[k] ?? null;
    setContacts((prev) => prev.map((x) => (x.id === c.id ? { ...x, ...patch } : x)));
    try {
      const res = await fetch(`/api/contacts/${c.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      if (okText) toast.success(okText);
      return true;
    } catch (err) {
      setContacts((prev) => prev.map((x) => (x.id === c.id ? { ...x, ...(before as ContactPatch) } : x)));
      toast.error("Couldn't save the change", err instanceof Error ? err.message : '');
      return false;
    }
  };

  const deleteContact = async (c: Contact) => {
    const ok = await confirmToast(`Delete ${c.name}?`, 'Their send history will be removed too. This is permanent.', { confirmLabel: 'Delete', cancelLabel: 'Keep', danger: true });
    if (!ok) return;
    try {
      const res = await fetch(`/api/contacts/${c.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      toast.success(`Deleted ${c.name}`);
    } catch (err) {
      toast.error("Couldn't delete the contact", err instanceof Error ? err.message : '');
    }
    await refetch();
  };

  // DnD row handlers (track-on-contact).
  const onRowDragOver = (id: string, e: React.DragEvent) => { if (isTrackDrag(e)) { e.preventDefault(); setDropHoverId(id); } };
  const onRowDragLeave = (e: React.DragEvent) => { if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) setDropHoverId(null); };
  const onRowDrop = (contact: Contact, e: React.DragEvent) => {
    const payload = readTrackDragData(e);
    if (payload) { e.preventDefault(); handleDropOnContact(contact, payload); }
  };

  const exportFiltered = () => {
    downloadCsv(`contacts-${new Date().toISOString().slice(0, 10)}.csv`, contactsToCsv(filtered));
    toast.success(`Exported ${filtered.length} contact${filtered.length === 1 ? '' : 's'}`);
  };
  const exportSelected = () => {
    downloadCsv(`contacts-selection-${new Date().toISOString().slice(0, 10)}.csv`, contactsToCsv(selectedContacts));
    toast.success(`Exported ${selectedContacts.length}`);
  };

  const isFiltered = searchQuery.trim() !== '' || categoryFilter !== 'all' || statusFilter !== 'all' || tagFilter.size > 0;
  const staleSelected = selectedContacts.filter((c) => needsNudge(c.id) && c.email);

  return (
    <PageContainer className="pb-32">
      <PageHeader
        eyebrow="CRM"
        title="Contacts"
        description="Artists, producers, labels, and everyone you send music to."
        meta={`${contacts.length} contact${contacts.length === 1 ? '' : 's'}${artists && artists.length ? ` · ${artists.length} workspace${artists.length === 1 ? '' : 's'}` : ''}`}
        actions={
          <button onClick={() => setShowImportModal(true)}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md border border-[var(--border)] bg-[var(--bg-card)] text-white hover:border-[var(--border-hover)] text-[11px] font-medium transition-colors">
            <Upload size={13} /> Import
          </button>
        }
      />

      {/* The tabs get a row of their own: inside the header's actions they
          squeezed the description into a one-word column and ran off the edge. */}
      <nav aria-label="Contact groups" className="-mx-4 mb-6 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0D0D0A] p-0.5">
          {CONTACTS_TABS.map((t) => (
            <button key={t} onClick={() => setActiveTab(t)} aria-pressed={activeTab === t}
              className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-[11px] font-medium transition-colors ${activeTab === t ? 'bg-white/[0.14] text-white font-semibold' : 'text-white/60 hover:text-white'}`}>
              {TAB_LABEL[t]}
              {t === 'artists' && artists !== null && <span className="ml-1.5 text-white/40">{(workspaceCards.artist?.length ?? 0) + artistsWithoutWorkspace.length}</span>}
              {t === 'producers' && <span className="ml-1.5 text-white/40">{byRole.producer.length}</span>}
              {t === 'labels' && <span className="ml-1.5 text-white/40">{byRole.label.length}</span>}
              {t === 'network' && <span className="ml-1.5 text-white/40">{byRole.other.length}</span>}
            </button>
          ))}
        </div>
      </nav>

      {activeTab === 'network' || activeTab === 'producers' ? (
        <>
          {activeTab === 'producers' ? (
            <RoleSummaryStrip
              key={activeTab}
              group="producer"
              onSend={(contactId, preset) => {
                const c = contacts.find((x) => x.id === contactId);
                if (!c) return;
                setSendPreset(preset);
                setSendQueue([c]);
              }}
            />
          ) : (
            <FollowUpsPanel />
          )}

          <ContactsStatsBar stats={stats} />

          <ContactsToolbar
            searchQuery={searchQuery} setSearchQuery={setSearchQuery}
            categoryFilter={categoryFilter} setCategoryFilter={(v) => { setCategoryFilter(asCategoryFilter(v)); setActiveSegmentId(null); }}
            statusFilter={statusFilter} setStatusFilter={(v) => setStatusFilter(asStatusFilter(v))}
            allTags={allTags} tagFilter={tagFilter}
            toggleTag={(t) => setTagFilter((prev) => {
              const n = new Set(prev);
              if (n.has(t)) n.delete(t);
              else n.add(t);
              return n;
            })}
            clearTags={() => setTagFilter(new Set())}
            categoryCount={categoryCount}
            segments={segments} activeSegmentId={activeSegmentId}
            onRenameSegment={renameSegment} onUpdateSegmentFilters={updateSegmentFilters}
            onApplySegment={applySegment} onSaveSegment={saveSegment} onDeleteSegment={deleteSegment}
            onExport={exportFiltered} onCustomise={() => setShowTaxonomy(true)} onAddContact={() => setShowAddModal(true)} onRefresh={refetch} refreshing={refreshing}
            sortMode={sortMode} sortDir={sortDir}
            setSort={(m) => { setSortMode(m); setSortDir(m === 'name' || m === 'category' ? 'asc' : 'desc'); }}
            toggleSortDir={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
          />

          {allTags.length > 0 && (
            <nav aria-label="Contact folders (tags)" className="-mx-4 mb-4 flex items-center gap-1.5 overflow-x-auto scroll-px-4 px-4 pb-1 no-scrollbar sm:-mx-1 sm:scroll-px-1 sm:px-1">
              <button
                type="button"
                aria-pressed={tagFilter.size === 0}
                onClick={() => setTagFilter(new Set())}
                className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border px-3 text-[11px] transition-colors ${
                  tagFilter.size === 0 ? 'border-white/30 bg-white/[0.14] text-white' : 'border-white/10 bg-white/[0.06] text-white/60 hover:border-white/20 hover:bg-white/[0.10] hover:text-white/90'
                }`}
              >
                <Users size={12} aria-hidden /> Everyone
                <span className="font-mono text-[10px] tabular-nums text-white/40">{contacts.length}</span>
              </button>
              <span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-white/10" />
              {allTags.map((tag) => {
                const active = tagFilter.size === 1 && tagFilter.has(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTagFilter(active ? new Set() : new Set([tag]))}
                    className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border px-3 text-[11px] transition-colors ${
                      active ? 'border-white/30 bg-white/[0.14] text-white' : 'border-white/10 bg-white/[0.06] text-white/60 hover:border-white/20 hover:bg-white/[0.10] hover:text-white/90'
                    }`}
                  >
                    <Folder size={12} aria-hidden />
                    <span className="max-w-[160px] truncate">{tag}</span>
                    <span className="font-mono text-[10px] tabular-nums text-white/40">{tagCounts.get(tag) ?? 0}</span>
                  </button>
                );
              })}
            </nav>
          )}

          {refreshing && contacts.length === 0 ? (
            <div className="border border-[var(--border)] rounded-xl overflow-hidden bg-[var(--bg-card)]">
              <ContactsTableSkeleton rows={10} />
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-24 text-center">
              <Users size={26} className="text-white/40 mx-auto mb-4" />
              {fetchError ? (
                <>
                  <p className="text-sm text-white mb-1">Couldn&apos;t load contacts</p>
                  <p className="text-[11px] text-white/40 mb-5 font-mono">{fetchError}</p>
                  <LiquidGlassButton onClick={refetch}>Try again</LiquidGlassButton>
                </>
              ) : isFiltered ? (
                <>
                  <p className="text-sm text-white mb-1">No matches</p>
                  <p className="text-[11px] text-white/40 mb-5">{contacts.length} contact{contacts.length === 1 ? '' : 's'} total — try widening your filters.</p>
                  <button onClick={() => { setSearchQuery(''); setCategoryFilter('all'); setStatusFilter('all'); setTagFilter(new Set()); setActiveSegmentId(null); }}
                    className="text-white/80 hover:text-white text-[11px] underline underline-offset-2">Clear filters</button>
                </>
              ) : (
                <>
                  <p className="text-sm text-white mb-1">No contacts yet</p>
                  <p className="text-[11px] text-white/40 mb-5">Add your first contact or import a CSV.</p>
                  <LiquidGlassButton onClick={() => setShowAddModal(true)}>Add contact</LiquidGlassButton>
                </>
              )}
            </div>
          ) : (
            <>
              <ContactsTable
                contacts={paginated}
                selectedIds={selectedIds}
                onToggleSelect={toggleSelect}
                onToggleSelectPage={toggleSelectPage}
                allPageSelected={allPageSelected}
                sortMode={sortMode} sortDir={sortDir} onSort={onSort}
                sendsByContact={sendsByContact}
                leadScoreByContact={leadScoreByContact}
                leadTierByContact={leadTierByContact}
                leadReasonsByContact={leadReasonsByContact}
                kindByContact={kindByContact}
                workspaceIds={artistIds}
                toneFor={toneFor}
                needsNudge={needsNudge}
                onOpenHistory={(c) => setHistoryContact(c)}
                onSend={(c, preset) => { setSendPreset(preset); setSendQueue([c]); }}
                onNudge={(c) => { const latest = latestSendByContact.get(c.id); if (latest) setNudgeContact({ contact: c, latestSend: latest }); }}
                onStageChange={onStageChange}
                onPatch={patchContact}
                onDelete={deleteContact}
                onCustomise={() => setShowTaxonomy(true)}
                dropHoverId={dropHoverId}
                onRowDragOver={onRowDragOver}
                onRowDragLeave={onRowDragLeave}
                onRowDrop={onRowDrop}
              />
              <ContactsPagination total={filtered.length} page={currentPage} pageSize={pageSize} onPage={setCurrentPage} onPageSize={setPageSize} />
            </>
          )}
        </>
      ) : activeTab === 'labels' ? (
        <>
          {/* Labels & A&R work like Artists: a workspace and portal per label,
              shown as cards; labels without one yet are listed underneath with
              what was sent to them and the sends that fit (toplines, packs). */}
          <ArtistsCardView kind="label" artists={workspaceCards.label} ready={artistsReady} failed={artistsFailed} />
          <div className="mt-8">
            <RoleSummaryStrip
              key="labels"
              group="label"
              heading="Labels & A&R without a workspace yet"
              excludeIds={labelWorkspaceIds}
              onSend={(contactId, preset) => {
                const c = contacts.find((x) => x.id === contactId);
                if (!c) return;
                setSendPreset(preset);
                setSendQueue([c]);
              }}
            />
          </div>
        </>
      ) : activeTab === 'artists' ? (
        <>
          <ArtistsCardView artists={workspaceCards.artist} ready={artistsReady} failed={artistsFailed} />
          {artistsWithoutWorkspace.length > 0 && (
            <section aria-labelledby="artists-no-ws" className="mt-8" data-testid="artists-without-workspace">
              <h2 id="artists-no-ws" className="mb-3 font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
                Artists without a workspace yet · {artistsWithoutWorkspace.length}
              </h2>
              <ListContainer className="bg-[#0D0D0A]">
                {artistsWithoutWorkspace.map((c) => {
                  const roleText = roleLine(c, roleLk) ?? 'Artist';
                  return (
                    <ListRow
                      key={c.id}
                      href={`/contacts/${c.id}`}
                      label={`Open ${c.name}`}
                      media={<ContactAvatar name={c.name} />}
                      title={<span className="text-[13px] font-semibold text-white/90">{c.name}</span>}
                      meta={<span className="text-[11px] text-white/60">{roleText}{c.email ? ` · ${c.email}` : ''}</span>}
                      trailing={(
                        <button type="button" onClick={() => { setSendPreset(ROLE_SENDS.artist[0]); setSendQueue([c]); }} disabled={!c.email}
                          aria-label={`Send beats to ${c.name}`}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.06] px-3 text-[11px] text-white/80 transition-colors hover:border-white/20 hover:bg-white/[0.10] disabled:opacity-40">
                          <Send size={13} aria-hidden /> <span className="hidden sm:inline">Send beats</span>
                        </button>
                      )}
                    />
                  );
                })}
              </ListContainer>
            </section>
          )}
        </>
      ) : (
        <>
          {logFilterId && (
            <div className="mb-3 flex items-center gap-2 text-[11px] text-white/60">
              <span>Showing sends to <span className="text-white/80">{contacts.find((c) => c.id === logFilterId)?.name ?? 'this contact'}</span></span>
              <button type="button" onClick={() => setLogFilterId(null)} className="rounded-lg border border-white/10 bg-white/[0.06] px-2 py-1 text-[11px] text-white/80 transition-colors hover:border-white/20 hover:bg-white/[0.10]">
                Show everyone
              </button>
            </div>
          )}
          <div className="border border-[var(--border)] rounded-xl overflow-hidden">
            <BeatLog sends={logFilterId ? beatSends.filter((s) => s.contact_id === logFilterId) : beatSends} contacts={contacts} />
          </div>
        </>
      )}

      {/* ── Modals (unchanged behaviour) ── */}
      {showTaxonomy && <CrmTaxonomyEditor onClose={() => setShowTaxonomy(false)} />}
      {showAddModal && <AddContactModal onClose={() => setShowAddModal(false)} onSuccess={refetch} />}
      {showImportModal && <ImportContactsModal onClose={() => setShowImportModal(false)} onSuccess={refetch} />}
      {sendQueue && sendQueue.length > 0 && (() => {
        // Derive all track IDs ever sent to any of the queued recipients,
        // so the modal can badge them "Sent before".
        const recipientIdSet = new Set(sendQueue.map((c) => c.id));
        const prior = new Set<string>();
        for (const s of beatSends) {
          if (recipientIdSet.has(s.contact_id)) {
            for (const tid of s.track_ids ?? []) prior.add(tid);
          }
        }
        return (
          <SendBeatModal
            contacts={sendQueue}
            initialTrackIds={prefilledTrackIds ?? undefined}
            priorSentTrackIds={prior.size > 0 ? prior : undefined}
            initialMode={sendPreset?.mode}
            typeFilter={sendPreset?.types}
            onClose={() => { setSendQueue(null); setPrefilledTrackIds(null); setSendPreset(null); }}
            onSuccess={() => { refetch(); setPrefilledTrackIds(null); setSelectedIds(new Set()); }}
          />
        );
      })()}
      {historyContact && (
        <ContactHistoryDrawer
          contact={historyContact}
          sends={beatSends.filter((s) => s.contact_id === historyContact.id)}
          onClose={() => setHistoryContact(null)}
          onSendAgain={() => { setSendQueue([historyContact]); setHistoryContact(null); }}
        />
      )}
      {nudgeContact && (
        <NudgeModal contact={nudgeContact.contact} latestSend={nudgeContact.latestSend} onClose={() => setNudgeContact(null)} onSuccess={refetch} />
      )}
      {bulkPanel && (
        <BulkEditPanel
          mode={bulkPanel}
          ids={Array.from(selectedIds)}
          onClose={() => setBulkPanel(null)}
          onDone={() => { setBulkPanel(null); setSelectedIds(new Set()); refetch(); }}
        />
      )}

      {/* Batch action bar */}
      <BatchActionBar
        count={selectedIds.size}
        noun={['contact', 'contacts']}
        onClear={() => setSelectedIds(new Set())}
        busy={bulkDeleting || bulkNudging}
        actions={[
          { label: `Send to ${selectedIds.size}`, icon: <Send size={11} />, intent: 'primary', onClick: () => setSendQueue(selectedContacts) },
          { label: 'Stage', onClick: () => setBulkPanel('stage') },
          { label: 'Add tags', onClick: () => setBulkPanel('addTags') },
          { label: 'Remove tags', onClick: () => setBulkPanel('removeTags') },
          { label: 'Export CSV', onClick: exportSelected },
          ...(staleSelected.length > 0 ? [{
            label: `Nudge ${staleSelected.length}`,
            icon: <Mail size={11} />,
            onClick: async () => {
              const ok = await confirmToast(
                `Nudge ${staleSelected.length} stale contact${staleSelected.length === 1 ? '' : 's'}?`,
                'Sends a polite follow-up email and bumps each one to "negotiating". Contacts without email are skipped.',
                { confirmLabel: 'Send nudges', cancelLabel: 'Cancel' },
              );
              if (!ok) return;
              setBulkNudging(true);
              const results = await Promise.allSettled(staleSelected.map(async (c) => {
                const latest = latestSendByContact.get(c.id);
                if (!latest) throw new Error('no send');
                const message = `Hi ${c.name},\n\nJust circling back on what I sent over recently — wanted to make sure it didn't get buried. Let me know if any of it caught your ear, or if you'd like to hear something in a different lane.\n\nBest,`;
                const emailRes = await fetch('/api/email', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contactId: c.id, email: c.email, trackIds: latest.track_ids, shareToken: latest.share_token, message }) });
                if (!emailRes.ok) throw new Error(`email ${emailRes.status}`);
                await fetch(`/api/beat_sends/${latest.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'negotiating' }) });
              }));
              const failed = results.filter((r) => r.status === 'rejected').length;
              setBulkNudging(false);
              setSelectedIds(new Set());
              await refetch();
              if (failed === 0) toast.success(`Nudged ${staleSelected.length} contact${staleSelected.length === 1 ? '' : 's'}`);
              else toast.warning(`Nudged ${staleSelected.length - failed}, ${failed} failed`);
            },
          }] : []),
          {
            label: 'Delete',
            icon: <DeleteIcon size={11} />,
            intent: 'danger',
            onClick: async () => {
              const ok = await confirmToast(`Delete ${selectedIds.size} contact${selectedIds.size === 1 ? '' : 's'}?`, 'Their send history will be removed too. This is permanent.', { confirmLabel: 'Delete', cancelLabel: 'Keep', danger: true });
              if (!ok) return;
              setBulkDeleting(true);
              const ids = Array.from(selectedIds);
              const results = await Promise.allSettled(ids.map((id) => fetch(`/api/contacts/${id}`, { method: 'DELETE' }).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); })));
              const failed = results.filter((r) => r.status === 'rejected').length;
              setBulkDeleting(false);
              setSelectedIds(new Set());
              await refetch();
              if (failed === 0) toast.success(`Deleted ${ids.length} contact${ids.length === 1 ? '' : 's'}`);
              else toast.warning(`Deleted ${ids.length - failed}, ${failed} failed`);
            },
          },
        ]}
      />

      {/* "Select all N filtered" affordance — shown when a partial page selection exists. */}
      {selectedIds.size > 0 && selectedIds.size < filtered.length && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[40]">
          <button onClick={selectAllFiltered}
            className="text-[10px] font-mono uppercase tracking-wider px-3 py-1.5 rounded-full bg-white/[0.02] border border-white/20 text-white/80 hover:text-white shadow-lg transition-colors">
            Select all {filtered.length} filtered
          </button>
        </div>
      )}
    </PageContainer>
  );
}
