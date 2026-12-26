'use client';

import { useCallback, useEffect, useRef, useState, type SetStateAction } from 'react';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useDropzone, type FileRejection } from 'react-dropzone';
import { TriangleAlert, Upload, CheckCircle2, Loader2, FileAudio, X } from '@/lib/ui/silverline';
import { analyzeAudio } from '@/lib/audio/analyze.client';
import { useUploadManager } from '@/lib/upload/manager';
import { uploadFileExtension, uploadRejectionMessage } from '@/lib/upload/dropzone-draft';
import { useUploadPreset } from '@/lib/upload/preset-store';
import { applyUploadPreset, presetCount } from '@/lib/upload/preset';
import { UploadOptions, UPLOAD_TYPE_OPTIONS } from '@/components/upload/UploadOptions';
import { toast } from '@/hooks/useToast';

interface DropZoneProps {
  playlistId?: string;
  onUploadSuccess?: () => void;
  /** Surfaces react-dropzone's open() so an external button (e.g. the
   *  library hero's "Upload beat") can launch the file picker directly. */
  openRef?: React.MutableRefObject<(() => void) | null>;
  /** 'hidden' renders no inline panel: upload is offered through a button
   *  (via `openRef`) plus a full-page drop target that appears only while a
   *  file is being dragged over the window. Progress cards still appear once
   *  files are in flight. Lets a page keep drag-and-drop without paying a
   *  permanent dashed rectangle for it. */
  variant?: 'full' | 'hidden';
}

// Format badge colours — warm neutrals for the standard formats,
// slightly brighter for the lossless ones so the producer knows at
// a glance which files are high-quality.
const FORMAT_STYLE: Record<string, string> = {
  wav:  'text-[#8ecf9f] bg-[#0a1f0a]/60 border-[#1f3a1f]',
  flac: 'text-[#8ecf9f] bg-[#0a1f0a]/60 border-[#1f3a1f]',
  aiff: 'text-[#8ecf9f] bg-[#0a1f0a]/60 border-[#1f3a1f]',
  aif:  'text-[#8ecf9f] bg-[#0a1f0a]/60 border-[#1f3a1f]',
  mp3:  'text-white bg-[#1f1a0a]/60 border-[#3a2f1f]',
  m4a:  'text-white/80 bg-white/[0.05] border-white/20',
  ogg:  'text-white/80 bg-white/[0.05] border-white/20',
};

function fmtBytes(b: number): string {
  if (b >= 1024 * 1024) return `${(b / 1024 / 1024).toFixed(1)} MB`;
  return `${(b / 1024).toFixed(0)} KB`;
}

// Caps how many files run client-side analysis (each spins up an AudioContext
// + decode worker) at once. A 100+ file drop without this cap creates 100+
// concurrent AudioContexts, which browsers throttle or refuse outright.
// Module-level, not per-instance: the resource pressure is tab-wide.
//
// Two, not six: every analysis reads its whole file into memory and decodes it
// (a 30 MB WAV is ~100 MB of floats), and the same tab is pushing the bytes up.
// Six at once starved the uploads of CPU and memory on a 10-WAV drop. The
// upload does not wait for analysis (it is collected at /complete, with a
// grace period), so a shorter analysis queue costs nothing on the critical path.
const ANALYSIS_CONCURRENCY = 2;
let analysisActive = 0;
const analysisQueue: (() => void)[] = [];

function runNextAnalysis() {
  if (analysisActive >= ANALYSIS_CONCURRENCY) return;
  const next = analysisQueue.shift();
  if (!next) return;
  analysisActive++;
  next();
}

function limitAnalysis<T>(fn: () => Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    analysisQueue.push(() => {
      fn().then(resolve, reject).finally(() => {
        analysisActive--;
        runNextAnalysis();
      });
    });
    runNextAnalysis();
  });
}

