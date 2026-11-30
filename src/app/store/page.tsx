'use client';

import { Fragment, useEffect, useMemo, useRef, useState, useCallback, Suspense } from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  Music, Search, ShoppingCart,
  X, CheckCircle2, XCircle, Link2, LayoutGrid,
  List, SlidersHorizontal, Disc3, ShieldCheck,
  CreditCard, Download, BadgeCheck, Sparkles, ArrowRight, Clock3,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { buildHarmonicOrder } from '@/lib/audio/harmonic';
import { useCart } from '@/hooks/useCart';
import { usePlayer } from '@/hooks/usePlayer';
import { toast } from '@/hooks/useToast';
import type { Track } from '@/lib/types';
import { StoreListView } from '@/components/store/StoreListView';
import BandcampRemixCard from '@/components/store/BandcampRemixCard';
import { RecommendationsStrip } from '@/components/store/RecommendationsStrip';
import { ReleasesStrip } from '@/components/store/ReleasesStrip';
import { useWishlist } from '@/hooks/useWishlist';
import { usePreviewPrefetch } from '@/hooks/usePreviewPrefetch';
import { filterAndSortTracks, type StoreTrack as StoreTrackFilter } from '@/lib/store/filters';
import { buildStoreFilterParams, parseStoreFilterParams } from '@/lib/store/url-state';
import {
  addRecentStoreSearch,
  buildStoreSearchSuggestions,
  normalizeRecentStoreSearches,
} from '@/lib/store/search-suggestions';
import {
  type StoreTrack, type CreatorProfile, type FeaturedPlaylist, type PlaylistTrackItem,
  type TypeFilter, type ViewMode, type LicenseTier,
  TYPE_FILTERS,
} from '@/components/store/types';
import { appearanceStyle } from '@/lib/store/typography';
import { sanitizeUrl } from '@/components/store/helpers';
import { parseCustomization, resolveCustomization } from '@/lib/store/customization';
import { ArtworkThemeProvider } from '@/components/providers/ArtworkThemeProvider';
import { ArtworkFallback } from '@/components/ui/ArtworkFallback';
import { artworkTagsOf } from '@/lib/artwork/artwork-tags';
import type { PublicArtworkTheme } from '@/lib/artwork/public-theme';
import { FreeDownloadModal } from '@/components/store/FreeDownloadModal';
import { StoreContactForm } from '@/components/store/StoreContactForm';
import { ArtistBioBlock } from '@/components/store/ArtistBioBlock';
import {
  isFullyHidden, isPinnedSection, resolveSection, visibilityClasses,
  type SectionSettings, type StoreSectionKind,
} from '@/lib/store-editor/layout';
import { sectionFrame } from '@/lib/store-editor/section-frame';
import { hasLiveContent, isContentSection, renderBreakpointFor } from '@/lib/store-editor/content-sections';
import { SectionRenderer, type StorefrontData } from '@/components/store-editor/SectionRenderer';
import { useStoreBreakpoint } from '@/hooks/useStoreBreakpoint';
import { FeaturedPlaylistsStrip } from '@/components/store/FeaturedPlaylistsStrip';
import {
  StoreSidebar, BeatCardSkeleton, BeatListRowSkeleton,
} from '@/components/store/StoreSidebar';
import { DropCountdown } from '@/components/store/DropCountdown';
import { BeatCard } from '@/components/store/BeatCard';
import { RowCallbackCache } from '@/lib/ui/stable-row-callbacks';
import { canLoadMore, isCurrentRequest, mergeLoadedPage } from '@/lib/store/load-more';
import { BPM_SENTINEL, PRICE_SENTINEL, rangeQueryParams } from '@/lib/store/range-query';
import { BeatPreviewDrawer } from '@/components/store/BeatPreviewDrawer';
import { trackStoreEvent } from '@/lib/store/track-event';

/* ─── Suspense wrapper ───────────────────────────────────────── */

export default function StorePageWrapper() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#090907]" />}>
      <StorePage />
    </Suspense>
  );
}

