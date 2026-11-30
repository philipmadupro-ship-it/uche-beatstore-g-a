'use client';

/**
 * PageHeader — the one consistent dashboard page header.
 *
 * Every dashboard surface (Library, Projects, Sales, Contacts…) used to
 * hand-roll its own header with different title sizes, container widths, and
 * action placement. This unifies them into one calm, premium pattern so the
 * producer side reads as a single product, and the PRIMARY action always
 * lives top-right where the eye expects it (fewer "where do I click?").
 *
 * Layout: eyebrow · title · description on the left; meta + actions on the
 * right (stacks on mobile). Pair with <PageContainer> for the matching width
 * and padding.
 */

import type { ReactNode } from 'react';
import { MusicReactiveBackdrop } from '@/components/ui/MusicReactiveBackdrop';

interface PageHeaderProps {
  /** Small mono label above the title, e.g. "Work in progress". */
  eyebrow?: string;
  title: string;
  /** One-line context under the title. */
  description?: string;
  /** Primary + secondary action buttons (top-right). */
  actions?: ReactNode;
  /** Quiet metric/count shown beside the actions, e.g. "12 projects". */
  meta?: ReactNode;
  /** Optional extra row under the header (filters, tabs). */
  children?: ReactNode;
  /**
   * Keep the actions BELOW the title until `lg`. For headers with a long
   * action row (Store Editor): side by side at tablet width the title was
   * squeezed to a sliver.
   */
  stackUntilLg?: boolean;
}

export function PageHeader({ eyebrow, title, description, actions, meta, children, stackUntilLg = false }: PageHeaderProps) {
  return (
    <header className="relative isolate mb-6 sm:mb-8">
      <MusicReactiveBackdrop className="-inset-x-8 -top-10 -bottom-6 -z-10" />
      <div className={stackUntilLg
        ? 'flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between'
        : 'flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4'}
      >
        <div className="min-w-0">
          {eyebrow && (
            <p className="text-[10px] font-mono uppercase tracking-[0.22em] text-white/60 mb-2">{eyebrow}</p>
          )}
          <h1 className="text-[28px] sm:text-[32px] md:text-[40px] font-bold tracking-tight text-white leading-[1.05] font-heading">
            {title}
          </h1>
          {description && (
            <p className="text-[11px] text-white/70 max-w-xl mt-2 leading-relaxed">{description}</p>
          )}
        </div>

        {/* Actions row wraps below sm. `shrink-0` + nowrap meant it kept its
            full intrinsic width inside a narrower parent, pushing trailing
            controls past the viewport edge — at 375px the contacts header's
            "Import" sat at x=484 and was clipped rather than scrollable, so it
            could not be reached at all. Shared by every dashboard page that
            passes `actions`, so this was never a contacts-only problem. */}
        {(meta || actions) && (
          <div className={stackUntilLg
            ? 'flex flex-wrap items-center gap-3 sm:gap-4 lg:shrink-0'
            : 'flex flex-wrap items-center gap-3 sm:gap-4 sm:shrink-0'}
          >
            {meta && (
              <span className="text-[11px] font-mono text-white/50 uppercase tracking-wider whitespace-nowrap">{meta}</span>
            )}
            {actions}
          </div>
        )}
      </div>

      {children && <div className="mt-5">{children}</div>}
    </header>
  );
}

/**
 * PageContainer — the consistent dashboard page width + horizontal padding.
 * One max-width (1400px) and one gutter scale so every surface aligns.
 * `fluid` drops the max-width (same gutters) for full-page tools like the
 * storefront builder, where 1400px would waste most of a large screen.
 */
export function PageContainer({ children, className = '', fluid = false }: { children: ReactNode; className?: string; fluid?: boolean }) {
  return (
    <div className={`${fluid ? '' : 'max-w-[1400px] '}mx-auto px-4 sm:px-6 md:px-10 pt-6 md:pt-8 ${className}`}>
      {children}
    </div>
  );
}
