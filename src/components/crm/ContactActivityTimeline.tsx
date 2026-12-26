'use client';

/**
 * ContactActivityTimeline — the CRM contact's unified story.
 *
 * Fetches /api/contacts/[id]/activity, which merges:
 *   - stored notes / stage changes / logged purchases
 *   - derived beat-send events (sent / opened / clicked)
 *   - purchases matched by buyer email
 *
 * Renders an engagement summary strip, an "add note" input, and the
 * newest-first timeline. Self-contained: owns its own fetch + refresh so
 * the parent page doesn't need rewiring.
 */

import { useCallback, useEffect, useState } from 'react';
import {
  Send, MailOpen, MousePointerClick, ShoppingBag, StickyNote,
  GitBranch, Play, Heart, Clock, Loader2, Plus,
  Link2, ListPlus, DoorOpen, Download, CircleCheck, BellRing, FileDown, FileUp, MessageSquare,
  MessageCircle, HandHelping,
} from '@/lib/ui/silverline';
import type { ContactActivity, EngagementSummary, ActivityKind } from '@/lib/contacts/activity';
import { scoreLead, TIER_META } from '@/lib/contacts/scoring';

interface Props {
  contactId: string;
  contactName: string;
  onSendBeat?: () => void;
  /** Fired once the engagement summary loads, so a parent page (e.g. the
   *  contact detail header) can show a Kind badge / lifetime value without
   *  this component's self-contained fetch being duplicated. */
  onSummary?: (summary: EngagementSummary | null) => void;
}

