'use client';

import { useRef, useEffect, useCallback, useState, useSyncExternalStore } from 'react';
import { gsap } from 'gsap';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';
import { ArtworkFallback } from '@/components/ui/ArtworkFallback';
import { TagOverflowChip } from '@/components/ui/TagOverflowToggle';
import { hiddenTagsTitle, splitTags, TAG_LIMIT_ROW } from '@/lib/ui/tag-overflow';
import { ActionMenu, type MenuSection } from '@/components/ui/ActionMenu';

gsap.registerPlugin(ScrambleTextPlugin);

export interface PortfolioTrack {
    id: string;
    title: string;
    artist: string;
    type: string;
    cover_url: string | null;
    bpm?: number | null;
    key?: string | null;
    scale?: string | null;
    year: string;
    // ── Store-only extras (rendered only when variant === 'embedded'). All
    //    optional so /library calls don't break. They sit in a right-side
    //    cluster where the background-gradient is most transparent so the
    //    hover-cover image still reads through. ─────────────────────────────
    priceLease?: number | null;
    priceExclusive?: number | null;
    freeDownload?: boolean;
    durationSeconds?: number | null;
    tags?: string[];
}

interface MusicPortfolioProps {
    tracks: PortfolioTrack[];
    onTrackPlay: (trackId: string) => void;
    currentTrackId?: string | null;
    isPlaying?: boolean;
    /** Optional callback so the portfolio shows a floating "exit" chip. */
    onExit?: () => void;
    /**
     * 'fullbleed' (default) — fills the viewport, vertically centers the
     * list, dark gradient background that fades cover art in on hover.
     * Used by /library portfolio view.
     *
     * 'embedded' — sized by content (min-h-[480px]), no vertical centering,
     * works inside the existing page chrome. Used by /store list view so
     * the hero / filters / view toggle above it stay put.
     */
    variant?: 'fullbleed' | 'embedded';
    /** Optional secondary click handler — e.g. open a preview drawer in the
     *  store. Distinct from onTrackPlay so the parent can choose whether
     *  clicking a row plays it, opens it, or both. */
    onTrackOpen?: (trackId: string) => void;
    /** Optional wishlist plumbing. When `isWishlisted` is provided, the
     *  embedded row renders a heart in the right-side cluster. */
    isWishlisted?: (trackId: string) => boolean;
    onToggleWishlist?: (trackId: string) => void;
    /** Optional per-row ⋯ menu. The library passes it; the storefront does
     *  not, so visitors never get one. A row whose sections resolve to no
     *  visible items renders no trigger (ActionMenu's own rule). */
    trackMenuSections?: (trackId: string) => MenuSection[];
}

function fmtDuration(secs: number | null | undefined): string {
    if (secs == null || !Number.isFinite(secs)) return '—';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
}

function usePrefersReducedMotion(): boolean {
    return useSyncExternalStore(
        (onStoreChange) => {
            const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
            mq.addEventListener('change', onStoreChange);
            return () => mq.removeEventListener('change', onStoreChange);
        },
        () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        () => false,
    );
}

