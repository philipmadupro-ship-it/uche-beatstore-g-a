'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check } from '@/lib/ui/silverline';
import { cn } from '@/lib/utils';
import { ICON_SIZE } from '@/lib/ui/icons';

export interface DropdownOption<T extends string = string> {
  value: T;
  label: string;
  /** Optional inline group separator before this item. */
  separator?: boolean;
  /** Optional muted hint shown after the label. */
  hint?: string;
}

interface Props<T extends string = string> {
  value: T;
  onChange: (v: T) => void;
  options: DropdownOption<T>[];
  /** Static label shown before the value (e.g. "Sort:"). */
  label?: string;
  /** Compact trigger caption. The open list still exposes the full value. */
  triggerLabel?: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  /** Width of the menu in pixels — defaults to matching the trigger. */
  menuWidth?: number;
  /** Right-align the popout. Default left. */
  align?: 'left' | 'right';
  'aria-label'?: string;
}

/**
 * Hand-rolled dropdown. Portaled to <body> so it escapes any parent
 * stacking context (modal backdrop-blur, sticky toolbars, transforms).
 *
 * Positioning is THE thing that goes wrong here, so we're explicit
 * about every case:
 *
 *  - Menu uses `position: fixed`, which is VIEWPORT-relative. The
 *    coords come straight from getBoundingClientRect — DO NOT add
 *    window.scrollY/X to them. (That was the bug in PR #11.)
 *  - We flip upward when there's less room below than the menu's
 *    rendered height, so a Dropdown near the bottom of the viewport
 *    doesn't get clipped.
 *  - We listen for scroll in CAPTURE phase on window, which catches
 *    scroll events firing on any inner container (modals with
 *    overflow-y-auto bodies, scrollable lists, etc.) before they
 *    reach their target.
 *  - We use ResizeObserver on the trigger so layout shifts inside
 *    the parent (a flex grow, a sibling collapse) reposition the
 *    menu too. Same reason for the resize listener on window.
 */
