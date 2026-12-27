'use client';

import { useEffect, useState } from 'react';
import { TrackPanel } from '@/components/ui/TrackPanel';
import { TrackListingEditor } from './TrackListingEditor';
import { StemUploader } from './StemUploader';
import type { Track } from '@/lib/types';

type Slots = Record<'vocals' | 'drums' | 'bass' | 'other', string | null>;

function StemManager({ id, onChange }: { id: string; onChange?: () => void }) {
  const [slots, setSlots] = useState<Slots>();
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/stems?track_id=' + encodeURIComponent(id), { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('Cannot read stems');
        const data = await response.json();
        const stem = data.stem ?? data.stems ?? data;
        setSlots({ vocals: stem.vocals_url, drums: stem.drums_url, bass: stem.bass_url, other: stem.other_url });
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [id, attempt]);
  if (failed) return <button className="workspace-action" onClick={() => { setFailed(false); retry(n => n + 1); }}>Retry loading stems</button>;
  if (!slots) return <p role="status">Loading stems…</p>;
  return <StemUploader trackId={id} initial={slots} onChange={onChange} />;
}

export function TrackWidgets({ track, onUpdate, onStems }: { track: Track; onUpdate?: (patch: Partial<Track>) => void; onStems?: () => void }) {
  return (
    <div key={track.id}>
      <TrackPanel title="Store" lazy>
        <TrackListingEditor track={track} onSaved={onUpdate} />
      </TrackPanel>
      <TrackPanel title="Stems" lazy>
        <StemManager id={track.id} onChange={onStems} />
      </TrackPanel>
    </div>
  );
}
