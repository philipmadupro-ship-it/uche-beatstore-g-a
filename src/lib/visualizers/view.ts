/**
 * The JSON a browser gets for a visualizer. Built field by field: the stored
 * `video_url` is a private bucket reference and never leaves the server — the
 * owner streams the file through /api/tracks/[id]/visualizer/[vizId]/video.
 */
import type { VisualizerAspect, VisualizerSource } from './rules';

export const VISUALIZER_COLUMNS =
  'id, track_id, aspect, length_s, stage, look, size_bytes, cue_sheet, source, is_public, created_at';

export interface VisualizerRow {
  id: string;
  track_id: string;
  aspect: VisualizerAspect;
  length_s: number | string;
  stage: string | null;
  look: string | null;
  size_bytes: number | string;
  cue_sheet: unknown;
  source: VisualizerSource;
  is_public: boolean;
  created_at: string;
}

export interface VisualizerView {
  id: string;
  trackId: string;
  aspect: VisualizerAspect;
  lengthSeconds: number;
  stage: string | null;
  look: string | null;
  sizeBytes: number;
  hasCueSheet: boolean;
  source: VisualizerSource;
  isPublic: boolean;
  createdAt: string;
  videoPath: string;
}

export function toVisualizerView(row: VisualizerRow): VisualizerView {
  return {
    id: row.id,
    trackId: row.track_id,
    aspect: row.aspect,
    lengthSeconds: Number(row.length_s),
    stage: row.stage,
    look: row.look,
    sizeBytes: Number(row.size_bytes),
    hasCueSheet: row.cue_sheet != null,
    source: row.source,
    isPublic: row.is_public,
    createdAt: row.created_at,
    videoPath: `/api/tracks/${row.track_id}/visualizer/${row.id}/video`,
  };
}