export function Dropdown<T extends string = string>({
  value,
  onChange,
  options,
  label,
  triggerLabel,
  placeholder = 'Select',
  disabled,
  className,
  menuWidth,
  align = 'left',
  'aria-label': ariaLabel,
}: Props<T>) {
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState<number>(-1);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number; openUp: boolean } | null>(null);

  const selected = options.find((o) => o.value === value);
  const display = selected?.label ?? placeholder;

  const measureCoords = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    // Estimate menu height from option count when we don't have a
    // rendered ref yet (first paint). 30px per option + 8px padding
    // is conservative — actual menu uses py-1.5 per row.
    const menuHeight = menuRef.current?.offsetHeight ?? Math.min(280, options.length * 30 + 8);
    const spaceBelow = window.innerHeight - r.bottom;
    const spaceAbove = r.top;
    const openUp = spaceBelow < menuHeight + 8 && spaceAbove > spaceBelow;
    return {
      top: openUp ? Math.max(8, r.top - menuHeight - 4) : r.bottom + 4,
      left: align === 'right' ? r.right - (menuWidth ?? r.width) : r.left,
      width: menuWidth ?? r.width,
      openUp,
    };
  }, [align, menuWidth, options.length]);

  const reposition = useCallback(() => {
    const nextCoords = measureCoords();
    if (nextCoords) setCoords(nextCoords);
  }, [measureCoords]);

  const getSelectedIndex = useCallback(
    () => options.findIndex((o) => o.value === value),
    [options, value],
  );

  const handleTriggerClick = () => {
    if (disabled) return;
    setOpen((wasOpen) => {
      if (wasOpen) return false;
      const nextCoords = measureCoords();
      if (nextCoords) setCoords(nextCoords);
      setHighlight(getSelectedIndex());
      return true;
    });
  };

  // After the menu mounts and we know its real height, recompute
  // once so the openUp decision uses the actual height instead of
  // the estimate.
  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      reposition();
      setHighlight(getSelectedIndex());
    });
    return () => cancelAnimationFrame(frame);
  }, [open, reposition, getSelectedIndex]);

  // Outside click, ESC, arrow keys, scroll, resize, ResizeObserver.
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (triggerRef.current?.contains(t)) return;
      if (menuRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setOpen(false); triggerRef.current?.focus(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); setHighlight((h) => Math.min(options.length - 1, h + 1)); }
      else if (e.key === 'ArrowUp')   { e.preventDefault(); setHighlight((h) => Math.max(0, h - 1)); }
      else if (e.key === 'Enter')     {
        e.preventDefault();
        if (highlight >= 0 && highlight < options.length) {
          onChange(options[highlight].value);
          setOpen(false);
          triggerRef.current?.focus();
        }
      }
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    // Capture-phase scroll listener catches inner-container scrolls
    // (modal bodies, scrollable lists) before they hit the target.
    window.addEventListener('scroll', reposition, true);
    window.addEventListener('resize', reposition);
    // ResizeObserver on the trigger picks up layout shifts that
    // don't involve scroll/resize — e.g. parent flex changes, a
    // sibling collapses, the modal header animates in.
    const ro = triggerRef.current ? new ResizeObserver(reposition) : null;
    if (ro && triggerRef.current) ro.observe(triggerRef.current);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', reposition, true);
      window.removeEventListener('resize', reposition);
      ro?.disconnect();
    };
  }, [open, options, highlight, onChange, reposition]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={handleTriggerClick}
        className={cn(
          // min-h-10 keeps the trigger at the 40px tap-target floor set in
          // docs/design-direction.md; py-2 alone rendered it at 35px.
          'inline-flex min-h-10 items-center justify-between gap-2 px-3 py-2 rounded-lg',
          'bg-white/[0.04] border border-white/10 text-[11px] text-white',
          'hover:border-white/20 transition-colors',
          'focus:outline-none focus:border-white/20 focus:ring-1 focus:ring-white/30',
          'disabled:opacity-40 disabled:cursor-not-allowed',
          open && 'border-white/20',
          className,
        )}
      >
        {label && <span className="text-white/60 font-mono uppercase tracking-wider text-[10px]">{label}</span>}
        <span className="flex-1 text-left truncate">{triggerLabel ?? display}</span>
        <ChevronDown size={ICON_SIZE.xs} aria-hidden className={cn('text-white/60 transition-transform shrink-0', open && 'rotate-180')} />
      </button>

      {/* Portaled menu. Top-level z-200 keeps it above modals
          (z-100) and toasters (z-150). */}
      {open && coords && typeof document !== 'undefined' && createPortal(
        <div
          ref={menuRef}
          role="listbox"
          className={cn(
            'overlay-surface fixed z-[260] py-1 rounded-xl overflow-y-auto max-h-[60vh]',
            'border border-white/[0.12]',
'ui-pop',
          )}
          style={{
            top: coords.top,
            left: coords.left,
            width: coords.width,
            minWidth: 160,
            // Anchor the zoom-in animation to the side the menu
            // expanded from so it grows AWAY from the trigger.
            transformOrigin: coords.openUp ? 'bottom left' : 'top left',
          }}
        >
          {options.map((opt, i) => (
            <div key={opt.value}>
              {opt.separator && <div className="my-1 h-px bg-white/[0.08] mx-2" />}
              <button
                type="button"
                role="option"
                aria-selected={opt.value === value}
                onMouseEnter={() => setHighlight(i)}
                onClick={() => { onChange(opt.value); setOpen(false); triggerRef.current?.focus(); }}
                className={cn(
                  'mx-1 w-[calc(100%-0.5rem)] rounded-lg text-left flex items-center gap-2 px-2 py-1.5 text-[11px] text-white',
                  'transition-colors',
                  // Was bg-white/[0.04]: 4% white over a 95%-black panel, so
                  // the keyboard highlight was all but invisible. Same
                  // strength as ActionMenu's rows now.
                  highlight === i ? 'bg-white/[0.08]' : '',
                )}
              >
                <span className="w-3.5 flex items-center justify-center">
                  {opt.value === value && <Check size={ICON_SIZE.xs} className="text-white" aria-hidden />}
                </span>
                <span className="flex-1 truncate">{opt.label}</span>
                {opt.hint && <span className="text-[10px] text-white/40 font-mono">{opt.hint}</span>}
              </button>
            </div>
          ))}
        </div>,
        document.body,
      )}
    </>
  );
}