interface FileCard {
  id: string;
  file: File;
  ext: string;
  analyzing: boolean;
  queued: boolean;
  done: boolean;
  rejected?: boolean;
  error?: string;
  analysisError?: boolean;
  bpm?: number | null;
  key?: string | null;
  scale?: string | null;
}

export function DropZone({ playlistId, onUploadSuccess, openRef, variant = 'full' }: DropZoneProps) {
  const reducedMotion = useReducedMotion();
  const enqueue = useUploadManager((s) => s.enqueue);
  // Type + the other upload options live in a shared store so the Library's
  // "Upload options" button (the drop zone is hidden there) can set them.
  const selectedType = useUploadPreset((s) => s.type);
  const setSelectedType = useUploadPreset((s) => s.setType);
  const [cards, setCards] = useState<FileCard[]>([]);
  const mountedRef = useRef(false);
  const clearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (clearTimerRef.current) clearTimeout(clearTimerRef.current);
    };
  }, []);

  const safeSetCards = useCallback((next: SetStateAction<FileCard[]>) => {
    if (mountedRef.current) setCards(next);
  }, []);

  const onDrop = useCallback((accepted: File[], rejected: FileRejection[]) => {
    if (clearTimerRef.current) clearTimeout(clearTimerRef.current);

    const rejectedCards: FileCard[] = rejected.map((item, i) => ({
      id: `rejected-${item.file.name}-${item.file.size}-${i}`,
      file: item.file,
      ext: uploadFileExtension(item.file.name),
      analyzing: false,
      queued: false,
      done: false,
      rejected: true,
      error: uploadRejectionMessage(item.errors),
    }));

    if (accepted.length === 0) {
      safeSetCards(rejectedCards);
      return;
    }

    // Populate cards immediately so the user sees their files right away.
    const initial: FileCard[] = accepted.map((f, i) => ({
      // Index-suffixed: two identical files in one drop would otherwise share
      // an id, and card patches would land on the wrong row.
      id: `accepted-${i}-${f.name}-${f.size}-${f.lastModified}`,
      file: f,
      ext: uploadFileExtension(f.name),
      analyzing: true,
      queued: false,
      done: false,
    }));
    safeSetCards([...rejectedCards, ...initial]);

    // Snapshot the options at drop time: changing them while these files are
    // still uploading must not re-tag files the producer already dropped.
    const { status, tags, destination } = useUploadPreset.getState();
    const preset = { status, tags, destination };

    // Enqueue FIRST, analyse alongside.
    //
    // This used to `await Promise.all(accepted.map(analyzeAudio))` and only
    // enqueue afterwards. Analysis reads the whole file into an ArrayBuffer and
    // decodes it, so a large WAV bought several seconds of an unresponsive tab
    // during which not one byte had been sent — the upload looked hung, and
    // people retried, which started the decode over. Bytes are the slow part;
    // the analysis promise is handed to the manager and collected at /complete.
    accepted.forEach((file, i) => {
      const cardId = initial[i].id;
      const patchCard = (patch: Partial<FileCard>) =>
        safeSetCards((prev) => prev.map((c) => (c.id === cardId ? { ...c, ...patch } : c)));

      const analysis = limitAnalysis(() => analyzeAudio(file))
        .then((result) => {
          patchCard({
            analyzing: false,
            bpm: result?.bpm ?? null,
            key: result?.key ?? null,
            scale: result?.scale ?? null,
          });
          return result;
        })
        .catch(() => {
          // Analysis is best-effort — the server takes its own swing at BPM/key
          // in /complete, and the track page has a Re-analyze button.
          patchCard({ analyzing: false, analysisError: true });
          return null;
        });

      enqueue(file, {
        type: selectedType,
        projectId: playlistId ?? null,
        analysis,
        onSuccess: (track) => {
          patchCard({ done: true });
          const trackId = typeof track?.id === 'string' ? track.id : null;
          if (!trackId || presetCount(preset) === 0) {
            onUploadSuccess?.();
            return;
          }
          // Apply the options, THEN refresh, so the library shows the tags.
          // A page that already uploads into a project/playlist keeps its own.
          void applyUploadPreset(trackId, preset, { skipDestination: !!playlistId })
            .then(({ failed }) => {
              if (failed.length > 0) {
                toast.warning(
                  'Uploaded, but some options were not applied',
                  `${file.name.replace(/\.[^.]+$/, '')}: ${failed.join(', ')}`,
                );
              }
            })
            .catch(() => undefined)
            .finally(() => onUploadSuccess?.());
        },
      });
      patchCard({ queued: true });
    });

    // Clear successful/queued cards after a short beat; rejected files stay
    // visible until dismissed so the producer has time to act on the reason.
    clearTimerRef.current = setTimeout(() => {
      safeSetCards((prev) => prev.filter((card) => card.rejected && !card.done && !card.queued));
    }, 4000);
  }, [enqueue, playlistId, onUploadSuccess, safeSetCards, selectedType]);

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop,
    accept: {
      'audio/mpeg': ['.mp3'], 'audio/mp3': ['.mp3'],
      'audio/wav': ['.wav'], 'audio/wave': ['.wav'], 'audio/x-wav': ['.wav'],
      'audio/flac': ['.flac'], 'audio/x-flac': ['.flac'],
      'audio/aiff': ['.aiff', '.aif'], 'audio/x-aiff': ['.aiff', '.aif'],
      'audio/mp4': ['.m4a'], 'audio/x-m4a': ['.m4a'],
      'audio/ogg': ['.ogg'],
    },
    multiple: true,
    maxSize: 500 * 1024 * 1024,
  });

  useEffect(() => {
    if (!openRef) return;
    openRef.current = open;
    return () => { openRef.current = null; };
  }, [openRef, open]);

  /* Drop-to-upload without a permanent drop target.
     The `hidden` variant renders nothing until files are in flight, which
     used to mean the page had no drop zone at all — dragging a beat onto
     Browse mode simply did nothing. Instead of paying a dashed rectangle on
     every visit for a capability used occasionally, watch the window for a
     file drag and surface a full-page target only while one is in progress.

     `dragDepth` counts enter/leave pairs: dragging across a child element
     fires `dragleave` on the parent, so a boolean flag flickers the overlay
     off mid-drag. */
  const [fileDragActive, setFileDragActive] = useState(false);
  const dragDepth = useRef(0);

  useEffect(() => {
    if (variant !== 'hidden') return;

    const carriesFiles = (e: DragEvent) =>
      Array.from(e.dataTransfer?.types ?? []).includes('Files');

    const onEnter = (e: DragEvent) => {
      if (!carriesFiles(e)) return;
      dragDepth.current += 1;
      setFileDragActive(true);
    };
    const onLeave = (e: DragEvent) => {
      if (!carriesFiles(e)) return;
      dragDepth.current = Math.max(0, dragDepth.current - 1);
      if (dragDepth.current === 0) setFileDragActive(false);
    };
    // Without preventDefault the browser navigates to the dropped file.
    const onOver = (e: DragEvent) => { if (carriesFiles(e)) e.preventDefault(); };
    const onDrop = () => { dragDepth.current = 0; setFileDragActive(false); };

    window.addEventListener('dragenter', onEnter);
    window.addEventListener('dragleave', onLeave);
    window.addEventListener('dragover', onOver);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onEnter);
      window.removeEventListener('dragleave', onLeave);
      window.removeEventListener('dragover', onOver);
      window.removeEventListener('drop', onDrop);
    };
  }, [variant]);

  const analyzing = cards.some((c) => c.analyzing);
  const uploadableCards = cards.filter((c) => !c.rejected);
  const rejectedCards = cards.filter((c) => c.rejected);
  const allQueued = uploadableCards.length > 0 && uploadableCards.every((c) => c.queued);
  const allDone = uploadableCards.length > 0 && uploadableCards.every((c) => c.done);

  const collapsed = variant === 'hidden' && cards.length === 0;

  if (collapsed) {
    return (
      <div
        {...getRootProps()}
        aria-hidden={!fileDragActive}
        className={`fixed inset-0 z-[150] grid place-items-center p-8 transition-opacity duration-200 ${
          fileDragActive
            ? 'pointer-events-auto opacity-100'
            : 'pointer-events-none opacity-0'
        }`}
      >
        <input {...getInputProps()} />
        <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
        <div className="relative flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-white/30 bg-white/[0.06] px-12 py-10 text-center backdrop-blur-md">
          <div className="grid size-12 place-items-center rounded-2xl bg-white/10 text-white">
            <Upload size={20} />
          </div>
          <p className="text-[13px] font-bold uppercase tracking-widest text-white">
            Drop to upload
          </p>
          <p className="font-mono text-[10px] text-white/50">
            WAV · FLAC · AIFF · MP3 · M4A · OGG · up to 500 MB
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Type picker + the other upload options */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[10px] font-mono uppercase tracking-widest text-white/40 mr-1">Upload as</span>
        {UPLOAD_TYPE_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={(e) => { e.stopPropagation(); setSelectedType(opt.value); }}
            className={`tap min-h-11 rounded-lg border px-3 py-2 font-mono text-[10px] uppercase tracking-wider transition-[background-color,border-color,color,transform] ${
              selectedType === opt.value
                ? 'bg-white/10 border-white/20 text-white'
                : 'bg-white/[0.04] border-white/10 text-white/60 hover:text-white hover:border-white/20'
            }`}
          >
            {opt.label}
          </button>
        ))}
        <UploadOptions className="ml-auto" />
      </div>
      <p id="upload-dropzone-help" className="sr-only">
        Upload WAV, FLAC, AIFF, MP3, M4A, or OGG audio files up to 500 MB.
      </p>

      {/* Drop zone */}
      <div
        {...getRootProps()}
        aria-describedby="upload-dropzone-help upload-dropzone-status"
        className={`
          relative overflow-hidden group cursor-pointer
          border-2 border-dashed rounded-2xl transition-[transform,background-color,border-color,box-shadow] duration-300
          ${isDragActive
            ? 'border-white/30 bg-white/10 scale-[0.99] shadow-[0_0_40px_rgba(231,215,190,0.08)]'
            : allDone
              ? 'border-green-500/40 bg-green-500/[0.03]'
              : 'border-white/10 hover:border-white/30 hover:bg-[#0e0c09]'}
        `}
      >
        <input {...getInputProps()} />

        {cards.length > 0 ? (
          /* Per-file cards — shown once files are dropped. */
          <div className="p-4 space-y-2">
            {cards.map((card) => {
              const fmtCls = FORMAT_STYLE[card.ext] ?? FORMAT_STYLE.ogg;
              return (
                <div
                  key={card.id}
                  className={`flex items-center gap-3 p-3 rounded-xl border transition-all ${
                    card.rejected
                      ? 'bg-red-500/[0.04] border-red-500/25'
                      : card.done
                      ? 'bg-green-500/[0.04] border-green-500/20'
                      : 'bg-white/[0.04] border-white/10'
                  }`}
                >
                  {/* Format icon */}
                  <div className="w-8 h-8 rounded-lg bg-[#090907] border border-white/10 flex items-center justify-center shrink-0">
                    <FileAudio size={14} className="text-white/40" />
                  </div>

                  {/* File info */}
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-medium text-white truncate">{card.file.name.replace(/\.[^.]+$/, '')}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className={`text-[8px] font-mono font-black uppercase px-1.5 py-0.5 rounded border ${fmtCls}`}>
                        {card.ext.toUpperCase()}
                      </span>
                      <span className="text-[9px] font-mono text-white/40">{fmtBytes(card.file.size)}</span>
                      {card.rejected && (
                        <span className="text-[8px] font-mono font-bold uppercase px-1.5 py-0.5 rounded border text-red-300 bg-red-500/10 border-red-500/25">
                          Not queued
                        </span>
                      )}
                      {!card.analyzing && card.analysisError && (
                        <span className="text-[8px] font-mono font-bold uppercase px-1.5 py-0.5 rounded border text-[#E2C16D] bg-[#1f1a0a]/50 border-[#3a2f1f]">
                          Analysis skipped
                        </span>
                      )}
                      {!card.analyzing && card.bpm && (
                        <span className="text-[9px] font-mono text-white/60 tabular-nums">{card.bpm} BPM</span>
                      )}
                      {!card.analyzing && card.key && (
                        <span className={`text-[8px] font-mono font-bold px-1.5 py-0.5 rounded ${
                          card.scale === 'minor'
                            ? 'text-[#c8a47a] bg-[#1f1a10]/50 border border-[#3d3020]/25'
                            : 'text-[#c8a47a] bg-[#1f1a10]/50 border border-[#3d3020]/30'
                        }`}>
                          {card.key}{card.scale === 'minor' ? 'm' : ''}
                        </span>
                      )}
                    </div>
                    {card.error && (
                      <p className="mt-1 text-[10px] leading-snug text-red-300" role="alert">
                        {card.error}
                      </p>
                    )}
                  </div>

                  {/* State icon */}
                  <div className="shrink-0">
                    {card.rejected ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCards((prev) => prev.filter((item) => item.id !== card.id));
                        }}
                        className="tap grid size-8 place-items-center rounded text-red-300 hover:bg-red-500/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
                        aria-label={`Dismiss upload error for ${card.file.name}`}
                      >
                        <X size={14} />
                      </button>
                    ) : card.analyzing ? (
                      <Loader2 size={14} className="animate-spin text-white" />
                    ) : card.done ? (
                      <CheckCircle2 size={14} className="text-green-400" />
                    ) : card.analysisError ? (
                      <TriangleAlert size={14} className="text-[#E2C16D]" />
                    ) : (
                      <div className={`w-2 h-2 rounded-full bg-white ${reducedMotion ? '' : 'animate-pulse'}`} />
                    )}
                  </div>
                </div>
              );
            })}
            {analyzing && (
              <p id="upload-dropzone-status" className="text-[9px] font-mono uppercase tracking-wider text-white/40 text-center pt-1" aria-live="polite">
                Analyzing audio — BPM and key detected automatically
              </p>
            )}
            {!allDone && allQueued && (
              <p id="upload-dropzone-status" className="text-[9px] font-mono uppercase tracking-wider text-white/70 text-center pt-1" aria-live="polite">
                Queued in Uploads tray — upload continues in the background
              </p>
            )}
            {allDone && (
              <p id="upload-dropzone-status" className="text-[9px] font-mono uppercase tracking-wider text-green-400/70 text-center pt-1" aria-live="polite">
                Upload complete — library refreshes automatically
              </p>
            )}
            {rejectedCards.length > 0 && !analyzing && !allQueued && !allDone && (
              <p id="upload-dropzone-status" className="text-[9px] font-mono uppercase tracking-wider text-red-300/80 text-center pt-1" aria-live="polite">
                {rejectedCards.length} file{rejectedCards.length === 1 ? '' : 's'} need attention before upload
              </p>
            )}
          </div>
        ) : (
          /* Default idle/drag state — compact single-row layout */
          <div className="py-4 px-5 flex items-center gap-4 text-left">
            <div className={`
              w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-all duration-300
              ${isDragActive
                ? 'bg-white/10 text-white scale-110'
                : 'bg-white/[0.05] text-white/40 group-hover:bg-white/10 group-hover:text-white'}
            `}>
              <Upload size={16} className="transition-transform group-hover:scale-110 duration-300" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-widest text-white">
                {isDragActive ? 'Drop to ingest' : 'Drop beats or click to upload'}
              </p>
              <p className="text-[9px] font-mono text-white/30 mt-0.5">
                WAV · FLAC · AIFF · MP3 · M4A · OGG · up to 500 MB
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
