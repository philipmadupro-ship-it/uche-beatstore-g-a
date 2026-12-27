import type { MenuAction } from '@/lib/ui/action-menu';

/** Shared by the library row and the currently playing track. */
export function trackDestinations(details?: () => void, lyrics?: () => void, studio?: () => void, versions?: () => void): MenuAction[] {
  return [
    { id: 'details', label: 'View details', shortcut: 'I', shortcutKey: 'i', hidden: !details, onSelect: () => details?.() },
    { id: 'lyrics', label: 'Lyrics Studio', shortcut: 'L', shortcutKey: 'l', hidden: !lyrics, onSelect: () => lyrics?.() },
    { id: 'versions', label: 'Version history', shortcut: 'V', shortcutKey: 'v', hidden: !versions, onSelect: () => versions?.() },
    { id: 'studio', label: 'Send to studio', shortcut: 'S', shortcutKey: 's', hidden: !studio, onSelect: () => studio?.() },
  ];
}
