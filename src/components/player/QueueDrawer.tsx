'use client';

import { compactKeyLabel } from '@/lib/audio/key-normalize';
import { memo, useMemo, useState } from 'react';
import { Track } from '@/lib/types';
import { ChevronLeft, ChevronRight, Play, Pause, Music, Trash2, Minus, History as HistoryIcon, ArrowRight, GripVertical } from '@/lib/ui/silverline';
import { usePlayer } from '@/hooks/usePlayer';
import { Modal } from '@/components/ui/Modal';
import { ArtworkFallback } from '@/components/ui/ArtworkFallback';

interface QueueDrawerProps {
  onClose: () => void;
}

export function QueueDrawer({ onClose }: QueueDrawerProps) {
  const queue = usePlayer(s => s.queue);
  const history = usePlayer(s => s.history);
  const currentTrack = usePlayer(s => s.currentTrack);
  const setTrack = usePlayer(s => s.setTrack);
  const togglePlay = usePlayer(s => s.togglePlay);
  const isPlaying = usePlayer(s => s.isPlaying);
  const clearQueue = usePlayer(s => s.clearQueue);
  const currentIndex = currentTrack
    ? queue.findIndex((t) => t.id === currentTrack.id)
    : -1;
  const upNextCount = currentIndex >= 0 ? queue.length - currentIndex - 1 : queue.length;

  return (
    <Modal
      open
      onClose={onClose}
      title="Play queue"
      description={`${upNextCount} up next · ${history.length} played`}
      size="sm"
      placement="center"
      className="!rounded-[20px] !bg-neutral-950/85 [--text-primary:white] [--text-readable:#aaa] [--border:#ffffff18] backdrop-blur-2xl [&>div:first-child]:bg-transparent [&_h2]:font-heading [&_h2]:text-base [&_h2]:tracking-normal [&_p]:font-mono [&_p]:text-[10px] shadow-[0_28px_90px_rgba(0,0,0,0.62),inset_0_1px_0_rgba(255,255,255,0.04)]"
      contentClassName="!p-0 [scrollbar-color:#555_transparent] [scrollbar-width:thin]"
    >
      <div>
        {/* Three distinct sections so the user's mental model maps
              1:1 onto what they're seeing — was previously one merged
              "Queue" list with the current track marked inline, which
              made "Up Next" effectively invisible. */}

        {/* 1. Now Playing — the active track. Always its own card so
                 the user can spot it without scanning. */}
        {currentTrack && (
          <Section title="Now playing" icon={<Play size={10} fill="currentColor" />}>
            <Row
              track={currentTrack}
              isCurrent
              isPlaying={isPlaying}
              onPlay={togglePlay}
              onRemove={null}
            />
          </Section>
        )}

        {(currentTrack || queue.length > 0) && (
          <UpNext key={currentTrack?.id} queue={queue} start={currentIndex + 1} />
        )}

        {/* 3. Recently played — the history stack, newest first. */}
        {history.length > 0 && (
          <Section title="Recently played" count={history.length} icon={<HistoryIcon size={11} />}>
            {history
              .slice()
              .reverse()
              .slice(0, 20)
              .map((t, i) => (
                <Row
                  key={`hist-${t.id}-${i}`}
                  track={t}
                  muted
                  onPlay={() => setTrack(t)}
                  onRemove={null}
                />
              ))}
          </Section>
        )}

        {!currentTrack && queue.length === 0 && history.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-white/60 text-center px-10">
            <Music size={36} className="mb-5 opacity-20" />
            <p className="text-[10px] font-bold uppercase tracking-[0.3em]">Queue is currently empty</p>
            <p className="text-[9px] uppercase tracking-widest mt-2 leading-relaxed">
              Select a project or track from your library to begin playback.
            </p>
          </div>
        )}
      </div>

      {queue.length > 0 && (
        <div className="flex justify-center border-t border-white/10 px-5 py-3">
          <button
            onClick={clearQueue}
            className="workspace-pill tap flex items-center gap-2 rounded-full border border-white/20 px-4 py-2 font-mono text-[9px] uppercase tracking-wider text-white/60 hover:border-white/30 hover:text-white"
            title="Clear queue"
          >
            <Trash2 size={10} /> Clear queue
          </button>
        </div>
      )}

    </Modal>
  );
}

