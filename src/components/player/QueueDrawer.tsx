'use client';

import { StudioMark } from '@/components/ui/StudioMark';

import { useState } from 'react';
import { Track } from '@/lib/types';
import { Play, Music, Trash2, Minus, History as HistoryIcon, ArrowRight, GripVertical } from 'lucide-react';
import { usePlayer } from '@/hooks/usePlayer';
import { Modal } from '@/components/ui/Modal';
import { ArtworkFallback } from '@/components/ui/ArtworkFallback';

interface QueueDrawerProps {
  onClose: () => void;
}

export function QueueDrawer({ onClose }: QueueDrawerProps) {
  const {
    queue,
    history,
    currentTrack,
    setTrack,
    isPlaying,
    removeFromQueue,
    clearQueue,
    reorderQueue,
  } = usePlayer();

  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dropTo, setDropTo] = useState<number | null>(null);

  // The full queue is always shown — splitting it around the cursor created
  // empty "Up next" sections that made the drawer look broken when the user
  // played the last track. We mark the current track inline instead.
  const currentIndex = currentTrack
    ? queue.findIndex((t) => t.id === currentTrack.id)
    : -1;
  const upNextCount = currentIndex >= 0 ? queue.length - currentIndex - 1 : queue.length;

  return (
    <Modal
      open
      onClose={onClose}
      title="Playback Queue"
      description={`${upNextCount} up next · ${history.length} played`}
      icon={<StudioMark name="cells" size={34} />}
      size="md"
      placement="center"
      className="!rounded-[28px] !bg-[#101114]/75 backdrop-blur-2xl [&>div:first-child]:bg-transparent [&_h2]:font-mono [&_h2]:text-xs [&_h2]:tracking-normal [&_p]:font-mono [&_p]:text-[10px] shadow-[0_28px_90px_rgba(0,0,0,0.62),inset_0_1px_0_rgba(255,255,255,0.04)]"
      contentClassName="p-0 custom-scrollbar"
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
              onPlay={() => setTrack(currentTrack)}
              onRemove={null}
            />
          </Section>
        )}

        {/* 2. Up Next — the slice of the queue AFTER the current
                 track. This is what the user actually cares about
                 when they open the queue. */}
        {(() => {
          const upNext = currentIndex >= 0
            ? queue.slice(currentIndex + 1)
            : queue.filter((t) => t.id !== currentTrack?.id);
          return (
            <Section
              title="Up next"
              count={upNext.length}
              icon={<ArrowRight size={11} />}
              empty={
                upNext.length === 0
                  ? currentTrack
                    ? 'Nothing queued after the current track. Click any track from your library to queue it.'
                    : 'Queue is empty. Click any track from your library, project, or playlist to start playback.'
                  : null
              }
            >
              {upNext.map((t, i) => {
                const isDraggingThis = dragFrom === i;
                const isDropTarget = dropTo === i && dragFrom !== null && dragFrom !== i;
                return (
                  <div
                    key={`up-${t.id}-${i}`}
                    draggable
                    onDragStart={() => setDragFrom(i)}
                    onDragOver={(e) => { e.preventDefault(); if (dropTo !== i) setDropTo(i); }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragFrom !== null && dragFrom !== i) {
                        const base = currentIndex >= 0 ? currentIndex + 1 : 0;
                        reorderQueue(base + dragFrom, base + i);
                      }
                      setDragFrom(null);
                      setDropTo(null);
                    }}
                    onDragEnd={() => { setDragFrom(null); setDropTo(null); }}
                    className={`relative transition-opacity ${isDraggingThis ? 'opacity-40' : ''}`}
                  >
                    {isDropTarget && (
                      <div className="absolute -top-px left-2 right-2 h-0.5 bg-white/60 rounded-full z-10 pointer-events-none" />
                    )}
                    <Row
                      track={t}
                      dragHandle
                      onPlay={() => setTrack(t)}
                      onRemove={() => removeFromQueue(t.id)}
                    />
                  </div>
                );
              })}
            </Section>
          );
        })()}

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
          <div className="flex flex-col items-center justify-center py-16 text-white/40 text-center px-10">
            <Music size={36} className="mb-5 opacity-20" />
            <p className="text-[10px] font-bold uppercase tracking-[0.3em]">Queue is currently empty</p>
            <p className="text-[9px] uppercase tracking-widest mt-2 leading-relaxed">
              Select a project or track from your library to begin playback.
            </p>
          </div>
        )}
      </div>

      <style jsx global>{`
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #1f1a10; border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #3d3020; }
      `}</style>
      {queue.length > 0 && (
        <div className="flex justify-center border-t border-white/10 px-5 py-3">
          <button
            onClick={clearQueue}
            className="tap flex items-center gap-2 rounded-full border border-white/20 px-4 py-2 font-mono text-[9px] uppercase tracking-wider text-white/60 hover:border-red-900/40 hover:text-red-400"
            title="Clear queue"
          >
            <Trash2 size={10} /> Clear queue
          </button>
        </div>
      )}

    </Modal>
  );
}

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
    <div className="px-3 py-3 border-b border-[#0D0D0A] last:border-b-0">
      <div className="flex items-center gap-2 px-2 mb-2">
        {icon}
        <h3 className="font-mono text-[10px] font-semibold uppercase tracking-wider text-white/80">{title}</h3>
        {count !== undefined && (
          <span className="text-[9px] font-mono text-white/40">{count}</span>
        )}
      </div>
      {empty ? (
        <p className="text-[10px] text-white/40 px-3 py-4 leading-relaxed">{empty}</p>
      ) : (
        <div className="space-y-1">{children}</div>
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
      className={`group relative flex items-center gap-3 p-2.5 rounded-lg border cursor-pointer transition-all ${
        isCurrent
          ? 'bg-gradient-to-r from-white/10 to-transparent border-white/15'
          : muted
            ? 'bg-transparent border-transparent hover:bg-[#101010] opacity-70 hover:opacity-100'
            : 'bg-transparent border-transparent hover:bg-[#0D0D0A] hover:border-white/10'
      }`}
    >
      <button type="button" onClick={onPlay} aria-label={`Play ${track.title}`}
        className="absolute inset-0 z-10 rounded-lg focus-visible:ring-2 focus-visible:ring-white/60" />
      {dragHandle && (
        <GripVertical size={12} className="text-white/30 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity cursor-grab active:cursor-grabbing" />
      )}
      <div className={`${isCurrent ? "size-20" : "size-12"} bg-[#0D0D0A] rounded-xl overflow-hidden shrink-0 border border-white/10 relative`}>
        <ArtworkFallback src={track.cover_url} seed={track.id} kind="track" className="w-full h-full object-cover">
          <Music size={14} aria-hidden />
        </ArtworkFallback>
        {isCurrent && isPlaying && (
          <div className="absolute bottom-1 right-1 rounded-full bg-black/40 p-1 backdrop-blur-md">
            <StudioMark name="waves" size={20} />
          </div>
        )}
      </div>

      <div className="flex-1 min-w-0">
        <h4 className={`font-mono text-[12px] sm:text-[13px] font-semibold leading-snug tracking-tight line-clamp-2 [overflow-wrap:anywhere] ${
          isCurrent ? 'text-white' : muted ? 'text-white/80' : 'text-white'
        }`}>
          {track.title}
        </h4>
        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
          <span className="text-[9px] text-white/60 uppercase font-mono tracking-normal">{track.type}</span>
          {track.bpm && (
            <span className="text-[9px] font-mono text-white/60 tabular-nums">{track.bpm} bpm</span>
          )}
          {track.key && (
            <span className={`text-[8px] font-mono font-bold px-1 py-px rounded uppercase leading-none ${
              track.scale === 'minor'
                ? 'text-[#c8a47a] bg-[#1f1a10]/50'
                : 'text-[#c8a47a] bg-[#1f1a10]/50'
            }`}>
              {track.key}{track.scale === 'minor' ? 'm' : ''}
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
        {!isCurrent && (
          <span className="text-white/40 p-1">
            <Play size={11} fill="currentColor" />
          </span>
        )}
        {onRemove && (
          <button
            onClick={(e) => { e.stopPropagation(); onRemove(); }}
            className="relative z-20 text-white/70 hover:text-red-400 p-2 rounded-full border border-white/15"
            title="Remove from queue"
          >
            <Minus size={12} />
          </button>
        )}
      </div>
    </div>
  );
}