export default function MusicPortfolio({
    tracks,
    onTrackPlay,
    currentTrackId,
    isPlaying,
    onExit,
    variant = 'fullbleed',
    onTrackOpen,
    isWishlisted,
    onToggleWishlist,
    trackMenuSections,
}: MusicPortfolioProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const bgRef = useRef<HTMLDivElement>(null);
    const rowRefs = useRef<Map<string, HTMLDivElement>>(new Map());
    const titleRefs = useRef<Map<string, HTMLSpanElement>>(new Map());
    const idleTimelineRef = useRef<gsap.core.Timeline | null>(null);
    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const lastHoveredRef = useRef<string | null>(null);
    const [hoveredId, setHoveredId] = useState<string | null>(null);
    const prefersReduced = usePrefersReducedMotion();

    // Background image transition on hover
    useEffect(() => {
        if (!bgRef.current) return;
        const track = hoveredId ? tracks.find((t) => t.id === hoveredId) : null;
        const url = track?.cover_url;

        gsap.to(bgRef.current, {
            duration: 0.6,
            ease: 'power2.out',
            opacity: url ? 1 : 0,
            scale: 1,
            overwrite: 'auto',
        });

        if (url) {
            bgRef.current.style.backgroundImage = `url(${url})`;
        }
    }, [hoveredId, tracks]);

    // Idle animation — rows pulse in sequence when no row has been hovered for 4s
    useEffect(() => {
        if (prefersReduced || tracks.length === 0) return;

        const buildIdle = () => {
            if (idleTimelineRef.current) {
                idleTimelineRef.current.kill();
                idleTimelineRef.current = null;
            }
            rowRefs.current.forEach((row) => {
                gsap.set(row, { opacity: 1 });
            });

            const tl = gsap.timeline({ repeat: -1, yoyo: true, paused: true });
            tracks.forEach((track, i) => {
                const row = rowRefs.current.get(track.id);
                if (!row) return;
                tl.to(
                    row,
                    { opacity: 0.35, duration: 1.2, ease: 'power1.inOut' },
                    i * 0.4,
                );
            });
            idleTimelineRef.current = tl;
            tl.play();
        };

        buildIdle();

        return () => {
            if (idleTimelineRef.current) {
                idleTimelineRef.current.kill();
                idleTimelineRef.current = null;
            }
        };
    }, [tracks, prefersReduced]);

    const killIdle = useCallback(() => {
        if (idleTimelineRef.current) {
            idleTimelineRef.current.pause();
            idleTimelineRef.current.progress(0);
        }
        rowRefs.current.forEach((row) => {
            gsap.set(row, { opacity: 1 });
        });
    }, []);

    const startIdleDebounce = useCallback(() => {
        if (prefersReduced) return;
        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => {
            if (idleTimelineRef.current) {
                idleTimelineRef.current.restart();
            }
        }, 4000);
    }, [prefersReduced]);

    // Handle row hover — GSAP scramble on title (skipped in embedded mode,
    // where the store wants readable, scannable titles, not a creative effect)
    const handleRowEnter = useCallback(
        (id: string) => {
            if (prefersReduced || variant === 'embedded') {
                setHoveredId(id);
                return;
            }

            killIdle();
            if (debounceRef.current) clearTimeout(debounceRef.current);

            if (lastHoveredRef.current) {
                const prevTitle = titleRefs.current.get(lastHoveredRef.current);
                if (prevTitle) {
                    gsap.killTweensOf(prevTitle);
                    gsap.set(prevTitle, { textContent: prevTitle.dataset.originalText || '' });
                }
            }

            lastHoveredRef.current = id;
            setHoveredId(id);

            const titleSpan = titleRefs.current.get(id);
            if (titleSpan && titleSpan.dataset.originalText) {
                gsap.killTweensOf(titleSpan);
                gsap.to(titleSpan, {
                    duration: 0.8,
                    scrambleText: {
                        text: titleSpan.dataset.originalText,
                        chars: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',
                        revealDelay: 0.2,
                        tweenLength: false,
                    },
                    ease: 'power2.out',
                });
            }
        },
        [killIdle, prefersReduced, variant],
    );

    const handleRowLeave = useCallback(
        (id: string) => {
            setHoveredId(null);
            if (prefersReduced) return;

            const titleSpan = titleRefs.current.get(id);
            if (titleSpan && titleSpan.dataset.originalText) {
                gsap.killTweensOf(titleSpan);
                gsap.set(titleSpan, { textContent: titleSpan.dataset.originalText });
            }

            startIdleDebounce();
        },
        [prefersReduced, startIdleDebounce],
    );

    // Cleanup on unmount
    useEffect(() => {
        const titleNodes = titleRefs.current;
        return () => {
            if (idleTimelineRef.current) {
                idleTimelineRef.current.kill();
                idleTimelineRef.current = null;
            }
            if (debounceRef.current) clearTimeout(debounceRef.current);
            titleNodes.forEach((span) => {
                gsap.killTweensOf(span);
            });
        };
    }, []);

    const sortedTracks = tracks;

    if (sortedTracks.length === 0) {
        return (
            <div className="flex items-center justify-center h-full" style={{ background: '#090909' }}>
                <p className="text-white/60 text-[11px] font-mono uppercase tracking-[0.2em]">No tracks to display</p>
            </div>
        );
    }

    const isEmbedded = variant === 'embedded';

    return (
        <div
            ref={containerRef}
            className={`relative w-full overflow-hidden select-none ${
                isEmbedded ? 'min-h-[480px] rounded-2xl' : 'h-full'
            }`}
            style={{ background: '#090909' }}
        >
            {/* Background image reveal */}
            <div
                ref={bgRef}
                className="absolute inset-0 bg-cover bg-center opacity-0 scale-[1.2] transition-[transform] duration-700 ease-out"
                style={{
                    backgroundImage: 'none',
                    transform: hoveredId ? 'scale(1)' : 'scale(1.2)',
                }}
            />
            {/* Gradient overlay on background */}
            <div
                className="absolute inset-0 pointer-events-none"
                style={{
                    background:
                        'linear-gradient(to right, #090909 0%, rgba(10,10,10,0.6) 50%, rgba(10,10,10,0.3) 100%)',
                }}
            />

            {/* Floating exit chip — only when the parent provides onExit.
                Pinned top-right; keeps the immersive layout but gives the
                user one tap back to the previous view. */}
            {onExit && (
                <button
                    type="button"
                    onClick={onExit}
                    aria-label="Exit portfolio view"
                    className="absolute top-4 right-4 md:top-6 md:right-6 z-20 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/55 backdrop-blur border border-white/[0.08] text-[10px] font-mono uppercase tracking-[0.2em] text-white/80 hover:text-white hover:border-white/[0.18] transition-colors"
                >
                    <svg width="10" height="10" viewBox="0 0 10 10" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                        <path d="M2 2L8 8M8 2L2 8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                    </svg>
                    Exit
                </button>
            )}

            {/* Track list */}
            <div className={`relative z-10 ${isEmbedded ? '' : 'h-full overflow-y-auto'}`}>
                <div className={`flex flex-col ${
                    isEmbedded
                        ? 'px-4 md:px-8 py-6'
                        : 'min-h-full justify-center px-8 md:px-16 lg:px-24 xl:px-32'
                }`}>
                    {sortedTracks.map((track, idx) => {
                        const isCurrent = track.id === currentTrackId;
                        const isHovered = hoveredId === track.id;

                        return (
                            <div
                                key={track.id}
                                ref={(el) => {
                                    if (el) rowRefs.current.set(track.id, el);
                                    else rowRefs.current.delete(track.id);
                                }}
                                onClick={() => {
                                    // onTrackOpen wins when provided (e.g. store
                                    // wants to surface the preview drawer); falls
                                    // back to plain play behavior used by /library.
                                    if (onTrackOpen) onTrackOpen(track.id);
                                    else onTrackPlay(track.id);
                                }}
                                onMouseEnter={() => handleRowEnter(track.id)}
                                onMouseLeave={() => handleRowLeave(track.id)}
                                className={`
                  group flex items-center gap-4 md:gap-6 lg:gap-8 py-3 md:py-4 cursor-pointer
                  border-b border-white/10 transition-colors duration-300
                  ${isHovered ? 'text-white' : 'text-white/80'}
                  ${isCurrent ? 'text-white' : ''}
                `}
                                style={{ opacity: 1 }}
                            >
                                {/* Index / now-playing indicator */}
                                <div className="w-6 shrink-0 flex items-center justify-center">
                                    {isCurrent && isPlaying ? (
                                        <span className="relative flex h-2.5 w-2.5">
                                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
                                            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-white" />
                                        </span>
                                    ) : (
                                        <span
                                            className={`text-[11px] font-mono tabular-nums ${isHovered ? 'text-white' : 'text-white/60'
                                                }`}
                                        >
                                            {String(idx + 1).padStart(2, '0')}
                                        </span>
                                    )}
                                </div>

                                {/* Cover art thumbnail — clicking plays the
                                    track regardless of whether the row's
                                    primary click opens the preview drawer. */}
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onTrackPlay(track.id);
                                    }}
                                    aria-label={`${isCurrent && isPlaying ? 'Pause' : 'Play'} ${track.title}`}
                                    className="size-11 md:size-14 shrink-0 rounded-xl overflow-hidden relative group/cover ring-1 ring-white/15"
                                >
                                    <ArtworkFallback src={track.cover_url} seed={track.id} kind="track" sizes="56px" className="object-cover" />
                                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover/cover:opacity-100 transition-opacity flex items-center justify-center">
                                        {isCurrent && isPlaying ? (
                                            <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor" className="text-white" aria-hidden="true">
                                                <rect x="2" y="1.5" width="2" height="7" rx="0.5" />
                                                <rect x="6" y="1.5" width="2" height="7" rx="0.5" />
                                            </svg>
                                        ) : (
                                            <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor" className="text-white ml-0.5" aria-hidden="true">
                                                <path d="M2 1.5L8.5 5L2 8.5V1.5Z" />
                                            </svg>
                                        )}
                                    </div>
                                </button>

                                {/* Title */}
                                <div className="flex-1 min-w-0">
                                    <span
                                        ref={(el) => {
                                            if (el) {
                                                titleRefs.current.set(track.id, el);
                                                if (!el.dataset.originalText) {
                                                    el.dataset.originalText = track.title;
                                                }
                                            } else {
                                                titleRefs.current.delete(track.id);
                                            }
                                        }}
                                        className={`block text-[13px] md:text-[14px] font-medium tracking-wide truncate ${isEmbedded ? '' : 'font-heading'}`}
                                        data-original-text={track.title}
                                    >
                                        {track.title}
                                    </span>
                                </div>

                                {/* Type */}
                                <span className="hidden md:block text-[11px] font-mono uppercase tracking-[0.2em] text-white/60 group-hover:text-white transition-colors duration-300 w-20 shrink-0">
                                    {track.type}
                                </span>

                                {/* BPM · Key (with minor suffix) */}
                                <span className="hidden sm:block text-[11px] font-mono uppercase tracking-[0.2em] text-white/60 group-hover:text-white transition-colors duration-300 w-24 shrink-0 tabular-nums">
                                    {(track.bpm ?? '-')}{track.key ? ` · ${track.key}${track.scale === 'minor' ? 'm' : ''}` : ''}
                                </span>

                                {/* Year */}
                                <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-white/60 group-hover:text-white transition-colors duration-300 w-12 shrink-0 text-right">
                                    {track.year}
                                </span>

                                {/* Embedded-only extras — store passes price /
                                    duration / tags. Lives on the far right where
                                    the bg gradient is most transparent so the
                                    hover cover image still reads through. */}
                                {isEmbedded && (
                                    <div className="hidden md:flex items-center gap-2.5 shrink-0 pointer-events-none">
                                        {/* Tags — top 2, accent on hover for readability */}
                                        {splitTags(track.tags ?? [], { limit: TAG_LIMIT_ROW, strict: true }).visible.map((tag) => (
                                            <span
                                                key={tag}
                                                className="px-2 py-1 rounded-md text-[10px] font-mono uppercase tracking-[0.15em] text-white/80 bg-white/[0.04] border border-white/[0.08] backdrop-blur-sm"
                                            >
                                                {tag}
                                            </span>
                                        ))}
                                        {(() => {
                                            const more = splitTags(track.tags ?? [], { limit: TAG_LIMIT_ROW, strict: true });
                                            return more.hiddenCount > 0 ? (
                                                <TagOverflowChip count={more.hiddenCount} title={hiddenTagsTitle(more.hidden)} className="font-mono text-[10px] text-white/60" />
                                            ) : null;
                                        })()}
                                        {/* Duration */}
                                        {track.durationSeconds != null && (
                                            <span className="text-[11px] font-mono text-white/80 tabular-nums w-10 text-right">
                                                {fmtDuration(track.durationSeconds)}
                                            </span>
                                        )}
                                        {/* Prices — Free or Lease + Excl side-by-side,
                                            large enough to scan, with semantic colors.
                                            "$X / Excl" feels readable at a glance. */}
                                        {track.freeDownload ? (
                                            <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#dddddd] bg-[#dddddd]/10 border border-[#dddddd]/30 px-2.5 py-1 rounded-md">
                                                Free
                                            </span>
                                        ) : (
                                            <div className="flex items-center gap-1.5">
                                                {track.priceLease != null && (
                                                    <span className="flex flex-col items-center px-2 py-1 rounded-md bg-white/[0.06] border border-white/[0.10] backdrop-blur-sm leading-none">
                                                        <span className="text-[11px] font-bold text-white tabular-nums">${track.priceLease}</span>
                                                        <span className="text-[8px] font-mono uppercase tracking-wider text-white/60 mt-0.5">Lease</span>
                                                    </span>
                                                )}
                                                {track.priceExclusive != null && (
                                                    <span
                                                        className="flex flex-col items-center px-2 py-1 rounded-md leading-none"
                                                        style={{ backgroundColor: '#FFFFFF', color: '#000' }}
                                                    >
                                                        <span className="text-[11px] font-bold tabular-nums">${track.priceExclusive}</span>
                                                        <span className="text-[8px] font-mono uppercase tracking-wider text-black/55 mt-0.5">Excl.</span>
                                                    </span>
                                                )}
                                                {track.priceLease == null && track.priceExclusive == null && (
                                                    <span className="text-[11px] font-mono text-white/40">No price</span>
                                                )}
                                            </div>
                                        )}
                                        {/* Wishlist heart */}
                                        {onToggleWishlist && (
                                            <button
                                                type="button"
                                                onClick={(e) => { e.stopPropagation(); onToggleWishlist(track.id); }}
                                                aria-pressed={!!isWishlisted?.(track.id)}
                                                title={isWishlisted?.(track.id) ? 'Remove from favorites' : 'Add to favorites'}
                                                className={`pointer-events-auto w-7 h-7 rounded-md flex items-center justify-center transition-colors ${
                                                    isWishlisted?.(track.id)
                                                        ? 'text-white'
                                                        : 'text-white/40 hover:text-white/80'
                                                }`}
                                            >
                                                <svg width="13" height="13" viewBox="0 0 24 24" fill={isWishlisted?.(track.id) ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                                    <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.29 1.51 4.04 3 5.5L12 21Z" />
                                                </svg>
                                            </button>
                                        )}
                                    </div>
                                )}

                                {/* Row actions. The wrapper swallows the click
                                    so opening the menu never plays the row. */}
                                {trackMenuSections && (
                                    <div className="shrink-0" onClick={(e) => e.stopPropagation()}>
                                        <ActionMenu
                                            sections={trackMenuSections(track.id)}
                                            align="right"
                                            width={224}
                                            label={`Actions for ${track.title}`}
                                            triggerClassName="flex h-8 w-8 items-center justify-center rounded-full text-white/40 transition-colors hover:bg-white/[0.06] hover:text-white focus-visible:text-white"
                                        />
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
