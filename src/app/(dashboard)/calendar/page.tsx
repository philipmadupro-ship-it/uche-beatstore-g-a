'use client';

import { useCallback, useEffect, useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import {
  ChevronLeft, ChevronRight, Plus, Loader2, Activity as ActivityIcon,
} from '@/lib/ui/silverline';
import { ActivityRow } from '@/components/activity/activity-ui';
import type { ActivityItem } from '@/lib/dashboard/activity-taxonomy';
import { MonthGrid } from '@/components/calendar/MonthGrid';
import { AddEventModal } from '@/components/events/AddEventModal';
import { PageContainer, PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  type: 'release' | 'studio' | 'meeting' | 'other';
  end_date?: string | null;
  color?: string;
  notes?: string;
}

export default function CalendarPage() {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [currentDate, setCurrentDate] = useState(new Date());

  // The day the user clicked. Default to today on mount. The activity
  // panel hydrates whenever this changes — we treat it as the selection
  // axis for both the activity log and the "+" add-event flow.
  const [selectedDay, setSelectedDay] = useState<Date>(() => new Date());
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [activityLoading, setActivityLoading] = useState(false);

  const fetchEvents = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/events');
      const data = await res.json();
      const list = Array.isArray(data) ? data : data.events || [];
      setEvents(list);
    } catch (err) {
      console.error('Fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  // Re-fetch activity whenever the selected day changes. Range = [00:00, 24:00)
  // in local time so the recipient sees "what I did on this calendar day."
  // We convert to ISO for the API; the route validates + clamps.
  const fetchActivityForDay = useCallback(async (day: Date) => {
    setActivityLoading(true);
    try {
      const start = new Date(day);
      start.setHours(0, 0, 0, 0);
      const end = new Date(day);
      end.setHours(23, 59, 59, 999);
      const url = `/api/activity?from=${start.toISOString()}&to=${end.toISOString()}`;
      const res = await fetch(url);
      const data = await res.json();
      if (res.ok && Array.isArray(data.activity)) {
        setActivity(data.activity);
      } else {
        setActivity([]);
      }
    } catch {
      setActivity([]);
    } finally {
      setActivityLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchActivityForDay(selectedDay);
  }, [selectedDay, fetchActivityForDay]);

  const nextMonth = () => {
    const n = new Date(currentDate);
    n.setMonth(n.getMonth() + 1);
    setCurrentDate(n);
  };
  const prevMonth = () => {
    const p = new Date(currentDate);
    p.setMonth(p.getMonth() - 1);
    setCurrentDate(p);
  };

  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const days: { date: number; isCurrentMonth: boolean; fullDate: Date }[] = [];
    const prevMonthDays = new Date(year, month, 0).getDate();
    for (let i = firstDay - 1; i >= 0; i--) days.push({ date: prevMonthDays - i, isCurrentMonth: false, fullDate: new Date(year, month - 1, prevMonthDays - i) });
    for (let i = 1; i <= daysInMonth; i++) days.push({ date: i, isCurrentMonth: true, fullDate: new Date(year, month, i) });
    const needed = 42 - days.length;
    for (let i = 1; i <= needed; i++) days.push({ date: i, isCurrentMonth: false, fullDate: new Date(year, month + 1, i) });
    return days;
  };

  const monthName = currentDate.toLocaleString('default', { month: 'long', year: 'numeric' });
  const calendarDays = getDaysInMonth(currentDate);

  return (
    <DashboardLayout>
      <PageContainer className="flex min-h-[calc(100vh-80px)] flex-col">
        <PageHeader
          eyebrow="Schedule"
          title="Calendar"
          description="Releases, sessions, sends. Tap any day to see what you did."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {/* Month nav — glass pill with the month-year label between
                  two chevrons. Backdrop-blur so it lifts off the page. */}
              <div className="inline-flex min-h-11 items-center overflow-hidden rounded-full border border-[var(--border)] bg-[var(--bg-card)]">
                <button onClick={prevMonth} className="tap flex items-center self-stretch px-3 text-[var(--text-readable)] transition-colors hover:bg-white/[0.06] hover:text-[var(--text-primary)]" aria-label="Previous month">
                  <ChevronLeft size={13} aria-hidden="true" />
                </button>
                <span className="min-w-[150px] px-3 text-center text-[11px] font-medium tabular-nums text-[var(--text-primary)]">
                  {monthName}
                </span>
                <button onClick={nextMonth} className="tap flex items-center self-stretch px-3 text-[var(--text-readable)] transition-colors hover:bg-white/[0.06] hover:text-[var(--text-primary)]" aria-label="Next month">
                  <ChevronRight size={13} aria-hidden="true" />
                </button>
              </div>
              <Button
                onClick={() => { setSelectedDay(new Date()); setCurrentDate(new Date()); }}
                variant="secondary"
                size="sm"
                title="Jump to today"
              >
                Today
              </Button>
              <Button
                onClick={() => setShowAddModal(true)}
                variant="primary"
                leadingIcon={<Plus size={14} aria-hidden="true" />}
              >
                Add event
              </Button>
            </div>
          }
        />

        {/* Calendar grid + activity side panel. Stacks vertically below
            the lg breakpoint so the month grid stays large on tablets
            (the side panel slides under it instead of squeezing both). */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4 mb-32 min-h-0">
          <Card className="relative flex flex-col overflow-hidden bg-gradient-to-br from-[#0D0D0A] to-[#090907]">
            {/* Day headers — slightly larger and warmer than before. */}
            <div className="grid grid-cols-7 border-b border-white/10 bg-[#090907]/60 backdrop-blur-sm">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="py-3 text-center text-[10px] font-mono uppercase tracking-[0.2em] text-white/60">{d}</div>
              ))}
            </div>

            <MonthGrid
              days={calendarDays}
              events={events}
              selectedDay={selectedDay}
              onSelectDay={setSelectedDay}
              onAddEvent={() => setShowAddModal(true)}
            />

            {loading && (
              <div className="absolute inset-0 bg-[#090907]/70 backdrop-blur-sm flex items-center justify-center z-20">
                <Loader2 size={18} className="animate-spin text-white/30" />
              </div>
            )}
          </Card>

        {/* Activity side panel — the actions you actually took on the
            selected day, pulled from /api/activity. Closes the loop the
            user asked for: "see what I did today." */}
        <ActivityPanel
          day={selectedDay}
          items={activity}
          loading={activityLoading}
        />
        </div>
      </PageContainer>

      {showAddModal && <AddEventModal onClose={() => setShowAddModal(false)} onSuccess={fetchEvents} />}
    </DashboardLayout>
  );
}