const KIND_META: Record<ActivityKind, { icon: React.ComponentType<{ size?: number }>; tint: string; ring: string }> = {
  beat_sent:    { icon: Send,                tint: 'rgba(255,255,255,0.7)', ring: 'rgba(255,255,255,0.25)' },
  email_opened: { icon: MailOpen,            tint: '#6DC6A4', ring: 'rgba(109,198,164,0.25)' },
  link_clicked: { icon: MousePointerClick,   tint: '#6DC6A4', ring: 'rgba(109,198,164,0.25)' },
  track_played: { icon: Play,                tint: '#c8a47a', ring: 'rgba(200,164,122,0.25)' },
  favorited:    { icon: Heart,               tint: '#c8a84b', ring: 'rgba(200,168,75,0.25)' },
  purchase:     { icon: ShoppingBag,         tint: 'rgba(255,255,255,0.9)', ring: 'rgba(255,255,255,0.30)' },
  note:         { icon: StickyNote,          tint: 'rgba(255,255,255,0.8)', ring: 'rgba(255,255,255,0.20)' },
  stage_change: { icon: GitBranch,           tint: 'rgba(255,255,255,0.8)', ring: 'rgba(255,255,255,0.20)' },
  project_linked:   { icon: Link2,       tint: 'rgba(255,255,255,0.8)', ring: 'rgba(255,255,255,0.20)' },
  track_added:      { icon: ListPlus,    tint: 'rgba(255,255,255,0.7)', ring: 'rgba(255,255,255,0.25)' },
  portal_opened:    { icon: DoorOpen,    tint: '#6DC6A4', ring: 'rgba(109,198,164,0.25)' },
  track_downloaded: { icon: Download,    tint: '#6DC6A4', ring: 'rgba(109,198,164,0.25)' },
  decision_changed: { icon: CircleCheck, tint: '#c8a47a', ring: 'rgba(200,164,122,0.25)' },
  artist_notified:  { icon: BellRing,    tint: 'rgba(255,255,255,0.7)', ring: 'rgba(255,255,255,0.25)' },
  file_downloaded:  { icon: FileDown,    tint: '#6DC6A4', ring: 'rgba(109,198,164,0.25)' },
  file_uploaded:    { icon: FileUp,      tint: '#6DC6A4', ring: 'rgba(109,198,164,0.25)' },
  portal_comment:   { icon: MessageSquare, tint: '#c8a47a', ring: 'rgba(200,164,122,0.25)' },
  share_comment:    { icon: MessageSquare, tint: '#c8a47a', ring: 'rgba(200,164,122,0.25)' },
  artist_message:   { icon: MessageCircle, tint: '#c8a47a', ring: 'rgba(200,164,122,0.25)' },
  artist_request:   { icon: HandHelping,   tint: '#c8a47a', ring: 'rgba(200,164,122,0.25)' },
  artist_request_resolved: { icon: CircleCheck, tint: 'rgba(255,255,255,0.7)', ring: 'rgba(255,255,255,0.25)' },
  producer_message: { icon: Send,          tint: 'rgba(255,255,255,0.7)', ring: 'rgba(255,255,255,0.25)' },
};

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function ContactActivityTimeline({ contactId, contactName, onSendBeat, onSummary }: Props) {
  const [timeline, setTimeline] = useState<ContactActivity[]>([]);
  const [summary, setSummary] = useState<EngagementSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [noteText, setNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/contacts/${contactId}/activity`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setTimeline(data.timeline ?? []);
      setSummary(data.summary ?? null);
      onSummary?.(data.summary ?? null);
    } catch {
      // leave empty; parent shows the rest of the page regardless
    } finally {
      setLoading(false);
    }
  }, [contactId, onSummary]);

  useEffect(() => { void load(); }, [load]);

  async function addNote(e: React.FormEvent) {
    e.preventDefault();
    const text = noteText.trim();
    if (!text || savingNote) return;
    setSavingNote(true);
    try {
      const res = await fetch(`/api/contacts/${contactId}/activity`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'note', title: text }),
      });
      if (res.ok) {
        setNoteText('');
        await load();
      }
    } finally {
      setSavingNote(false);
    }
  }

  const summaryChips: Array<{ label: string; value: string | number; accent?: boolean }> = summary
    ? [
        { label: 'Sends', value: summary.sends },
        { label: 'Opens', value: summary.opens },
        { label: 'Clicks', value: summary.clicks },
        { label: 'Favorites', value: summary.favorites, accent: summary.favorites > 0 },
        { label: 'Purchases', value: summary.purchases, accent: summary.purchases > 0 },
        { label: 'Revenue', value: summary.revenue > 0 ? `$${summary.revenue.toLocaleString()}` : '$0', accent: summary.revenue > 0 },
      ]
    : [];

  const lead = summary ? scoreLead({ ...summary }) : null;

  return (
    <section>
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/60 flex items-center gap-2">
          <Clock size={11} /> Activity
        </h2>
        {lead && (
          <span
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono uppercase tracking-wider"
            style={{ background: TIER_META[lead.tier].bg, color: TIER_META[lead.tier].color, border: `1px solid ${TIER_META[lead.tier].color}33` }}
            title={lead.reasons.join(' · ')}
          >
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: TIER_META[lead.tier].color }} />
            {TIER_META[lead.tier].label} lead · {lead.score}
          </span>
        )}
      </div>

      {/* Engagement summary strip */}
      {summary && (
        <div className="flex flex-wrap gap-2 mb-4">
          {summaryChips.map((c) => (
            <div
              key={c.label}
              className="flex flex-col items-center px-3.5 py-2 rounded-xl border min-w-[64px]"
              style={{
                background: c.accent ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.02)',
                borderColor: c.accent ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.1)',
              }}
            >
              <span className="text-[14px] font-bold tabular-nums" style={{ color: c.accent ? '#fff' : 'rgba(255,255,255,0.9)' }}>
                {c.value}
              </span>
              <span className="text-[8px] font-mono uppercase tracking-[0.15em] text-white/40 mt-0.5">{c.label}</span>
            </div>
          ))}
        </div>
      )}

      {/* Add note */}
      <form onSubmit={addNote} className="flex gap-2 mb-4">
        <input
          value={noteText}
          onChange={(e) => setNoteText(e.target.value)}
          placeholder="Add a note to the timeline…"
          /* min-w-0 is load-bearing: a flex item defaults to min-width:auto, so
             `flex-1` alone will not shrink below the placeholder's intrinsic
             width. At 375px that pushed the shrink-0 "Note" button to x=390 —
             past the viewport, with nothing to scroll, so a note could not be
             added on a phone at all. */
          className="min-w-0 flex-1 bg-white/[0.02] border border-white/10 rounded-lg px-3 py-2 text-[11px] text-white placeholder:text-white/30 focus:outline-none focus:border-white/20"
        />
        <button
          type="submit"
          disabled={!noteText.trim() || savingNote}
          className="shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/[0.05] border border-white/[0.08] text-[11px] font-mono uppercase tracking-wider text-white/80 hover:text-white disabled:opacity-40 transition-colors"
        >
          {savingNote ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
          Note
        </button>
      </form>

      {/* Timeline */}
      {loading ? (
        <div className="flex items-center justify-center py-10">
          <Loader2 size={16} className="animate-spin text-white/40" />
        </div>
      ) : timeline.length === 0 ? (
        <div className="text-center py-12 border border-dashed border-white/10 rounded-xl">
          <p className="text-[11px] text-white/60 mb-3">No activity yet</p>
          {onSendBeat && (
            <button
              onClick={onSendBeat}
              className="inline-flex items-center gap-2 text-[11px] text-white/90 hover:text-white"
            >
              <Send size={11} /> Send your first beat to {contactName}
            </button>
          )}
        </div>
      ) : (
        <ol className="relative space-y-1 before:absolute before:left-[15px] before:top-2 before:bottom-2 before:w-px before:bg-white/10">
          {timeline.map((a) => {
            const meta = KIND_META[a.kind] ?? KIND_META.note;
            const Icon = meta.icon;
            return (
              <li key={a.id} className="relative flex items-start gap-3 pl-0 py-2">
                {/* Node */}
                <span
                  className="relative z-10 shrink-0 w-8 h-8 rounded-full flex items-center justify-center"
                  style={{ background: '#0a0a0a', border: `1px solid ${meta.ring}`, color: meta.tint }}
                >
                  <Icon size={13} />
                </span>
                {/* Body */}
                <div className="min-w-0 flex-1 pt-0.5">
                  <p className="text-[12.5px] text-white/90 leading-snug">{a.title}</p>
                  {a.body && <p className="text-[11px] text-white/50 mt-0.5">{a.body}</p>}
                  <p className="text-[10px] font-mono text-white/30 mt-1">{relativeTime(a.occurredAt)}</p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
