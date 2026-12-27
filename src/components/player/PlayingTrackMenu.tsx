'use client';

import { usePathname, useRouter } from 'next/navigation';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { lyricsStudioHref } from '@/lib/library/lyrics-link';
import { studioHref } from '@/lib/library/studio-link';
import { trackDestinations } from '@/lib/library/track-destinations';

export function PlayingTrackMenu({ id, close, minimise }: { id: string; close: () => void; minimise?: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const track = `/library/${encodeURIComponent(id)}`;
  function open(href: string) {
    close();
    if (pathname === track && href.split('#')[0] === track) {
      // Same track, including a panel the user closed without changing its hash.
      if (location.pathname + location.search + location.hash !== href) window.history.pushState(null, '', href);
      requestAnimationFrame(() => window.dispatchEvent(new Event('hashchange')));
    } else {
      router.push(href);
    }
  }
  return (
    <ActionMenu key={id} align="right" width={224} label="Track actions"
      triggerClassName={`${minimise ? 'hidden min-[360px]:flex' : 'flex'} size-8 items-center justify-center rounded-md border border-white/10 bg-white/[0.03] text-white/80 transition-colors hover:bg-white/10 hover:text-white aria-expanded:bg-white/15`}
      sections={[{ id: 'open', items: trackDestinations(
        () => open(track), () => open(lyricsStudioHref(id)), () => open(studioHref(id)), () => open(track + '#versions'),
      ) }, ...(minimise ? [{ id: 'player', items: [{ id: 'minimise', label: 'Minimise player', onSelect: minimise }] }] : [])]} />
  );
}
