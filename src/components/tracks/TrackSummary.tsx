import type { Track } from '@/lib/types';
import { MOBILE_COLUMN_IDS, resolveColumns, type LibraryColumn } from '@/lib/library/columns';
import type { TrackStatsMap } from '@/lib/library/track-stats';
import { RowWaveform } from './RowWaveform';

const defaults = resolveColumns(MOBILE_COLUMN_IDS);
const labelled = new Set(['plays', 'downloads', 'revenue', 'energy', 'rating']);

interface Props {
  track: Track;
  columns?: LibraryColumn[];
  stats?: TrackStatsMap;
  onPlay?: () => void;
  selectable?: boolean;
}

/** Small cards and rows use the saved phone layout, with stable defaults for Home shelves. */
export function TrackSummary({ track, columns = defaults, stats, onPlay, selectable }: Props) {
  return (
    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 max-[360px]:gap-x-1 gap-y-0.5 font-mono text-[9px] leading-relaxed tabular-nums text-white/65">
      {columns.map(column => {
        if (column.id === 'title') return null;
        const value = column.value(track, stats);
        if (!value) return null;
        if (column.id === 'waveform') {
          return selectable ? null : (
            <div key={column.id} className="w-full" onClick={e => e.stopPropagation()}>
              <RowWaveform trackId={track.id} peaksUrl={track.peaks_url} title={track.title} onPlay={onPlay} />
            </div>
          );
        }
        return (
          <span key={column.id} className={column.id === 'key' || column.id === 'bpm' ? 'track-fact' : 'max-w-full truncate'} title={column.label + ' ' + value}>
            {labelled.has(column.id) && column.label + ' '}{value}{column.id === 'bpm' && ' BPM'}
          </span>
        );
      })}
    </div>
  );
}