const PAGE_SIZE = 8;

// Keep the absolute index alongside each match. Filtering and paging must
// never change which two tracks a drag moves in the original queue.
const UpNext = memo(function UpNext({ queue, start }: { queue: Track[]; start: number }) {
  const setTrack = usePlayer(s => s.setTrack);
  const removeFromQueue = usePlayer(s => s.removeFromQueue);
  const reorderQueue = usePlayer(s => s.reorderQueue);
  const [query, setQuery] = useState('');
  const [requestedPage, setPage] = useState(0);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dropTo, setDropTo] = useState<number | null>(null);

  const matches = useMemo(() => {
    const term = query.trim().toLowerCase();
    const indices = [];
    for (let i = start; i < queue.length; i++) {
      if (!term || queue[i].title.toLowerCase().includes(term)) indices.push(i);
    }
    return indices;
  }, [queue, start, query]);

  const pages = Math.ceil(matches.length / PAGE_SIZE);
  const page = Math.max(0, Math.min(requestedPage, pages - 1));
  const offset = page * PAGE_SIZE;
  const clearDrag = () => { setDragFrom(null); setDropTo(null); };

  return (
    <Section title="Up next" count={queue.length - start} icon={<ArrowRight size={11} />}
      empty={start === queue.length ? 'Nothing else queued.' : null}>
      {(queue.length - start > PAGE_SIZE || query) && (
        <div className="flex items-center gap-1 pb-1 text-white/80">
          <input type="search" aria-label="Search upcoming tracks" placeholder="Search"
            className="h-9 min-w-0 flex-1 rounded-full border border-white/15 bg-white/5 px-3 font-mono text-base placeholder:text-xs sm:text-xs"
            value={query} onChange={event => { setQuery(event.target.value); setPage(0); }} />
          {pages > 1 && (
            <>
              <button type="button" className="grid size-9 place-items-center rounded-full hover:bg-white/10 disabled:opacity-30"
                disabled={!page} aria-label="Previous queue page" onClick={() => setPage(page - 1)}>
                <ChevronLeft size={15} />
              </button>
              <select aria-label="Queue page" value={page} onChange={event => setPage(Number(event.target.value))}
                className="h-9 rounded-lg bg-neutral-900 px-1 font-mono text-[10px] tabular-nums">
                {Array.from({ length: pages }, (_, i) => <option key={i} value={i}>{i + 1} / {pages}</option>)}
              </select>
              <button type="button" className="grid size-9 place-items-center rounded-full hover:bg-white/10 disabled:opacity-30"
                disabled={page >= pages - 1} aria-label="Next queue page" onClick={() => setPage(page + 1)}>
                <ChevronRight size={15} />
              </button>
            </>
          )}
        </div>
      )}
      <div role="status" className={matches.length ? 'sr-only' : 'px-2 py-3 text-xs text-white/70'}>
        {matches.length ? `Showing ${offset + 1} to ${Math.min(offset + PAGE_SIZE, matches.length)} of ${matches.length} upcoming tracks` : 'No matching tracks.'}
      </div>
      {matches.slice(offset, offset + PAGE_SIZE).map(index => {
        const track = queue[index];
        return (
          <div key={track.id} draggable
            onDragStart={() => setDragFrom(index)}
            onDragOver={event => { event.preventDefault(); setDropTo(index); }}
            onDrop={event => {
              event.preventDefault();
              if (dragFrom !== null && dragFrom !== index) reorderQueue(dragFrom, index);
              clearDrag();
            }}
            onDragEnd={clearDrag}
            className={dragFrom === index ? 'opacity-40' : dragFrom !== null && dropTo === index ? 'ring-1 ring-white/60 rounded-lg' : ''}>
            <Row track={track} dragHandle onPlay={() => setTrack(track)} onRemove={() => removeFromQueue(track.id)} />
          </div>
        );
      })}
    </Section>
  );
});

