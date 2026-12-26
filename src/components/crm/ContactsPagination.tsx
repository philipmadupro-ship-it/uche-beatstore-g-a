'use client';

import { ChevronLeft, ChevronRight } from '@/lib/ui/silverline';
import { Dropdown } from '@/components/ui/Dropdown';
import { pageCount } from '@/lib/contacts/filters';

/**
 * Page-based pagination bar. Replaces the old infinite-scroll window.
 * Shows "Showing 26–50 of 487", « Prev [1][2]…[20] Next », and a page-size select.
 */
export function ContactsPagination({
  total, page, pageSize, onPage, onPageSize,
}: {
  total: number;
  page: number;
  pageSize: number;
  onPage: (p: number) => void;
  onPageSize: (n: number) => void;
}) {
  if (total === 0) return null;
  const pages = pageCount(total, pageSize);
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  // Compact page-number window: 1 … (p-1) p (p+1) … last
  const nums: (number | '…')[] = [];
  const push = (n: number) => { if (!nums.includes(n)) nums.push(n); };
  push(1);
  if (page - 1 > 2) nums.push('…');
  for (let p = Math.max(2, page - 1); p <= Math.min(pages - 1, page + 1); p++) push(p);
  if (page + 1 < pages - 1) nums.push('…');
  if (pages > 1) push(pages);

  return (
    <div className="flex items-center justify-between gap-4 px-1 py-3 [font-family:system-ui,sans-serif] flex-wrap">
      <div className="flex items-center gap-3">
        <span className="text-xs text-white/65 tabular-nums">
          Showing {from}–{to} of {total.toLocaleString()}
        </span>
        <Dropdown
          value={String(pageSize)}
          onChange={(v) => onPageSize(Number(v))}
          options={[{ value: '25', label: '25 / page' }, { value: '50', label: '50 / page' }, { value: '100', label: '100 / page' }]}
          menuWidth={110}
          align="left"
          className="min-h-8 rounded-full py-1 px-3 text-xs"
          aria-label="Rows per page"
        />
      </div>

      <div className="flex items-center gap-1">
        <button
          onClick={() => onPage(page - 1)}
          disabled={page <= 1}
          className="h-8 px-2 rounded-md flex items-center gap-1 text-[11px] text-white/80 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
        >
          <ChevronLeft size={14} /> Prev
        </button>
        {nums.map((n, i) =>
          n === '…' ? (
            <span key={`gap-${i}`} className="px-1.5 text-[11px] text-white/40">…</span>
          ) : (
            <button
              key={n}
              onClick={() => onPage(n)}
              className={`h-8 min-w-8 px-2 rounded-md text-[11px] font-medium tabular-nums transition-colors ${
                n === page ? 'bg-white/[0.14] text-white font-bold' : 'text-white/80 hover:text-white hover:bg-white/10'
              }`}
            >
              {n}
            </button>
          ),
        )}
        <button
          onClick={() => onPage(page + 1)}
          disabled={page >= pages}
          className="h-8 px-2 rounded-md flex items-center gap-1 text-[11px] text-white/80 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
        >
          Next <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}