// ─── Activity side panel ────────────────────────────────────────────────────
// Lives next to the month grid; renders the user's actions for the
// selected day. Each row has an icon (kind), a short human-readable
// label, a timecode, and (when possible) a deep link to the subject.
//
// Empty state is intentional: an empty day is the most common case for
// most days of the year, and we'd rather not put fake "nothing here"
// loading skeletons in front of it.

function ActivityPanel({
  day, items, loading,
}: {
  day: Date;
  items: ActivityItem[];
  loading: boolean;
}) {
  const isToday = new Date().toDateString() === day.toDateString();
  const heading = isToday
    ? 'Today'
    : day.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });

  return (
    <Card className="relative flex flex-col overflow-hidden bg-gradient-to-b from-[#161410]/85 via-[#070707]/85 to-[#090907]/95">
      {/* Warm radial wash — same lit-from-corner pattern the drawer
          header + share modal use. Pinned in the top-left. */}
      <div
        className="absolute -top-12 -left-12 w-32 h-32 rounded-full pointer-events-none opacity-25"
        style={{ background: 'radial-gradient(circle, rgba(255,255,255,0.15) 0%, transparent 70%)' }}
      />
      <header className="relative z-10 px-5 py-4 border-b border-white/[0.04]">
        <div className="flex items-center gap-2 mb-1.5">
          <ActivityIcon size={11} className="text-white" />
          <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/60">Activity</p>
        </div>
        <h3 className="text-[14px] font-medium text-white tracking-tight">{heading}</h3>
        <p className="text-[10px] font-mono uppercase tracking-wider text-white/60 mt-1">
          {items.length} action{items.length === 1 ? '' : 's'} on this day
        </p>
      </header>

      <div className="relative z-10 flex-1 overflow-y-auto custom-scrollbar">
        {loading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 size={14} className="animate-spin text-white/40" />
          </div>
        ) : items.length === 0 ? (
          <p className="px-5 py-10 text-center text-[11px] leading-relaxed text-[var(--text-readable)]">
            No tracked actions on this day. Uploads, sales, artist replies, and sends will land here.
          </p>
        ) : (
          <ul className="py-2 px-2 space-y-0.5">
            {items.map((it) => (
              <ActivityRow
                key={it.id}
                item={it}
                timeLabel={new Date(it.at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
              />
            ))}
          </ul>
        )}
      </div>

      <style jsx>{`
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.06); border-radius: 10px; }
      `}</style>
    </Card>
  );
}