function stableDailyScore(id: string, salt: number) {
  let hash = salt || 5381;
  for (let i = 0; i < id.length; i += 1) {
    hash = ((hash << 5) + hash + id.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function money(value: number | null | undefined) {
  if (value == null || !Number.isFinite(Number(value))) return null;
  return `$${Number(value).toLocaleString()}`;
}

const STORE_PAGE_SIZE = 80;
/** Slider settle time before the range reaches /api/store. */
const RANGE_QUERY_DEBOUNCE_MS = 250;
const STORE_RECENT_SEARCHES_KEY = 'antigravity-store-recent-searches';

type StorePageInfo = {
  hasMore: boolean;
  nextCursor: string | null;
};

type StoreFacets = {
  total: number;
  genres: string[];
  moods: string[];
  keys: string[];
  bpmRange: { min: number; max: number };
  priceRange: { min: number; max: number };
};

function normalizeStoreTracks(rawTracks: StoreTrack[]) {
  return rawTracks.map((t) => ({
    ...t,
    cover_url: sanitizeUrl(t.cover_url) ?? undefined,
  }));
}

function StoreTrustRail({ accentColor }: { accentColor: string }) {
  const items = [
    { icon: ShieldCheck, label: 'Protected checkout', detail: 'Stripe payment' },
    { icon: Download, label: 'Instant delivery', detail: 'Private links' },
    { icon: BadgeCheck, label: 'License included', detail: 'Usage rights' },
    { icon: CreditCard, label: 'No account needed', detail: 'Email receipt' },
  ];

  return (
    <section className="mx-auto mt-8 max-w-[1400px] px-4 md:px-8">
      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-white/[0.06] bg-[#14110D]/70 p-2 sm:grid-cols-4">
        {items.map(({ icon: Icon, label, detail }) => (
          <div key={label} className="flex min-w-0 items-center gap-2 rounded-xl px-2.5 py-2.5">
            <span
              className="grid size-8 shrink-0 place-items-center rounded-full border"
              style={{ borderColor: `${accentColor}33`, color: accentColor, backgroundColor: `${accentColor}10` }}
            >
              <Icon size={13} />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[11px] font-semibold text-white">{label}</span>
              <span className="block truncate text-[9px] font-mono uppercase tracking-[0.16em] text-white/40">{detail}</span>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

function StoreSalesSpotlight({
  track,
  project,
  accentColor,
  currentTrackId,
  isPlaying,
  licenseCount,
  lowestLicensePrice,
  priceFor,
  onPlay,
  onPreview,
  onBuyProject,
}: {
  track: StoreTrack | null;
  project: FeaturedPlaylist | null;
  accentColor: string;
  currentTrackId: string | null;
  isPlaying: boolean;
  licenseCount: number;
  lowestLicensePrice: number | null;
  priceFor: (t: StoreTrack, kind: 'lease' | 'exclusive') => number | null;
  onPlay: (t: StoreTrack) => void;
  onPreview: (t: StoreTrack) => void;
  onBuyProject: (p: FeaturedPlaylist) => void;
}) {
  if (!track && !project) return null;

  const isCurrent = !!track && currentTrackId === track.id;
  const trackPrice = track
    ? licenseCount > 0
      ? lowestLicensePrice
      : priceFor(track, 'lease') ?? priceFor(track, 'exclusive')
    : null;
  const projectCover = project?.cover_url ?? project?.tracks?.find((item) => item.cover_url)?.cover_url ?? null;
  const projectPrice = project?.price_usd != null ? Number(project.price_usd) : null;

  return (
    <section className="mx-auto mt-6 max-w-[1400px] px-4 md:px-8">
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(260px,0.48fr)]">
        {track && (
          // Flat surface — a blurred full-bleed copy of the same cover used to
          // sit behind this panel, duplicating the sharp 104px thumbnail right
          // next to it and tinting the whole card with whatever hue the cover
          // happened to be (this is what produced an off-palette purple panel
          // whenever a purple-toned cover was featured).
          <div className="relative overflow-hidden rounded-2xl border border-white/[0.07] bg-[#14110D] p-3">
            <div className="grid gap-3 sm:grid-cols-[104px_minmax(0,1fr)] sm:items-center">
              <button
                type="button"
                onClick={() => onPreview(track)}
                aria-label={`Preview ${track.title}`}
                className="group relative aspect-square overflow-hidden rounded-xl bg-[#090907] text-left"
              >
                <ArtworkFallback
                  src={track.cover_url}
                  seed={track.id}
                  kind="track"
                  tags={artworkTagsOf(track.tags)}
                  sizes="104px"
                  priority
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                >
                  <Music size={28} aria-hidden="true" />
                </ArtworkFallback>
                <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
              </button>
              <div className="min-w-0">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[9px] font-mono uppercase tracking-[0.18em] text-white/40">
                    <Sparkles size={10} style={{ color: accentColor }} />
                    Daily pick
                  </span>
                  {trackPrice != null && (
                    <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[9px] font-mono uppercase tracking-[0.18em] text-white/80">
                      from {money(trackPrice)}
                    </span>
                  )}
                </div>
                <h2 className="truncate text-[18px] font-bold leading-tight text-white sm:text-[24px]">
                  {track.title}
                </h2>
                <p className="mt-1.5 max-w-xl truncate text-[9px] font-mono uppercase tracking-[0.16em] text-white/40">
                  {[track.type, track.bpm ? `${track.bpm} BPM` : null, track.key ? `${track.key}${track.scale === 'minor' ? 'm' : ''}` : null].filter(Boolean).join(' · ')}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onPlay(track)}
                    className="tap inline-flex min-h-10 items-center gap-2 rounded-full px-3.5 text-[10px] font-bold uppercase tracking-wider text-black transition-opacity hover:opacity-90"
                    style={{ backgroundColor: accentColor }}
                  >
                    <Disc3 size={13} className={isCurrent && isPlaying ? 'animate-[spin_3s_linear_infinite]' : ''} />
                    {isCurrent && isPlaying ? 'Playing' : 'Play'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onPreview(track)}
                    className="tap inline-flex min-h-10 items-center gap-2 rounded-full border border-white/[0.10] bg-white/[0.04] px-3.5 text-[10px] font-mono uppercase tracking-wider text-white/80 transition-colors hover:border-white/[0.18] hover:text-white"
                  >
                    {licenseCount > 0 ? 'Choose license' : 'Open beat'}
                    <ArrowRight size={12} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {project && (
          <div className="relative overflow-hidden rounded-2xl border border-white/[0.07] bg-[#14110D]/80 p-3">
            <div className="flex h-full gap-3">
              <Link href={`/store/projects/${project.id}`} className="relative size-20 shrink-0 overflow-hidden rounded-xl bg-[#090907] sm:size-24">
                <ArtworkFallback src={projectCover} seed={project.id} kind="project" sizes="96px" className="h-full w-full object-cover">
                  <Music size={22} aria-hidden="true" />
                </ArtworkFallback>
              </Link>
              <div className="flex min-w-0 flex-1 flex-col">
                <p className="text-[9px] font-mono uppercase tracking-[0.25em] text-white/40">Bundle</p>
                <Link href={`/store/projects/${project.id}`} className="mt-1 line-clamp-2 text-[18px] font-bold leading-tight text-white hover:text-white/80">
                  {project.name}
                </Link>
                <p className="mt-1 text-[9px] font-mono uppercase tracking-[0.16em] text-white/40">
                  {project.tracks?.length ?? 0} tracks{projectPrice != null && projectPrice > 0 ? ` · ${money(projectPrice)}` : ''}
                </p>
                <button
                  type="button"
                  onClick={() => onBuyProject(project)}
                  disabled={projectPrice == null || projectPrice <= 0}
                  // self-start stops the flex-col parent's default stretch —
                  // without it this became a full-width filled slab, the only
                  // heavy CTA on a hero row where its sibling card uses compact
                  // pills. Same anatomy as the Play/Choose license pair.
                  className="tap mt-auto inline-flex min-h-11 w-fit items-center justify-center gap-2 self-start rounded-full px-4 text-[9px] font-bold uppercase tracking-wider text-black transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                  style={{ backgroundColor: accentColor }}
                >
                  <ShoppingCart size={12} />
                  Buy bundle
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

/* ─── Main page ──────────────────────────────────────────────── */

function StorePage() {
  const [loadedMoreTracks, setLoadedMoreTracks] = useState<StoreTrack[]>([]);
  const [pageInfo, setPageInfo] = useState<StorePageInfo>({ hasMore: false, nextCursor: null });
  const [loadingMore, setLoadingMore] = useState(false);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  // List (track rows) is the marketplace default; an explicit grid choice
  // sticks via localStorage. Hydrated in an effect so SSR HTML stays stable.
  const [viewMode, setViewMode] = useState<ViewMode>('list');

  // Sidebar filters
  const [sidebarOpen, setSidebarOpen] = useState(false); // mobile toggle
  const [genreFilter, setGenreFilter] = useState('');
  const [keyFilter, setKeyFilter] = useState('');
  const [bpmMin, setBpmMin] = useState(0);   // 0 = sentinel (not yet set)
  const [bpmMax, setBpmMax] = useState(999); // 999 = sentinel (not yet set)
  const [freeOnly, setFreeOnly] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [newThisWeek, setNewThisWeek] = useState(false);
  // Deeper facets — sentinel pattern (0/99999) so we can detect "not yet
  // initialised" vs "user set a real range". Same approach as bpmMin/Max.
  const [moodFilter, setMoodFilter] = useState('');
  const [scaleFilter, setScaleFilter] = useState<'' | 'major' | 'minor'>('');
  const [durationBucket, setDurationBucket] = useState<'' | 'short' | 'medium' | 'long'>('');
  const [priceMin, setPriceMin] = useState(0);
  const [priceMax, setPriceMax] = useState(99999);
  const [sortBy, setSortBy] = useState<'featured' | 'newest' | 'popular' | 'bpm-asc' | 'bpm-desc' | 'price-asc' | 'price-desc' | 'title'>('featured');
  const wishlist = useWishlist();
  // Flattened to a sorted string so the server query key does not change when
  // the same ids are saved in a different order.
  const wishlistKey = [...wishlist.ids].sort().join(',');
  const wishlistIds = useMemo(
    () => (wishlistKey === '' ? [] : wishlistKey.split(',')),
    [wishlistKey],
  );

  // Debounced search
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [highlightedSuggestionIndex, setHighlightedSuggestionIndex] = useState(-1);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleSearchChange = useCallback((v: string) => {
    setSearch(v);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => setDebouncedSearch(v), 200);
  }, []);
  const rememberSearch = useCallback((value: string) => {
    const updated = addRecentStoreSearch(recentSearches, value);
    setRecentSearches(updated);
    try {
      localStorage.setItem(STORE_RECENT_SEARCHES_KEY, JSON.stringify(updated));
    } catch { /* private mode */ }
  }, [recentSearches]);
  const applySearch = useCallback((value: string) => {
    const next = value.trim();
    setSearch(next);
    setDebouncedSearch(next);
    setSearchFocused(false);
    rememberSearch(next);
  }, [rememberSearch]);
  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    try {
      localStorage.removeItem(STORE_RECENT_SEARCHES_KEY);
    } catch { /* private mode */ }
  }, []);

  const facetsQuery = useQuery({
    queryKey: ['store-facets'],
    queryFn: async () => {
      const res = await fetch('/api/store/facets');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as StoreFacets;
    },
  });
  // The range sliders drive the server query only once they settle. The
  // client pass below still reads the live values, so the list responds
  // immediately; this only stops a drag sending a request per tick.
  const [debouncedRanges, setDebouncedRanges] = useState({ bpmMin, bpmMax, priceMin, priceMax });
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedRanges((prev) => (
        prev.bpmMin === bpmMin && prev.bpmMax === bpmMax && prev.priceMin === priceMin && prev.priceMax === priceMax
          ? prev
          : { bpmMin, bpmMax, priceMin, priceMax }
      ));
    }, RANGE_QUERY_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [bpmMin, bpmMax, priceMin, priceMax]);

  const serverStoreQuery = useMemo(() => {
    const params = new URLSearchParams({ limit: String(STORE_PAGE_SIZE) });
    const q = debouncedSearch.trim();
    if (q) params.set('q', q);
    if (typeFilter !== 'all') params.set('type', typeFilter);
    if (genreFilter) params.set('genre', genreFilter);
    if (moodFilter) params.set('mood', moodFilter);
    if (keyFilter) params.set('key', keyFilter);
    if (scaleFilter) params.set('scale', scaleFilter);
    if (durationBucket) params.set('duration', durationBucket);
    if (freeOnly) params.set('free', '1');
    if (newThisWeek) params.set('new', '1');
    if (sortBy !== 'featured') params.set('sort', sortBy);

    // BPM, price and favourites now go to the server too. They used to be
    // applied only below, over `tracks` — the pages fetched so far — so on a
    // catalogue larger than one page they searched a slice and presented the
    // result as the whole thing. The client pass is kept: it is the same
    // predicate, so it changes nothing, and it keeps working if a deploy ever
    // serves an older API that ignores these parameters.
    //
    // The sentinels (0 / 999 / 99999) mean "the user has not touched this",
    // which is exactly when the filter should not be sent. Resolving them
    // against the catalogue's real range happens further down, and depends on
    // the very fetch this query drives.
    //
    // Debounced, and edge values omitted (lib/store/range-query): a slider
    // drag used to send one catalogue request per tick, and initialising the
    // sliders to the catalogue range re-fetched the catalogue on every visit.
    for (const [k, v] of Object.entries(rangeQueryParams(debouncedRanges, {
      bpm: facetsQuery.data?.bpmRange,
      price: facetsQuery.data?.priceRange,
    }))) params.set(k, v!);
    // An empty wishlist still sends `ids=`, because "only my favourites" with
    // none saved matches nothing — not everything.
    if (favoritesOnly) params.set('ids', wishlistIds.join(','));

    return params.toString();
  }, [
    debouncedRanges,
    facetsQuery.data?.bpmRange,
    facetsQuery.data?.priceRange,
    debouncedSearch,
    durationBucket,
    favoritesOnly,
    freeOnly,
    genreFilter,
    keyFilter,
    moodFilter,
    newThisWeek,
    scaleFilter,
    sortBy,
    typeFilter,
    wishlistIds,
  ]);

  const storeQuery = useQuery({
    queryKey: ['store', 'paged', serverStoreQuery],
    queryFn: async () => {
      const res = await fetch(`/api/store?${serverStoreQuery}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const rawTracks = (data.tracks as StoreTrack[]) ?? [];
      return {
        creator: (data.creator ?? null) as CreatorProfile | null,
        // The producer's default artwork, palette and tag colours. A buyer has
        // no session, so this rides along with the catalogue rather than being
        // fetched per card from a session-gated endpoint.
        artworkTheme: (data.artworkTheme ?? null) as PublicArtworkTheme | null,
        tracks: normalizeStoreTracks(rawTracks),
        licenses: (data.licenses as LicenseTier[]) ?? [],
        featuredPlaylists: (data.featuredPlaylists as FeaturedPlaylist[]) ?? [],
        featuredProjects: (data.featuredProjects as FeaturedPlaylist[]) ?? [],
        pageInfo: (data.pageInfo ?? { hasMore: false, nextCursor: null }) as StorePageInfo,
      };
    },
  });
  const creator = storeQuery.data?.creator ?? null;
  const artworkTheme = storeQuery.data?.artworkTheme ?? null;

  // Social proof — "N sold this week" per track. Independent, best-effort
  // fetch: a failure here must never affect the catalogue itself, which is
  // why it's a separate endpoint (see /api/store/momentum) rather than
  // baked into the main store query.
  const [momentumByTrack, setMomentumByTrack] = useState<Record<string, number>>({});
  useEffect(() => {
    let alive = true;
    fetch('/api/store/momentum')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (alive && d?.counts) setMomentumByTrack(d.counts); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  const storeViewTracked = useRef(false);
  useEffect(() => {
    if (storeViewTracked.current || !storeQuery.data) return;
    storeViewTracked.current = true;
    trackStoreEvent('store_view', {
      metadata: {
        seller_user_id: (storeQuery.data.tracks[0] as { user_id?: string } | undefined)?.user_id,
        result_count: storeQuery.data.tracks.length,
      },
    });
  }, [storeQuery.data]);
  useEffect(() => {
    setLoadedMoreTracks([]);
    setPageInfo(storeQuery.data?.pageInfo ?? { hasMore: false, nextCursor: null });
  }, [storeQuery.data?.pageInfo]);
  const initialTracks = useMemo(() => storeQuery.data?.tracks ?? [], [storeQuery.data?.tracks]);
  // Merged, de-duplicated and capped by lib/store/load-more — this used to
  // grow by 80 on every press with no upper bound.
  const { tracks, capped: loadMoreCapped } = useMemo(
    () => mergeLoadedPage(initialTracks, loadedMoreTracks),
    [initialTracks, loadedMoreTracks],
  );

  // The query currently on screen, for rejecting a stale "load more". Updated
  // in an effect, NOT assigned during render: writing a ref during render is
  // a React Compiler lint error, and lint errors block CI.
  const currentStoreQueryRef = useRef(serverStoreQuery);
  useEffect(() => {
    currentStoreQueryRef.current = serverStoreQuery;
  }, [serverStoreQuery]);
  const licenses = useMemo(() => storeQuery.data?.licenses ?? [], [storeQuery.data?.licenses]);
  const featuredPlaylists = useMemo(() => storeQuery.data?.featuredPlaylists ?? [], [storeQuery.data?.featuredPlaylists]);
  const featuredProjects = useMemo(() => storeQuery.data?.featuredProjects ?? [], [storeQuery.data?.featuredProjects]);
  const loading = storeQuery.isLoading;
  const rotationSeed = useMemo(() => Math.floor(Date.now() / 86_400_000), []);
  useEffect(() => {
    if (storeQuery.isError) toast.error("Couldn't load store");
  }, [storeQuery.isError]);
  useEffect(() => {
    if (facetsQuery.isError) toast.error("Couldn't load store filters");
  }, [facetsQuery.isError]);

  const loadMoreTracks = useCallback(async () => {
    if (!canLoadMore(pageInfo, tracks.length) || loadingMore) return;
    // Remember which query this page is for. If the buyer changes a filter
    // before it arrives, the page has already been reset for the new query,
    // and appending this response would put the OLD filter's beats into the
    // new results and overwrite the cursor with one from the wrong query.
    const issuedFor = serverStoreQuery;
    setLoadingMore(true);
    try {
      const params = new URLSearchParams(issuedFor);
      params.set('cursor', pageInfo.nextCursor!);
      const res = await fetch(`/api/store?${params.toString()}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!isCurrentRequest(issuedFor, currentStoreQueryRef.current)) return;
      setLoadedMoreTracks((current) => [
        ...current,
        ...normalizeStoreTracks((data.tracks as StoreTrack[]) ?? []),
      ]);
      setPageInfo((data.pageInfo ?? { hasMore: false, nextCursor: null }) as StorePageInfo);
    } catch {
      // A failure for a query the buyer has already left is not worth a toast.
      if (isCurrentRequest(issuedFor, currentStoreQueryRef.current)) {
        toast.error("Couldn't load more beats");
      }
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, pageInfo, serverStoreQuery, tracks.length]);
  useEffect(() => {
    try {
      const stored = localStorage.getItem('store-view-mode');
      if (stored === 'grid' || stored === 'list') setViewMode(stored);
      const rawRecent = localStorage.getItem(STORE_RECENT_SEARCHES_KEY);
      if (rawRecent) {
        const parsed = JSON.parse(rawRecent) as unknown;
        if (Array.isArray(parsed)) {
          setRecentSearches(normalizeRecentStoreSearches(parsed.filter((item): item is string => typeof item === 'string')));
        }
      }
    } catch { /* private mode */ }
  }, []);
  const changeViewMode = useCallback((mode: ViewMode) => {
    setViewMode(mode);
    try { localStorage.setItem('store-view-mode', mode); } catch { /* private mode */ }
  }, []);
  const [isSignedIn, setIsSignedIn] = useState(false);
  useEffect(() => {
    createClient().auth.getUser().then(({ data }) => setIsSignedIn(!!data.user));
  }, []);

  // Preview drawer
  const [previewTrack, setPreviewTrack] = useState<StoreTrack | null>(null);

  // Free download modal
  const [freeDownloadTrack, setFreeDownloadTrack] = useState<StoreTrack | null>(null);

  const { items, addItem, addItems, clearCart, setIsOpen, setBundleRule } = useCart();
  const { currentTrack, isPlaying, setTrack, togglePlay, setQueue, progress } = usePlayer();

  // Feed the producer's automatic bundle discount into the cart store so the
  // drawer can show the "Bundle deal applied" banner (mig 077, Task 7).
  useEffect(() => {
    const threshold = Number(creator?.bundle_discount_threshold ?? 0);
    const percent = Number(creator?.bundle_discount_percent ?? 0);
    setBundleRule(threshold > 0 && percent > 0 ? { threshold, percent } : null);
  }, [creator, setBundleRule]);

  const searchParams = useSearchParams();
  const router = useRouter();
  const [urlFiltersHydrated, setUrlFiltersHydrated] = useState(false);

  useEffect(() => {
    if (urlFiltersHydrated) return;
    const parsed = parseStoreFilterParams(new URLSearchParams(searchParams?.toString() ?? ''));
    setSearch(parsed.searchQuery);
    setDebouncedSearch(parsed.searchQuery);
    setTypeFilter(parsed.typeFilter);
    setGenreFilter(parsed.genreFilter);
    setMoodFilter(parsed.moodFilter);
    setKeyFilter(parsed.keyFilter);
    setScaleFilter(parsed.scaleFilter);
    setDurationBucket(parsed.durationBucket);
    setFreeOnly(parsed.freeOnly);
    setFavoritesOnly(parsed.favoritesOnly);
    setNewThisWeek(parsed.newThisWeek);
    setSortBy(parsed.sortBy);
    if (parsed.bpmMin != null) setBpmMin(parsed.bpmMin);
    if (parsed.bpmMax != null) setBpmMax(parsed.bpmMax);
    if (parsed.priceMin != null) setPriceMin(parsed.priceMin);
    if (parsed.priceMax != null) setPriceMax(parsed.priceMax);
    setUrlFiltersHydrated(true);
  }, [searchParams, urlFiltersHydrated]);

  const handleBuyProject = (proj: FeaturedPlaylist) => {
    if (!proj?.id) return;
    const price = proj.price_usd != null ? Number(proj.price_usd) : 0;
    if (price <= 0) {
      toast.error('This project is not available for purchase');
      return;
    }
    const storedEmail = localStorage.getItem('antigravity-buyer-email') || '';
    const qs = storedEmail ? `?project_id=${proj.id}&email=${encodeURIComponent(storedEmail)}` : `?project_id=${proj.id}`;
    router.push(`/store/checkout${qs}`);
    toast.success(`Starting purchase: ${proj.name || 'Project'}`);
  };

  const purchaseStatus = searchParams?.get('purchase');
  const [bannerOpen, setBannerOpen] = useState(false);
  useEffect(() => {
    setBannerOpen(purchaseStatus === 'success' || purchaseStatus === 'cancelled');
    if (purchaseStatus === 'success') clearCart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [purchaseStatus]);
  const dismissBanner = () => {
    setBannerOpen(false);
    const url = new URL(window.location.href);
    url.searchParams.delete('purchase');
    url.searchParams.delete('session_id');
    router.replace(url.pathname + (url.search ? url.search : ''), { scroll: false });
  };


  // Distinct genres from track tags
  const availableGenres = useMemo(() => {
    if (facetsQuery.data?.genres?.length) return facetsQuery.data.genres;
    const genres = new Set<string>();
    tracks.forEach((t) => {
      (t.tags ?? []).filter((tag) => tag.category === 'genre').forEach((tag) => genres.add(tag.tag));
    });
    return Array.from(genres).sort();
  }, [facetsQuery.data?.genres, tracks]);

  const availableMoods = useMemo(() => {
    if (facetsQuery.data?.moods?.length) return facetsQuery.data.moods;
    const moods = new Set<string>();
    tracks.forEach((t) => {
      (t.tags ?? []).filter((tag) => tag.category === 'mood').forEach((tag) => moods.add(tag.tag));
    });
    return Array.from(moods).sort();
  }, [facetsQuery.data?.moods, tracks]);

  const availableKeys = useMemo(() => {
    if (facetsQuery.data?.keys?.length) return facetsQuery.data.keys;
    const keys = new Set(tracks.map((t) => t.key).filter(Boolean) as string[]);
    return Array.from(keys).sort();
  }, [facetsQuery.data?.keys, tracks]);

  const searchSuggestions = useMemo(() => buildStoreSearchSuggestions({
    query: search,
    tracks: tracks as StoreTrackFilter[],
    genres: availableGenres,
    moods: availableMoods,
    keys: availableKeys,
    recentSearches,
  }), [availableGenres, availableKeys, availableMoods, recentSearches, search, tracks]);

  const showSearchSuggestions = searchFocused && searchSuggestions.length > 0;
  const highlightedSuggestion = highlightedSuggestionIndex >= 0
    ? searchSuggestions[highlightedSuggestionIndex]
    : null;
  useEffect(() => {
    if (!showSearchSuggestions) {
      setHighlightedSuggestionIndex(-1);
      return;
    }
    setHighlightedSuggestionIndex((current) => (
      current >= searchSuggestions.length ? searchSuggestions.length - 1 : current
    ));
  }, [searchSuggestions.length, showSearchSuggestions]);

  const bpmRange = useMemo(() => {
    if (facetsQuery.data?.bpmRange) return facetsQuery.data.bpmRange;
    const bpms = tracks.map((t) => t.bpm).filter(Boolean) as number[];
    if (!bpms.length) return { min: 60, max: 200 };
    return { min: Math.min(...bpms), max: Math.max(...bpms) };
  }, [facetsQuery.data?.bpmRange, tracks]);


  // The sliders stay at their sentinels until the buyer moves them, and the
  // sentinel always resolves against the CURRENT range. They used to be
  // initialised to whatever range was known when the first page landed; if
  // /api/store/facets arrived after it, that was the first page's range, and
  // on a catalogue over one page it became a real filter hiding the rest.
  const effectiveBpmMin = bpmMin === 0 ? bpmRange.min : bpmMin;
  const effectiveBpmMax = bpmMax === 999 ? bpmRange.max : bpmMax;

  // Price range — derived from resolved lease prices (track override → profile default).
  const priceRange = useMemo(() => {
    if (facetsQuery.data?.priceRange) return facetsQuery.data.priceRange;
    const prices = tracks
      .map((t) => {
        const override = t.lease_price_usd;
        const dflt = creator?.license_lease_price_usd;
        const p = override != null && Number(override) > 0
          ? Number(override)
          : dflt != null && Number(dflt) > 0 ? Number(dflt) : null;
        return p;
      })
      .filter((p): p is number => p != null);
    if (!prices.length) return { min: 0, max: 200 };
    return { min: Math.floor(Math.min(...prices)), max: Math.ceil(Math.max(...prices)) };
  }, [facetsQuery.data?.priceRange, tracks, creator?.license_lease_price_usd]);


  const effectivePriceMin = priceMin === 0 ? priceRange.min : priceMin;
  const effectivePriceMax = priceMax === 99999 ? priceRange.max : priceMax;
  const priceRangeActive = effectivePriceMin > priceRange.min || effectivePriceMax < priceRange.max;
  const bpmRangeActive = effectiveBpmMin > bpmRange.min || effectiveBpmMax < bpmRange.max;

  const hasActiveFilters =
    debouncedSearch.trim() !== '' ||
    typeFilter !== 'all' ||
    genreFilter !== '' || moodFilter !== '' || keyFilter !== '' || scaleFilter !== '' ||
    freeOnly || favoritesOnly || newThisWeek || durationBucket !== '' ||
    priceRangeActive ||
    bpmRangeActive;

  const emptyStateSuggestions = useMemo(() => {
    const suggestions: Array<{ label: string; kind: 'genre' | 'mood'; value: string }> = [];
    availableGenres.slice(0, 3).forEach((genre) => suggestions.push({ label: genre, kind: 'genre', value: genre }));
    availableMoods.slice(0, 3).forEach((mood) => suggestions.push({ label: mood, kind: 'mood', value: mood }));
    return suggestions.slice(0, 4);
  }, [availableGenres, availableMoods]);

  const applyEmptyStateSuggestion = (suggestion: { kind: 'genre' | 'mood'; value: string }) => {
    setSearch('');
    setDebouncedSearch('');
    setGenreFilter(suggestion.kind === 'genre' ? suggestion.value : '');
    setMoodFilter(suggestion.kind === 'mood' ? suggestion.value : '');
    setKeyFilter('');
    setScaleFilter('');
    setDurationBucket('');
    setFreeOnly(false);
    setFavoritesOnly(false);
    setNewThisWeek(false);
    setTypeFilter('all');
  };

  const resetFilters = () => {
    setGenreFilter('');
    setMoodFilter('');
    setKeyFilter('');
    setScaleFilter('');
    setBpmMin(BPM_SENTINEL.min);
    setBpmMax(BPM_SENTINEL.max);
    setPriceMin(PRICE_SENTINEL.min);
    setPriceMax(PRICE_SENTINEL.max);
    setFreeOnly(false);
    setFavoritesOnly(false);
    setNewThisWeek(false);
    setDurationBucket('');
    setSearch('');
    setDebouncedSearch('');
    setTypeFilter('all');
  };

  useEffect(() => {
    if (!urlFiltersHydrated) return;
    const current = new URLSearchParams(searchParams?.toString() ?? '');
    const next = buildStoreFilterParams(current, {
      searchQuery: debouncedSearch,
      typeFilter,
      genreFilter,
      moodFilter,
      keyFilter,
      scaleFilter,
      durationBucket,
      freeOnly,
      favoritesOnly,
      newThisWeek,
      sortBy,
      bpmMin: effectiveBpmMin,
      bpmMax: effectiveBpmMax,
      bpmRangeActive,
      priceMin: effectivePriceMin,
      priceMax: effectivePriceMax,
      priceRangeActive,
    });
    const nextSearch = next.toString();
    const currentSearch = searchParams?.toString() ?? '';
    if (nextSearch === currentSearch) return;
    router.replace(nextSearch ? `/store?${nextSearch}` : '/store', { scroll: false });
  }, [
    urlFiltersHydrated,
    searchParams,
    router,
    debouncedSearch,
    typeFilter,
    genreFilter,
    moodFilter,
    keyFilter,
    scaleFilter,
    durationBucket,
    freeOnly,
    favoritesOnly,
    newThisWeek,
    sortBy,
    effectiveBpmMin,
    effectiveBpmMax,
    bpmRangeActive,
    effectivePriceMin,
    effectivePriceMax,
    priceRangeActive,
  ]);

  // Filter + sort delegated to the pure helper in @/lib/store/filters so
  // the logic is covered by Vitest (lib/store/filters.test.ts) and future
  // refactors can't silently wipe sidebar features the way two parallel
  // AIs did in earlier rounds.
  const filtered = useMemo(() => filterAndSortTracks(tracks as StoreTrackFilter[], {
    searchQuery: debouncedSearch,
    typeFilter,
    freeOnly,
    favoritesOnly,
    newThisWeek,
    priceRangeActive,
    priceMin: effectivePriceMin,
    priceMax: effectivePriceMax,
    bpmMin: effectiveBpmMin,
    bpmMax: effectiveBpmMax,
    keyFilter,
    scaleFilter,
    durationBucket,
    genreFilter,
    moodFilter,
    sortBy,
    favoriteIds: wishlist.ids,
    defaultLeasePrice: creator?.license_lease_price_usd,
  }) as StoreTrack[], [
    tracks, debouncedSearch, typeFilter, freeOnly, favoritesOnly, newThisWeek,
    priceRangeActive, effectivePriceMin, effectivePriceMax,
    effectiveBpmMin, effectiveBpmMax, keyFilter, scaleFilter, durationBucket,
    genreFilter, moodFilter, sortBy, creator?.license_lease_price_usd, wishlist.ids,
  ]);

  // Background-prefetch the visible tracks' previews so tapping any beat plays
  // instantly from the on-device cache (Spotify-style). Bandwidth-aware + capped
  // in the cache layer; only tracks with a real preview URL are fetched.
  usePreviewPrefetch(filtered);

  // Retention strips at the bottom of the page. "More from this producer"
  // excludes anything visible in the current filtered set so the picks
  // genuinely add to what the visitor is already seeing. "You might also
  // like" pivots off the genre tags of whichever track the visitor most
  // recently played or previewed (falls back to recent if no engagement).
  const moreFromProducer = useMemo(() => {
    const visible = new Set(filtered.map((t) => t.id));
    const pool = tracks.filter((t) => !visible.has(t.id));
    return pool
      .map((track, index) => ({ track, score: stableDailyScore(track.id, rotationSeed + index) }))
      .sort((a, b) => a.score - b.score)
      .map(({ track }) => track)
      .slice(0, 12);
  }, [tracks, filtered, rotationSeed]);

  // Producer-curated picks — uses tracks.store_featured (migration 054).
  // Falls back to nothing when the producer hasn't picked anything yet.
  const producerPicks = useMemo(() => {
    return tracks.filter((t) => t.store_featured === true).slice(0, 12);
  }, [tracks]);

  const lowestLicensePrice = useMemo(() => {
    const activePrices = licenses
      .map((license) => Number(license.price_usd ?? 0))
      .filter((price) => Number.isFinite(price) && price > 0);
    return activePrices.length ? Math.min(...activePrices) : null;
  }, [licenses]);

  const spotlightTrack = useMemo(() => {
    const pool = producerPicks.length > 0 ? producerPicks : tracks;
    if (pool.length === 0) return null;
    return pool[rotationSeed % pool.length] ?? null;
  }, [producerPicks, tracks, rotationSeed]);

  const spotlightProject = useMemo(() => {
    if (featuredProjects.length === 0) return null;
    return featuredProjects[(rotationSeed + 1) % featuredProjects.length] ?? null;
  }, [featuredProjects, rotationSeed]);

  // DJ Mode — order the visible catalogue into a continuous harmonic mix and play it.
  const [djActive, setDjActive] = useState(false);
  const handleDjMode = () => {
    const playable = filtered.filter((t) => t.audio_url);
    if (playable.length === 0) return;
    const mix = buildHarmonicOrder(playable);
    setQueue(mix);
    setTrack(mix[0]);
    trackStoreEvent('preview_play', {
      track_id: mix[0].id,
      metadata: { source: 'dj_mode', seller_user_id: (mix[0] as { user_id?: string }).user_id },
    });
    setDjActive(true);
    toast.success('DJ Mode', `Continuous key-matched mix · ${mix.length} beats`);
    void fetch('/api/store/play', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ track_id: mix[0].id, source: 'dj-mode' }),
    }).catch(() => undefined);
  };

  const handlePlay = (t: StoreTrack) => {
    setDjActive(false);
    if (currentTrack?.id === t.id) {
      if (!isPlaying) {
        trackStoreEvent('preview_play', {
          track_id: t.id,
          metadata: { source: viewMode === 'grid' ? 'store_grid' : 'store_list', seller_user_id: (t as { user_id?: string }).user_id },
        });
      }
      togglePlay();
      return;
    }
    setQueue(filtered);
    setTrack(t);
    trackStoreEvent('preview_play', {
      track_id: t.id,
      metadata: { source: viewMode === 'grid' ? 'store_grid' : 'store_list', seller_user_id: (t as { user_id?: string }).user_id },
    });
    // Fire-and-forget store-play telemetry. /api/store/play is rate-limited
    // server-side (60s window per ipHash+track), 200s on failure so a bad
    // network never breaks the listening UX.
    void fetch('/api/store/play', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        track_id: t.id,
        source: viewMode === 'grid' ? 'store-grid' : 'store-list',
      }),
    }).catch(() => undefined);
    // The buyer's listening history (mig 060) is written by
    // trackStoreEvent('preview_play') above. Calling logPlay here as well
    // wrote every play from the grid/list twice.
  };

  const priceFor = (t: StoreTrack, type: 'lease' | 'exclusive'): number | null => {
    const override = type === 'lease' ? t.lease_price_usd : t.exclusive_price_usd;
    if (override != null && Number(override) > 0) return Number(override);
    const def = type === 'lease' ? creator?.license_lease_price_usd : creator?.license_exclusive_price_usd;
    return def != null && Number(def) > 0 ? Number(def) : null;
  };

  const addToCart = (t: StoreTrack, type: 'lease' | 'exclusive') => {
    const price = priceFor(t, type);
    if (price == null) { toast.error(`No ${type} price set for ${t.title}`); return; }
    const added = addItem(t as Track, {
      id: `${type}-${t.id}`,
      name: type === 'lease' ? 'Lease' : 'Exclusive',
      price_usd: price,
      file_types: type === 'lease' ? ['MP3'] : ['WAV', 'MP3', 'STEMS'],
      is_exclusive: type === 'exclusive',
      stems_included: type === 'exclusive',
    });
    if (added) toast.success(`Added: ${t.title} (${type})`);
  };

  // ── Stable row callbacks for the grid's BeatCard ─────────────────────────
  // `BeatCard` is `memo`-wrapped, but every callback prop below used to be a
  // fresh arrow built inline in the `.map()` (`onPlay={() => handlePlay(t)}`),
  // which defeats memoisation for every card whenever ANY unrelated state
  // changes — previewing a different track, adding one item to cart, "load
  // more" appending a page. `handlePlay` / `addToCart` close over
  // `filtered`/`currentTrack`/etc. and are redefined every render, so a ref
  // holds the latest implementation while the callback identity itself stays
  // fixed per row (see `lib/ui/stable-row-callbacks.ts`).
  const handlePlayRef = useRef(handlePlay);
  handlePlayRef.current = handlePlay;
  const addToCartRef = useRef(addToCart);
  addToCartRef.current = addToCart;
    // Lazy `useState` rather than `useRef`: the cache must be READ during
  // render to build the rows, which the React Compiler rule forbids for a
  // ref, and `useRef(new X())` also constructs a fresh cache on every
  // render only to discard it. The initialiser runs once.
  const [gridCallbackCache] = useState(() => new RowCallbackCache<StoreTrack>());
  const getGridPlayHandler = useCallback(
    (t: StoreTrack) => gridCallbackCache.get(t.id, 'play', t, (track) => () => handlePlayRef.current(track)),
    [gridCallbackCache],
  );
  const getGridPreviewHandler = useCallback(
    (t: StoreTrack) => gridCallbackCache.get(t.id, 'preview', t, (track) => (
      () => setPreviewTrack((current) => (current?.id === track.id ? null : track))
    )),
    [gridCallbackCache],
  );
  const getGridAddLeaseHandler = useCallback(
    (t: StoreTrack) => gridCallbackCache.get(t.id, 'addLease', t, (track) => () => addToCartRef.current(track, 'lease')),
    [gridCallbackCache],
  );
  const getGridAddExclusiveHandler = useCallback(
    (t: StoreTrack) => gridCallbackCache.get(t.id, 'addExclusive', t, (track) => () => addToCartRef.current(track, 'exclusive')),
    [gridCallbackCache],
  );
  const getGridFreeDownloadHandler = useCallback(
    (t: StoreTrack) => gridCallbackCache.get(t.id, 'freeDownload', t, (track) => () => setFreeDownloadTrack(track)),
    [gridCallbackCache],
  );
  const getGridWishlistHandler = useCallback(
    (t: StoreTrack) => gridCallbackCache.get(t.id, 'wishlist', t, (track) => () => wishlist.toggle(track.id)),
    [gridCallbackCache, wishlist],
  );

  const addLicenseToCart = (t: StoreTrack, license: LicenseTier) => {
    const added = addItem(t as Track, {
      id: license.id,
      name: license.name,
      price_usd: Number(license.price_usd ?? 0),
      file_types: license.file_types?.length ? license.file_types : ['MP3'],
      is_exclusive: !!license.is_exclusive,
      stems_included: !!license.stems_included,
    });
    if (added) toast.success(`Added: ${t.title} (${license.name})`);
  };

  const addAllToCart = (trackList: PlaylistTrackItem[], type: 'lease' | 'exclusive') => {
    const pairs: Array<{ track: Track; license: import('@/hooks/useCart').CartLicense }> = [];
    for (const t of trackList) {
      const price = priceFor(t as unknown as StoreTrack, type);
      if (price == null) continue;
      pairs.push({
        track: { ...t, user_id: '', stems_status: 'none', created_at: '' } as Track,
        license: {
          id: `${type}-${t.id}`,
          name: type === 'lease' ? 'Lease' : 'Exclusive',
          price_usd: price,
          file_types: type === 'lease' ? ['MP3'] : ['WAV', 'MP3', 'STEMS'],
          is_exclusive: type === 'exclusive',
          stems_included: type === 'exclusive',
        },
      });
    }
    if (pairs.length === 0) { toast.error(`No ${type} price set for any track`); return; }
    const addedCount = addItems(pairs);
    if (addedCount > 0) toast.success(`${addedCount} beat${addedCount !== 1 ? 's' : ''} added to cart`);
  };

  const handleCopyLink = () => {
    const url = window.location.origin + '/store';
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url)
        .then(() => toast.success('Store link copied!'))
        .catch(() => copyFallback(url));
    } else {
      copyFallback(url);
    }
  };

  function copyFallback(text: string) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      toast.success('Store link copied!');
    } catch {
      toast.error('Copy failed — copy the URL from the address bar');
    }
  }

  /**
   * The producer's storefront layout.
   *
   * `parseCustomization` (normalizeLayout) turns a missing, older or malformed document into the
   * default layout, which is this page's original section order — so a
   * storefront that has never been arranged renders exactly as it always has.
   */
  // Memoised on the stored document: normalising builds new section objects,
  // and the page re-renders on every player progress tick.
  const storedLayout = creator?.store_layout;
  // One parse + one resolver (`lib/store/customization.ts`) for layout, colours
  // and type; the producer page and the editor previews resolve through the same code.
  const customization = useMemo(() => parseCustomization({ profile: creator, layout: storedLayout }), [creator, storedLayout]);
  const storeLayout = customization.layout;
  const resolved = useMemo(() => resolveCustomization(customization), [customization]);
  /**
   * The viewer's device, for the one thing CSS cannot express: the hero's
   * particle-vs-plain title picks a different COMPONENT, and hiding one with
   * CSS would still run the canvas the plain variant exists to avoid.
   * Visibility stays CSS-driven so the cached HTML serves every device.
   */
  const viewerBreakpoint = useStoreBreakpoint();
  // Profile colours, overridden by any theme colour the producer changed in
  // Design (`lib/store/appearance.ts`), spread on the root as the same style
  // object the Store Editor's previews use.
  const appearance = resolved.appearance;
  const accentColor = appearance.accent;
  const themeStyle = useMemo(() => appearanceStyle(appearance), [appearance]);
  /**
   * What the producer-authored sections (text / image / video / links /
   * canvas) draw with. They go through the builder's own `SectionRenderer`,
   * so the canvas the producer arranged is literally the code buyers get;
   * the theme defers to the profile's accent and text colour wherever Design
   * left them at the default, so these sections match the page around them.
   */
  const sectionTheme = resolved.sectionTheme;
  // Content sections read only the creator. Memoised so a player tick does
  // not hand the renderer a new object.
  const sectionData = useMemo<StorefrontData>(
    () => ({ creator, tracks: [], playlists: [], projects: [], picks: [] }),
    [creator],
  );

  /**
   * Storefront sections, drawn in the order the producer arranged them.
   *
   * Each case is the SAME JSX this page rendered inline before — the layout
   * document decides order and visibility, it does not re-implement the store.
   * The catalogue and the trust rail are absent on purpose: they are pinned
   * (`isPinnedSection`) because the catalogue owns the sticky filter toolbar
   * directly above it, so they stay where they are further down this file.
   */
  function renderStoreSection(kind: StoreSectionKind, settings: SectionSettings) {
    switch (kind) {
      case 'hero':
        return (
          <ArtistBioBlock
            creator={creator}
            accentColor={accentColor}
            plainTitle={settings.variant === 'plain'}
          />
        );
      case 'countdown':
        return <DropCountdown accentColor={accentColor} />;
      case 'featured-projects':
        return featuredProjects.length > 0 ? (
          <FeaturedPlaylistsStrip
            label="Projects"
            playlists={featuredProjects}
            detailHrefBase="/store/projects"
            projectMode
            currentTrack={currentTrack}
            isPlaying={isPlaying}
            onPlay={(t, playlist) => {
              setQueue((playlist?.tracks ?? []) as unknown as Track[]);
              setTrack(t as unknown as Track);
            }}
            priceFor={(t, type) => {
              const override = type === 'lease' ? t.lease_price_usd : t.exclusive_price_usd;
              if (override != null && Number(override) > 0) return Number(override);
              const def = type === 'lease' ? creator?.license_lease_price_usd : creator?.license_exclusive_price_usd;
              return def != null && Number(def) > 0 ? Number(def) : null;
            }}
            onAddToCart={(t, type) => {
              const price = (type === 'lease' ? t.lease_price_usd : t.exclusive_price_usd)
                ?? (type === 'lease' ? creator?.license_lease_price_usd : creator?.license_exclusive_price_usd);
              if (!price) { toast.error(`No ${type} price set`); return; }
              const added = addItem({ ...t, user_id: '', stems_status: t.stems_status ?? 'none', created_at: '' } as Track, {
                id: `${type}-${t.id}`,
                name: type === 'lease' ? 'Lease' : 'Exclusive',
                price_usd: Number(price),
                file_types: type === 'lease' ? ['MP3'] : ['WAV', 'MP3', 'STEMS'],
                is_exclusive: type === 'exclusive',
                stems_included: type === 'exclusive',
              });
              if (added) toast.success(`Added: ${t.title} (${type})`);
            }}
            onAddAllToCart={addAllToCart}
            onBuyProject={handleBuyProject}
          />
        ) : null;
      case 'featured-playlists':
        return featuredPlaylists.length > 0 ? (
          <FeaturedPlaylistsStrip
            label="Playlists"
            playlists={featuredPlaylists}
            detailHrefBase="/store/playlists"
            currentTrack={currentTrack}
            isPlaying={isPlaying}
            onPlay={(t, playlist) => {
              setQueue((playlist?.tracks ?? []) as unknown as Track[]);
              setTrack(t as unknown as Track);
            }}
            priceFor={(t, type) => {
              const override = type === 'lease' ? t.lease_price_usd : t.exclusive_price_usd;
              if (override != null && Number(override) > 0) return Number(override);
              const def = type === 'lease' ? creator?.license_lease_price_usd : creator?.license_exclusive_price_usd;
              return def != null && Number(def) > 0 ? Number(def) : null;
            }}
            onAddToCart={(t, type) => {
              const price = (type === 'lease' ? t.lease_price_usd : t.exclusive_price_usd)
                ?? (type === 'lease' ? creator?.license_lease_price_usd : creator?.license_exclusive_price_usd);
              if (!price) { toast.error(`No ${type} price set`); return; }
              const added = addItem({ ...t, user_id: '', stems_status: t.stems_status ?? 'none', created_at: '' } as Track, {
                id: `${type}-${t.id}`,
                name: type === 'lease' ? 'Lease' : 'Exclusive',
                price_usd: Number(price),
                file_types: type === 'lease' ? ['MP3'] : ['WAV', 'MP3', 'STEMS'],
                is_exclusive: type === 'exclusive',
                stems_included: type === 'exclusive',
              });
              if (added) toast.success(`Added: ${t.title} (${type})`);
            }}
            onAddAllToCart={addAllToCart}
          />
        ) : null;
      case 'spotlight':
        return (
        <StoreSalesSpotlight
          track={spotlightTrack}
          project={spotlightProject}
          accentColor={accentColor}
          currentTrackId={currentTrack?.id ?? null}
          isPlaying={isPlaying}
          licenseCount={licenses.length}
          lowestLicensePrice={lowestLicensePrice}
          priceFor={priceFor}
          onPlay={handlePlay}
          onPreview={(t) => setPreviewTrack(t)}
          onBuyProject={handleBuyProject}
        />
        );
      case 'producer-picks':
        return producerPicks.length > 0 ? (
          <RecommendationsStrip
            label="Producer's Picks"
            tracks={producerPicks}
            accentColor={accentColor}
            currentTrackId={currentTrack?.id ?? null}
            isPlaying={isPlaying}
            compact
            priceFor={(t, k) => priceFor(t, k)}
            onPlay={(t) => handlePlay(t)}
            onPreview={(t) => setPreviewTrack(previewTrack?.id === t.id ? null : t)}
          />
        ) : null;
      default:
        return null;
    }
  }

  return (
    // Every card below draws its own artwork when a beat has no cover. The
    // provider is what makes that artwork the producer's rather than a
    // generic accent wash — and what makes a beat look identical here and in
    // the dashboard.
    <ArtworkThemeProvider theme={artworkTheme}>
    <div
      className="store-ui min-h-screen bg-[#090907] pb-28"
      style={themeStyle}
    >
      {/* ── Purchase return banner ─────────────────────────────── */}
      {bannerOpen && (
        <div className={`sticky top-0 z-50 px-4 md:px-12 py-3 border-b ${purchaseStatus === 'success'
            ? 'bg-[#0e1f17] border-[#6DC6A4]/30 text-[#6DC6A4]'
            : 'bg-[#1f1010] border-red-500/30 text-red-300'
          }`}>
          <div className="max-w-6xl mx-auto flex items-center gap-3">
            {purchaseStatus === 'success'
              ? <CheckCircle2 size={16} className="shrink-0" />
              : <XCircle size={16} className="shrink-0" />}
            <p className="text-[11px] font-medium flex-1">
              {purchaseStatus === 'success'
                ? 'Purchase complete — check your inbox for the download link.'
                : 'Checkout cancelled. No payment was taken.'}
            </p>
            <button onClick={dismissBanner} aria-label="Dismiss" className="text-current/60 hover:text-current">
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* ── Producer-arranged sections ──────────────────────────
          Order, per-breakpoint visibility and the hero variant come from the
          storefront layout the producer built in the Store Editor. A producer
          who has never opened the builder gets `defaultStoreLayout()`, which
          is this exact run in this exact order — so this is a no-op until
          somebody deliberately rearranges something.

          Visibility is CSS rather than a JS branch because this page is
          server-rendered and edge-cached: branching here would bake one
          device's layout into the cached HTML for every device. */}
      {storeLayout.sections.map((section) => {
        if (isPinnedSection(section.kind)) return null;
        if (isFullyHidden(section)) return null;
        let node: React.ReactNode;
        if (isContentSection(section.kind)) {
          // Resolved where the section is VISIBLE, not blindly at the viewer's
          // breakpoint (which reads desktop until hydration): the renderer
          // drops a section at a breakpoint it is hidden on, and the CSS
          // wrapper below is what does the per-device hiding here.
          // An empty one is skipped here too, so it leaves no empty wrapper.
          const breakpoint = renderBreakpointFor(section, viewerBreakpoint);
          node = breakpoint && hasLiveContent(section, creator) ? (
            <SectionRenderer section={section} breakpoint={breakpoint} theme={sectionTheme} data={sectionData} live />
          ) : null;
        } else {
          node = renderStoreSection(section.kind, resolveSection(section, viewerBreakpoint));
        }
        if (!node) return null;
        const hidden = visibilityClasses(section);
        // Frame style from the Store Editor, for built-in sections only —
        // SectionRenderer paints its own for content sections. Base settings
        // only: this HTML is edge-cached for every device (lib/store-editor/section-frame).
        const frame = isContentSection(section.kind)
          ? { active: false, overlay: 0, style: {} }
          : sectionFrame(resolveSection(section, 'desktop'));
        if (!hidden && !frame.active) return <Fragment key={section.id}>{node}</Fragment>;
        return (
          <div key={section.id} className={hidden || undefined} style={frame.active ? frame.style : undefined}>
            {frame.overlay > 0 ? (
              <span aria-hidden className="pointer-events-none absolute inset-0 bg-black" style={{ opacity: frame.overlay }} />
            ) : null}
            {frame.active ? <div className="relative">{node}</div> : node}
          </div>
        );
      })}

      {/* Released music (LABEL-42): its own strip, drawn only when a release is listed. */}
      <ReleasesStrip />

      {/* ── Toolbar — sticky glass header ──────────────────────── */}
      <div className="sticky top-0 z-30" style={{ backdropFilter: 'blur(24px)', background: 'rgba(10,9,7,0.88)', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
        <div className="max-w-[1600px] mx-auto px-4 md:px-8 py-2.5 flex flex-wrap items-center gap-2 sm:flex-nowrap sm:gap-3">
          {/* Mobile filters toggle — hidden with the sidebar it opens when the
              catalogue is empty, so the control can't open an absent panel.
              Kept mounted while loading to avoid a toolbar reflow. */}
          {(loading || tracks.length > 0) && (
          <button
            onClick={() => setSidebarOpen((o) => !o)}
            className={`tap lg:hidden flex min-h-11 items-center gap-1.5 rounded-full border px-4 py-2 text-[10px] font-mono uppercase tracking-wider transition-colors ${sidebarOpen || hasActiveFilters
                ? 'border-white/30 text-white bg-white/[0.14]'
                : 'border-white/10 text-white/60 hover:text-white'
              }`}
          >
            <SlidersHorizontal size={11} />
            Filters
            {hasActiveFilters && (
              <span className="w-4 h-4 rounded-full text-black text-[8px] flex items-center justify-center font-bold"
                style={{ backgroundColor: accentColor }}>
                ·
              </span>
            )}
          </button>
          )}

          {/* Search */}
          <div className="relative order-2 min-w-0 basis-full sm:order-none sm:basis-auto sm:flex-1 sm:min-w-[160px] sm:max-w-sm">
            <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/60" />
            <input
              role="combobox"
              type="text"
              aria-label="Search beats"
              aria-autocomplete="list"
              aria-expanded={showSearchSuggestions}
              aria-controls="store-search-suggestions"
              aria-activedescendant={highlightedSuggestion ? `store-search-suggestion-${highlightedSuggestionIndex}` : undefined}
              placeholder="Search title, key, BPM, tag…"
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => window.setTimeout(() => setSearchFocused(false), 120)}
              onKeyDown={(e) => {
                if (showSearchSuggestions && e.key === 'ArrowDown') {
                  e.preventDefault();
                  setHighlightedSuggestionIndex((current) => (current + 1) % searchSuggestions.length);
                  return;
                }
                if (showSearchSuggestions && e.key === 'ArrowUp') {
                  e.preventDefault();
                  setHighlightedSuggestionIndex((current) => (
                    current <= 0 ? searchSuggestions.length - 1 : current - 1
                  ));
                  return;
                }
                if (showSearchSuggestions && e.key === 'Home') {
                  e.preventDefault();
                  setHighlightedSuggestionIndex(0);
                  return;
                }
                if (showSearchSuggestions && e.key === 'End') {
                  e.preventDefault();
                  setHighlightedSuggestionIndex(searchSuggestions.length - 1);
                  return;
                }
                if (e.key === 'Enter') {
                  e.currentTarget.blur();
                  applySearch(highlightedSuggestion?.value ?? search);
                }
                if (e.key === 'Escape') setSearchFocused(false);
              }}
              className="w-full min-h-11 bg-white/[0.04] border border-white/10 rounded-full py-2 pl-8 pr-3 text-[11px] text-white placeholder:text-white/60 focus:outline-none focus:border-white/20"
            />
            {showSearchSuggestions && (
              <div
                id="store-search-suggestions"
                role="listbox"
                className="absolute left-0 right-0 top-[calc(100%+6px)] z-40 overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.02] shadow-[0_18px_60px_rgba(0,0,0,0.55)] backdrop-blur-xl"
              >
                <div className="flex items-center justify-between border-b border-white/[0.06] px-3 py-2">
                  <span className="text-[8px] font-mono uppercase tracking-[0.2em] text-white/40">
                    {search.trim() ? 'Suggestions' : 'Recent searches'}
                  </span>
                  {recentSearches.length > 0 && !search.trim() && (
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={clearRecentSearches}
                      className="text-[8px] font-mono uppercase tracking-[0.16em] text-white/60 transition-colors hover:text-white"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div className="max-h-72 overflow-y-auto py-1">
                  {searchSuggestions.map((suggestion, index) => (
                    <button
                      key={`${suggestion.kind}-${suggestion.value}`}
                      id={`store-search-suggestion-${index}`}
                      type="button"
                      role="option"
                      aria-selected={highlightedSuggestionIndex === index}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => applySearch(suggestion.value)}
                      onMouseEnter={() => setHighlightedSuggestionIndex(index)}
                      className={`tap flex min-h-11 w-full items-center gap-2 px-3 text-left transition-colors hover:bg-white/[0.04] focus:bg-white/[0.04] focus:outline-none ${highlightedSuggestionIndex === index ? 'bg-white/[0.05]' : ''}`}
                    >
                      <span
                        className="grid size-7 shrink-0 place-items-center rounded-full border"
                        style={{ borderColor: `${accentColor}33`, color: accentColor, backgroundColor: `${accentColor}10` }}
                      >
                        {suggestion.kind === 'recent' ? <Clock3 size={12} /> : <Search size={12} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[11px] font-medium text-white">{suggestion.label}</span>
                        {suggestion.hint && (
                          <span className="block truncate text-[8px] font-mono uppercase tracking-[0.18em] text-white/40">
                            {suggestion.hint}
                          </span>
                        )}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Sub-type filters */}
          <div className="hidden lg:flex items-center gap-1">
              {TYPE_FILTERS.map((f) => (
                <button
                  key={f}
                  onClick={() => setTypeFilter(f)}
                  className={`px-2.5 py-1 text-[9px] font-mono uppercase tracking-wider rounded-full transition-colors whitespace-nowrap ${typeFilter === f ? 'text-white border border-white/20 bg-white/10' : 'bg-transparent text-white/40 hover:text-white/80'
                    }`}
                >
                  {f}
                </button>
              ))}
            </div>

          <div className="hidden flex-1 sm:block" />

          {/* Grid / List toggle */}
          <div className="flex items-center gap-0.5 bg-white/[0.04] border border-white/10 rounded-md p-0.5">
            <button
              onClick={() => changeViewMode('grid')}
              aria-label="Grid view"
              aria-pressed={viewMode === 'grid'}
              className={`tap grid size-11 place-items-center rounded transition-colors ${viewMode === 'grid' ? 'bg-white/20 text-white' : 'text-white/40 hover:text-white/80'}`}
            >
              <LayoutGrid size={13} />
            </button>
            <button
              onClick={() => changeViewMode('list')}
              aria-label="List view"
              aria-pressed={viewMode === 'list'}
              className={`tap grid size-11 place-items-center rounded transition-colors ${viewMode === 'list' ? 'bg-white/20 text-white' : 'text-white/40 hover:text-white/80'}`}
            >
              <List size={13} />
            </button>
          </div>

          {/* Secondary actions — quiet ghost icons so only Cart carries
              accent weight (Untitled-calm: one primary action, the rest
              recede). DJ Mode shows the accent only while active. */}
          {/* DJ Mode — continuous harmonic-compatible mix of the catalogue */}
          <button
            onClick={handleDjMode}
            title="DJ Mode — play a continuous, key-matched mix"
            aria-label="DJ Mode"
            aria-pressed={djActive}
            className="tap hidden sm:flex w-9 h-9 items-center justify-center rounded-full transition-colors"
            style={djActive
              ? { backgroundColor: accentColor, color: '#090907' }
              : { color: 'rgba(255,255,255,0.6)' }}
          >
            <Disc3 size={15} className={djActive ? 'animate-[spin_3s_linear_infinite]' : ''} />
          </button>

          {/* Copy store link */}
          <button
            onClick={handleCopyLink}
            title="Copy store link"
            aria-label="Copy store link"
            className="tap hidden sm:flex w-9 h-9 items-center justify-center rounded-full text-white/60 hover:text-white transition-colors"
          >
            <Link2 size={15} />
          </button>

          {/* Cart — the one prominent action */}
          <button
            onClick={() => setIsOpen(true)}
            aria-label={`Cart${items.length > 0 ? ` (${items.length})` : ''}`}
            className="tap hidden min-h-11 items-center gap-2 rounded-full px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider text-black transition-opacity hover:opacity-90 disabled:opacity-40 sm:flex"
            style={{ backgroundColor: accentColor }}
            disabled={items.length === 0}
          >
            <ShoppingCart size={13} />
            <span className="hidden sm:inline">Cart</span>
            {items.length > 0 && (
              <span className="bg-black text-white text-[9px] font-mono rounded-full w-4 h-4 flex items-center justify-center">
                {items.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* ── Main layout: sidebar + beat listing ──────────────────
          1600px max — wider than the previous 1400 so list-view rows
          breathe and the grid can comfortably fit 4 columns on
          standard laptops. Sidebar stays sticky on the left. */}
      <div className="max-w-[1600px] mx-auto px-4 md:px-8 py-10 md:py-14 flex gap-6 md:gap-8 items-start">

        {/* Left sidebar — sticky, visible on lg+.
            Suppressed entirely when the catalogue has nothing in it: six
            filter groups (sort, type, genre, mood, key, scale, BPM) offering
            to narrow zero results is noise, and it pushed the "no beats yet"
            message off-centre. Keyed on the unfiltered catalogue, not on
            `filtered`, so a search that legitimately returns nothing still
            keeps the controls needed to undo it. Gated on `!loading` too, so
            the sidebar isn't yanked out and popped back in while the first
            fetch is still in flight — that would be a layout shift on every
            visit, which is worse than the noise it removes. */}
        {(loading || tracks.length > 0) && (
        <StoreSidebar
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          totalResults={filtered.length}
          searchQuery={debouncedSearch}
          clearSearch={() => {
            setSearch('');
            setDebouncedSearch('');
          }}
          genreFilter={genreFilter}
          setGenreFilter={setGenreFilter}
          moodFilter={moodFilter}
          setMoodFilter={setMoodFilter}
          keyFilter={keyFilter}
          setKeyFilter={setKeyFilter}
          scaleFilter={scaleFilter}
          setScaleFilter={setScaleFilter}
          bpmMin={bpmMin}
          setBpmMin={setBpmMin}
          bpmMax={bpmMax}
          setBpmMax={setBpmMax}
          bpmRange={bpmRange}
          priceMin={priceMin}
          setPriceMin={setPriceMin}
          priceMax={priceMax}
          setPriceMax={setPriceMax}
          priceRange={priceRange}
          typeFilter={typeFilter}
          setTypeFilter={setTypeFilter}
          freeOnly={freeOnly}
          setFreeOnly={setFreeOnly}
          favoritesOnly={favoritesOnly}
          setFavoritesOnly={setFavoritesOnly}
          favoritesCount={wishlist.count}
          newThisWeek={newThisWeek}
          setNewThisWeek={setNewThisWeek}
          durationBucket={durationBucket}
          setDurationBucket={setDurationBucket}
          sortBy={sortBy}
          setSortBy={setSortBy}
          hasActiveFilters={hasActiveFilters}
          onReset={resetFilters}
          availableGenres={availableGenres}
          availableMoods={availableMoods}
          availableKeys={availableKeys}
          accentColor={accentColor}
        />
        )}

        {/* Main content */}
        <div className="flex-1 min-w-0">
          {loading ? (
            viewMode === 'grid' ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-4">
                {Array.from({ length: 6 }).map((_, i) => <BeatCardSkeleton key={i} />)}
              </div>
            ) : (
              <div className="space-y-1">
                {Array.from({ length: 8 }).map((_, i) => <BeatListRowSkeleton key={i} />)}
              </div>
            )
          ) : filtered.length === 0 ? (
            <div className="px-4 py-24 text-center sm:py-32 border border-dashed border-white/10 rounded-lg">
              <Music size={28} className="text-white/40 mx-auto mb-3" />
              <p className="text-sm text-white mb-1">
                {tracks.length === 0 ? 'No beats in the store yet' : 'No beats match your filters'}
              </p>
              <p className="mx-auto max-w-md text-[11px] text-white/40">
                {tracks.length === 0 ? 'Check back soon.' : 'Try adjusting or resetting filters.'}
              </p>
              {tracks.length > 0 && emptyStateSuggestions.length > 0 && (
                <div className="mx-auto mt-5 flex max-w-lg flex-wrap items-center justify-center gap-2">
                  {emptyStateSuggestions.map((suggestion) => (
                    <button
                      key={`${suggestion.kind}-${suggestion.value}`}
                      type="button"
                      onClick={() => applyEmptyStateSuggestion(suggestion)}
                      className="tap min-h-10 rounded-full border border-white/10 bg-white/[0.04] px-3 text-[9px] font-mono uppercase tracking-[0.16em] text-white/80 transition-colors hover:border-[#FFFFFF]/40 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                    >
                      Browse {suggestion.label}
                    </button>
                  ))}
                </div>
              )}
              {hasActiveFilters && (
                <button onClick={resetFilters} className="tap mt-5 min-h-10 px-3 text-[10px] font-mono uppercase tracking-wider text-white hover:text-white transition-colors">
                  Reset filters
                </button>
              )}
            </div>
          ) : (
            <>
              {viewMode === 'grid' ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5">
                  {filtered.map((t) =>
                    // Remix tracks get the Bandcamp release-card layout to
                    // stand out in the mixed grid; regular beats keep BeatCard.
                    t.type === 'remix' ? (
                      <div key={t.id} className="store-card-enter">
                      <BandcampRemixCard
                        track={t as unknown as Track}
                        creatorName={creator?.display_name ?? null}
                        priceLease={priceFor(t, 'lease')}
                        priceExclusive={priceFor(t, 'exclusive')}
                        licenseCount={licenses.length}
                        lowestLicensePrice={lowestLicensePrice}
                        isCurrent={currentTrack?.id === t.id}
                        isPlaying={isPlaying && currentTrack?.id === t.id}
                        isPreview={previewTrack?.id === t.id}
                        onPlay={() => handlePlay(t)}
                        onPreview={() => setPreviewTrack(previewTrack?.id === t.id ? null : t)}
                        onAddLease={() => addToCart(t, 'lease')}
                        onAddExclusive={() => addToCart(t, 'exclusive')}
                        onFreeDownload={() => setFreeDownloadTrack(t)}
                        accentColor={accentColor}
                        isWishlisted={wishlist.has(t.id)}
                        onToggleWishlist={() => wishlist.toggle(t.id)}
                        recentSales={momentumByTrack[t.id]}
                      />
                      </div>
                    ) : (
                      <div key={t.id} className="store-card-enter">
                      <BeatCard
                        track={t}
                        allTracks={filtered}
                        priceLease={priceFor(t, 'lease')}
                        priceExclusive={priceFor(t, 'exclusive')}
                        licenseCount={licenses.length}
                        lowestLicensePrice={lowestLicensePrice}
                        isCurrent={currentTrack?.id === t.id}
                        isPlaying={isPlaying && currentTrack?.id === t.id}
                        isPreview={previewTrack?.id === t.id}
                        onPlay={getGridPlayHandler(t)}
                        onPreview={getGridPreviewHandler(t)}
                        onAddLease={getGridAddLeaseHandler(t)}
                        onAddExclusive={getGridAddExclusiveHandler(t)}
                        onFreeDownload={getGridFreeDownloadHandler(t)}
                        accentColor={accentColor}
                        isWishlisted={wishlist.has(t.id)}
                        onToggleWishlist={getGridWishlistHandler(t)}
                        recentSales={momentumByTrack[t.id]}
                      />
                      </div>
                    ),
                  )}
                </div>
              ) : (
                // List view — Apple-UI rows on a glass shell with the
                // hovered row's cover fading in as a blurred backdrop
                // (carryover from the deprecated MusicPortfolio embedded
                // mode the user asked us to replace).
                <StoreListView
                  tracks={filtered}
                  accentColor={accentColor}
                  currentTrackId={currentTrack?.id ?? null}
                  isPlaying={isPlaying}
                  isPreviewId={previewTrack?.id ?? null}
                  priceFor={priceFor}
                  onPlay={(t) => handlePlay(t)}
                  onPreview={(t) => setPreviewTrack(previewTrack?.id === t.id ? null : t)}
                  onAddLease={(t) => addToCart(t, 'lease')}
                  onAddExclusive={(t) => addToCart(t, 'exclusive')}
                  licenseCount={licenses.length}
                  lowestLicensePrice={lowestLicensePrice}
                  onFreeDownload={(t) => setFreeDownloadTrack(t)}
                  isWishlisted={(id) => wishlist.has(id)}
                  onToggleWishlist={(id) => wishlist.toggle(id)}
                  momentumByTrack={momentumByTrack}
                />
              )}

              {canLoadMore(pageInfo, tracks.length) && (
                <div className="mt-8 flex justify-center">
                  <button
                    type="button"
                    onClick={loadMoreTracks}
                    disabled={loadingMore}
                    aria-busy={loadingMore}
                    className="tap inline-flex min-h-11 items-center justify-center rounded-lg border border-white/10 bg-white/[0.06] px-6 text-[10px] font-mono uppercase tracking-[0.2em] text-white/80 transition-colors hover:border-white/20 hover:bg-white/[0.10] disabled:cursor-wait disabled:opacity-40"
                  >
                    {loadingMore ? 'Loading beats...' : 'Load more beats'}
                  </button>
                </div>
              )}

              {/* The cap, not the catalogue, ended the list. Say so, and point at
                  the filters — they run across the whole catalogue server-side,
                  so narrowing finds a beat that another page of scrolling
                  would not. */}
              {loadMoreCapped && pageInfo.hasMore && (
                <p className="mt-8 text-center text-[11px] text-white/60" role="status">
                  Showing the first {tracks.length} beats. Narrow it down with the filters to find the rest.
                </p>
              )}
            </>
          )}
        </div>
      </div>

      {/* ── Retention strips ─────────────────────────────────────── */}
      <RecommendationsStrip
        label="More from this producer"
        tracks={moreFromProducer}
        accentColor={accentColor}
        currentTrackId={currentTrack?.id ?? null}
        isPlaying={isPlaying}
        priceFor={(t, k) => priceFor(t, k)}
        onPlay={(t) => handlePlay(t)}
        onPreview={(t) => setPreviewTrack(previewTrack?.id === t.id ? null : t)}
      />

      {/* ── Contact form ─────────────────────────────────────────── */}
      <StoreContactForm creator={creator} accentColor={accentColor} />

      <StoreTrustRail accentColor={accentColor} />

      {/* ── Store footer ─────────────────────────────────────────── */}
      <div className="border-t border-white/10 mt-4 py-6 px-4 md:px-12">
        <div className="max-w-[1400px] mx-auto flex flex-wrap items-center justify-between gap-4">
          <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/40">
            © {new Date().getFullYear()} {creator?.display_name || 'Beat Store'}
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <Link
              href={isSignedIn ? '/store/account/me' : '/store/account'}
              className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/40 hover:text-white/80 transition-colors"
            >
              Buyer account
            </Link>
            <Link
              href="/store/orders"
              className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/40 hover:text-white/80 transition-colors"
            >
              Order history / Re-download
            </Link>
          </div>
        </div>
      </div>

      {/* ── Beat preview drawer ──────────────────────────────────── */}
      {previewTrack && (
        <BeatPreviewDrawer
          track={previewTrack}
          allTracks={filtered}
          licenses={licenses}
          priceLease={priceFor(previewTrack, 'lease')}
          priceExclusive={priceFor(previewTrack, 'exclusive')}
          isCurrent={currentTrack?.id === previewTrack.id}
          isPlaying={isPlaying && currentTrack?.id === previewTrack.id}
          progress={progress}
          onPlay={() => handlePlay(previewTrack)}
          onAddLease={() => addToCart(previewTrack, 'lease')}
          onAddExclusive={() => addToCart(previewTrack, 'exclusive')}
          onAddLicense={(license) => addLicenseToCart(previewTrack, license)}
          onFreeDownload={() => setFreeDownloadTrack(previewTrack)}
          onClose={() => setPreviewTrack(null)}
          onSelectTrack={(t) => setPreviewTrack(t)}
          accentColor={accentColor}
        />
      )}

      {/* ── Free download modal ──────────────────────────────────── */}
      {freeDownloadTrack && (
        <FreeDownloadModal
          track={freeDownloadTrack}
          onClose={() => setFreeDownloadTrack(null)}
          accentColor={accentColor}
        />
      )}

      <style>{`
        .no-scrollbar::-webkit-scrollbar{display:none}
        .no-scrollbar{-ms-overflow-style:none;scrollbar-width:none}
        @keyframes beat-pulse{0%,100%{box-shadow:0 0 0 1px var(--pulse-clr,rgba(231,215,190,0.2))}50%{box-shadow:0 0 0 3px var(--pulse-clr,rgba(231,215,190,0.15))}}
      `}</style>
    </div>
    </ArtworkThemeProvider>
  );
}