function Section({
  title,
  count,
  icon,
  empty,
  children,
}: {
  title: string;
  count?: number;
  icon?: React.ReactNode;
  empty?: string | null;
  children?: React.ReactNode;
}) {
  return (
    <div className="px-3 py-2 border-b border-white/10 last:border-b-0">
      <div className="flex items-center gap-2 px-2 mb-2">
        {icon}
        <h3 className="font-mono text-[10px] font-semibold uppercase tracking-wider text-white/80">{title}</h3>
        {count !== undefined && (
          <span className="text-[9px] font-mono text-white/60">{count}</span>
        )}
      </div>
      {empty ? (
        <p className="text-[10px] text-white/60 px-3 py-4 leading-relaxed">{empty}</p>
      ) : (
        <div className="space-y-0.5">{children}</div>
      )}
    </div>
  );
}

function Row({
  track,
  isCurrent,
  isPlaying,
  muted,
  dragHandle,
  onPlay,
  onRemove,
}: {
  track: Track;
  isCurrent?: boolean;
  isPlaying?: boolean;
  muted?: boolean;
  dragHandle?: boolean;
  onPlay: () => void;
  onRemove: (() => void) | null;
}) {
  const durationSeconds = track.duration_seconds ?? 0;

  return (
    <div
      className={`group relative flex items-center gap-2 py-1 px-1.5 min-h-11 rounded-lg border cursor-pointer transition-all ${
        isCurrent
          ? 'bg-gradient-to-r from-white/10 to-transparent border-white/15'
          : muted
            ? 'bg-transparent border-transparent hover:bg-white/10 opacity-70 hover:opacity-100'
            : 'bg-transparent border-transparent hover:bg-neutral-900 hover:border-white/10'
      }`}
    >
      <button type="button" onClick={onPlay} aria-label={`${isCurrent && isPlaying ? 'Pause' : 'Play'} ${track.title}`}
        className="absolute inset-0 z-10 rounded-lg focus-visible:ring-2 focus-visible:ring-white/60" />
      {dragHandle && (
        <GripVertical size={12} className="hidden sm:block text-white/30 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity cursor-grab active:cursor-grabbing" />
      )}
      <div className={`${isCurrent ? "size-12" : "size-9"} bg-neutral-900 rounded-lg overflow-hidden shrink-0 border border-white/10 relative`}>
        <ArtworkFallback src={track.cover_url} seed={track.id} kind="track" sizes="48px" className="w-full h-full object-cover">
          <Music size={14} aria-hidden />
        </ArtworkFallback>
      </div>

      <div className="flex-1 min-w-0">
        <h4 title={track.title} className={`font-mono text-[11px] sm:text-xs font-semibold leading-snug tracking-tight truncate ${
          isCurrent ? 'text-white' : muted ? 'text-white/80' : 'text-white'
        }`}>
          {track.title}
        </h4>
        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
          <span className="hidden sm:inline text-[9px] text-white/60 uppercase font-mono tracking-normal">{track.type}</span>
          {track.bpm && (
            <span className="text-[9px] font-mono text-white/60 tabular-nums">{track.bpm} bpm</span>
          )}
          {track.key && (
            <span className="text-[9px] font-mono font-semibold px-1 rounded text-white/85 bg-white/10">
              {compactKeyLabel(track.key, track.scale)}
            </span>
          )}
          {durationSeconds > 0 && (
            <span className="text-[9px] font-mono text-white/60 tabular-nums ml-auto">
              {Math.floor(durationSeconds / 60)}:{String(Math.floor(durationSeconds % 60)).padStart(2, '0')}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
        <span className="text-white/65 p-1" aria-hidden>
          {isCurrent && isPlaying ? <Pause size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" />}
        </span>
        {onRemove && (
          <button
            onClick={(e) => { e.stopPropagation(); onRemove(); }}
            className="relative z-20 text-white/70 hover:text-white p-2 rounded-full border border-white/15"
            aria-label={`Remove ${track.title} from queue`} title="Remove from queue"
          >
            <Minus size={12} />
          </button>
        )}
      </div>
    </div>
  );
}
