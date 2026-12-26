'use client';

import Link from 'next/link';
import { useCallback, useEffect, useId, useRef, useState, type ComponentProps } from 'react';
import { createPortal } from 'react-dom';
import type { ProjectListItem } from '@/lib/projects/filters';

type Props = ComponentProps<typeof Link> & { project?: ProjectListItem };

// Only one card can own a pending or visible preview, across both focus and hover.
let dismissActive: (() => void) | null = null;

/** A quick click still follows the link. Inspect a project without leaving the shelf. */
export function ProjectPreviewLink({ project, ...link }: Props) {
  return project ? <Preview project={project} {...link} /> : <Link {...link} />;
}

function Preview({ project, ...link }: Props & { project: ProjectListItem }) {
  const id = useId();
  const anchor = useRef<HTMLAnchorElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const listeners = useRef<AbortController | null>(null);
  const held = useRef(false);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const cancel = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }, []);
  const release = useCallback(() => {
    cancel();
    if (listeners.current) {
      listeners.current.abort();
      listeners.current = null;
      dismissActive = null;
    }
  }, [cancel]);
  const close = useCallback(() => {
    release();
    setRect(null);
  }, [release]);

  function schedule(press = false) {
    dismissActive?.();
    dismissActive = close;
    listeners.current = new AbortController();
    const { signal } = listeners.current;
    window.addEventListener('keydown', e => { if (e.key === 'Escape') close(); }, { signal });
    window.addEventListener('pointerdown', close, { capture: true, signal });
    window.addEventListener('scroll', close, { capture: true, signal });
    window.addEventListener('resize', close, { signal });
    timer.current = setTimeout(() => {
      if (!anchor.current) return;
      held.current = press;
      setRect(anchor.current.getBoundingClientRect());
    }, press ? 520 : 650);
  }

  useEffect(() => release, [release]);

  const count = project.track_count ?? 0;
  const facts = [count + (count === 1 ? ' track' : ' tracks'), project.bpm_target && project.bpm_target + ' BPM', project.key_target].filter(Boolean);
  return <>
    <Link {...link} ref={anchor} aria-describedby={rect ? id : undefined}
      style={{ WebkitTouchCallout: 'none', ...link.style }}
      onPointerEnter={e => { if (e.pointerType === 'mouse') schedule(); }}
      onPointerLeave={e => {
        if (e.pointerType !== 'mouse') return;
        if (!rect) return close();
        cancel();
        timer.current = setTimeout(close, 150);
      }}
      onFocus={e => { if (e.target === e.currentTarget && e.target.matches(':focus-visible')) schedule(); }}
      onBlur={() => { if (!held.current) close(); }}
      onPointerDown={e => {
        held.current = false;
        close();
        if (e.pointerType !== 'touch' || !e.isPrimary || (e.target as Element).closest('button,input,[role=button]')) return;
        touch.current = { x: e.clientX, y: e.clientY };
        schedule(true);
      }}
      onPointerMove={e => {
        const start = touch.current;
        if (start && Math.hypot(start.x - e.clientX, start.y - e.clientY) > 10) {
          touch.current = null;
          close();
        }
      }}
      onPointerCancel={() => { touch.current = null; close(); }}
      onPointerUp={() => { touch.current = null; if (!held.current) close(); }}
      onContextMenu={e => { if (touch.current || held.current) e.preventDefault(); }}
      onDragStart={e => { close(); link.onDragStart?.(e); }}
      onClick={e => {
        if (held.current && e.detail !== 0) {
          e.preventDefault();
          held.current = false;
          return;
        }
        close();
        link.onClick?.(e);
      }}
    />
    {rect && createPortal(
      <div id={id} role="tooltip" onPointerEnter={cancel}
        onPointerLeave={e => { if (e.pointerType === 'mouse') close(); }}
        className="ui-pop-up fixed z-[180] w-[min(272px,calc(100vw-24px))] space-y-2 rounded-md border border-white/20 bg-[#101010] p-4 text-left text-white shadow-2xl"
        style={{
          left: Math.max(12, Math.min(innerWidth - 284, rect.right + 284 < innerWidth ? rect.right + 8 : rect.left - 280)),
          top: Math.max(12, Math.min(innerHeight - 306,
            innerWidth < 640 && rect.top > 276 ? rect.top - 260 : rect.top)),
        }}>
        <div className="flex items-center justify-between font-mono text-[9px] uppercase tracking-wider text-white/60">
          <span>Project</span><span>{project.status?.replaceAll('_', ' ')}</span>
        </div>
        <p className="truncate font-heading text-lg">{project.name}</p>
        <p className="font-mono text-[10px]">{facts.join(' · ')}</p>
        {project.description && <p className="line-clamp-2 break-words font-mono text-[11px] leading-relaxed text-white/70">{project.description}</p>}
        {!!project.track_titles?.length && <ol className="border-t border-white/10 pt-2 font-mono text-[10px] leading-5 text-white/75">
          {project.track_titles.slice(0, 3).map((title, i) => <li key={i} className="truncate">{title}</li>)}
        </ol>}
      </div>, document.body)}
  </>;
}
