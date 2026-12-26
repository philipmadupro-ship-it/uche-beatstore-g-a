'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState, useEffect, useRef } from 'react';
import {
  ChevronDown,
  Search,
  Bell,
  Menu,
  X,
  User,
} from '@/lib/ui/silverline';
import { ICONS, ICON_SIZE, ICON_STROKE } from '@/lib/ui/icons';
import { useCommandPalette } from '@/hooks/useCommandPalette';
import { ACCOUNT_GROUP, ALL_GROUPS, activeGroupFor, activeGroupIn, isItemActive, navGroupsFor, type NavGroup } from './model';
import { OrgSwitcher } from './OrgSwitcher';
import { useOrgShell } from '@/components/labelos/OrgShellContext';
import { Popover } from '@/components/ui/Popover';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { SessionContextControl } from './SessionContextControl';
import { ActivityPanel } from '@/components/activity/ActivityPanel';
import { useRealtimeTable } from '@/hooks/useRealtimeTable';
import { useDialogBehavior } from '@/hooks/useDialogBehavior';
import { cn } from '@/lib/utils';
import { useBrandArtwork } from '@/hooks/useBrandArtwork';
import { planMarkAllRead, planMarkRead } from '@/lib/notifications/read-state';
import { notificationHref } from '@/lib/labelos/notify-links';
import { presentNotification } from '@/lib/notifications/presentation';
import { NotificationPanel, usePanelWidth } from '@/components/notifications/NotificationPanel';
import { toast } from '@/hooks/useToast';
import {
  desktopNotificationsActive,
  selectDesktopNotifications,
  summarizeBurst,
} from '@/lib/notifications/desktop';

interface Notification {
  id: string;
  kind: string;
  title: string;
  body?: string | null;
  data?: unknown;
  read: boolean;
  created_at: string;
}

export function TopBar() {
  return <Suspense fallback={null}><WorkspaceNavigation /></Suspense>;
}

function WorkspaceNavigation() {
  const pathname = usePathname();
  const query = useSearchParams();
  const onHome = pathname === '/library' && query.get('view') !== 'all';
  const router = useRouter();
  const openPalette = useCommandPalette((s) => s.setOpen);
  const { logoUrl } = useBrandArtwork();
  const [activityOpen, setActivityOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobilePanelRef = useDialogBehavior({ open: mobileOpen, onClose: () => setMobileOpen(false) });

  // Inside a Label OS org shell (/o/<slug>) the hubs come from the org; on
  // the producer dashboard they are the producer's own, exactly as before
  // (navGroupsFor('producer', …) is NAV_GROUPS itself). Producer-only chrome
  // — search, store attention, session tempo, storefront, settings and
  // profile — calls producer-only routes, so a member who is not the
  // producer gets none of it and none of its requests. The bell is the one
  // exception: under an org it is that org's own (see Notifications below). The producer hubs
  // show only in the producer org the viewer owns: those links open the
  // viewer's own dashboard, which is that org only when it is theirs.
  const shell = useOrgShell();
  const producerChrome = !shell || shell.viewerIsProducer;
  const hubs = shell
    ? navGroupsFor(shell.org.kind, new Set(shell.capabilities), {
        slug: shell.org.slug,
        viewerIsProducer: shell.viewerIsProducer && shell.role === 'owner',
        modules: shell.modules,
        isOwner: shell.role === 'owner',
        role: shell.role,
      })
    : navGroupsFor('producer', null);
  const drawerGroups = !shell ? ALL_GROUPS : producerChrome ? [...hubs, ACCOUNT_GROUP] : hubs;
  const group = shell ? activeGroupIn(hubs, pathname) : activeGroupFor(pathname);
  // Same-page Home visits should update the view immediately, even while
  // the router is still processing the grid's replaceState.
  const openHome = (event: { preventDefault(): void }) => {
    if (pathname !== '/library' || !producerChrome) return;
    event.preventDefault();
    if (window.location.search) window.history.pushState(null, '', '/library');
    window.dispatchEvent(new Event('library:home'));
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
  const homeHref = producerChrome ? '/library' : `/o/${shell.org.slug}`;

  // ── Notifications ──────────────────────────────────────────────
  // On the producer dashboard the bell is the producer's (064, `/api/notifications`, exactly
  // as before). Inside an org shell it is that org's: this member's own direct asks there
  // (LABEL-23, `/api/org/<id>/notifications`) — a member who is not the producer gets a bell
  // too, but never the producer's store attention or activity log, which are producer routes.
  const orgBell = shell !== null;
  const bellEnabled = producerChrome || orgBell;
  const notifBase = shell ? `/api/org/${shell.org.id}/notifications` : '/api/notifications';
  const [notifs, setNotifs] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  /** The panel renders a page of rows; the badge counts every unread row. */
  const [hasMore, setHasMore] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const panelWidth = usePanelWidth();

  /**
   * Ids already handed to the OS, and whether we have completed a first fetch.
   *
   * Refs, not state: changing them must not re-render the whole top bar, and
   * they have to be readable by the very next poll rather than after React
   * flushes.
   */
  const desktopSeen = useRef<Set<string>>(new Set());
  const desktopPrimed = useRef(false);

  const fetchNotifs = async () => {
    try {
      const res = await fetch(notifBase);
      if (!res.ok) return;
      const j = await res.json();
      const rows: Notification[] = j.notifications ?? [];
      setNotifs(rows);
      setUnread(j.unread ?? 0);
      setHasMore(Boolean(j.hasMore));

      // Tell the operating system about anything new. The first pass through
      // here is priming: it records what already existed without firing, so
      // opening the app does not detonate the whole table at once.
      const picked = selectDesktopNotifications(rows, {
        seen: desktopSeen.current,
        primed: desktopPrimed.current,
      });
      desktopSeen.current = picked.seen;
      desktopPrimed.current = true;

      if (picked.fire.length > 0 && desktopNotificationsActive()) {
        for (const item of summarizeBurst(picked.fire)) {
          try {
            new window.Notification(item.title, {
              body: item.body ?? undefined,
              // Collapses repeats of the same row rather than stacking them.
              tag: item.id,
              // The only icon this project ships. Some platforms ignore SVG
              // here and fall back to the browser's own mark, which is fine —
              // a missing icon must not stop the alert.
              icon: '/icon.svg',
            });
          } catch {/* the OS refused it; not worth breaking the poll over */}
        }
      }
    } catch {/* silent */}
  };

  // ── Store attention ────────────────────────────────────────────
  // Listed beats missing a cover, a price, or BPM/key. This used to be a chip
  // on the library page; it belongs with the other things demanding the
  // producer's attention. Server-computed via /api/tracks/store-summary so we
  // don't pull the whole catalogue into the nav just to count three fields.
  //
  // Deliberately NOT added to `unread`: that badge is backed by the
  // notifications table and is cleared by marking rows read. A derived count
  // has nothing to mark, so folding it in would leave a badge that can never
  // be dismissed.
  const [attention, setAttention] = useState(0);

  const fetchAttention = async () => {
    try {
      const res = await fetch('/api/tracks/store-summary');
      if (!res.ok) return;
      const j = await res.json();
      const i = j?.issues ?? {};
      setAttention(
        (i.noCover?.count ?? 0) + (i.noPrice?.count ?? 0) + (i.noBpmKey?.count ?? 0),
      );
    } catch {/* silent */}
  };

  useEffect(() => {
    if (!bellEnabled) return;
    const id = window.setTimeout(() => {
      void fetchNotifs();
      if (!orgBell) void fetchAttention();
    }, 0);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fetchNotifs reads notifBase, which is in the deps
  }, [bellEnabled, orgBell, notifBase]);
  // 60-second polling fallback in case the realtime subscription doesn't fire
  // (e.g. the notifications table isn't in the realtime publication yet).
  useEffect(() => {
    if (!bellEnabled) return;
    const id = setInterval(fetchNotifs, 60_000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fetchNotifs reads notifBase, which is in the deps
  }, [bellEnabled, notifBase]);

  useRealtimeTable({
    table: 'notifications',
    enabled: bellEnabled,
    debounceMs: 400,
    onChange: fetchNotifs,
  });

  /**
   * Reading is something the producer does to a notification, not something
   * that happens because a panel rendered.
   *
   * Opening the bell used to fire `read_all`, so glancing at the panel cleared
   * everything in it — open it to check one sale and the other nineteen rows
   * were silently marked read and gone from the badge, whether or not they had
   * been scrolled to. Now nothing changes on open; a row is marked when it is
   * clicked, and clearing the lot is a button you press on purpose.
   */
  /**
   * Optimistic, but honest: if the server did not take the change, put the
   * panel and badge back and say so, instead of showing "read" for a row the
   * next poll will bring back unread.
   */
  const sendRead = (url: string, init: RequestInit, restore: () => void) => {
    const fail = () => {
      restore();
      toast.error('Couldn\'t mark as read', 'Nothing was changed. Try again.');
    };
    fetch(url, init).then((res) => { if (!res.ok) fail(); }).catch(fail);
  };

  const markRead = (ids: string[]) => {
    const plan = planMarkRead(notifs, unread, ids);
    if (!plan.changed) return;
    const prev = { notifs, unread };
    setNotifs(plan.next);
    setUnread(plan.unread);
    sendRead(
      `${notifBase}?action=read`,
      { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids: plan.ids }) },
      () => { setNotifs(prev.notifs); setUnread(prev.unread); },
    );
  };

  const markAllRead = () => {
    const plan = planMarkAllRead(notifs, unread);
    if (!plan.changed) return;
    const prev = { notifs, unread };
    setNotifs(plan.next);
    setUnread(plan.unread);
    sendRead(`${notifBase}?action=read_all`, { method: 'PATCH' }, () => { setNotifs(prev.notifs); setUnread(prev.unread); });
  };

  return (
    <>
      <header className="fixed top-0 left-0 right-0 bg-[var(--background-primary)]/95 backdrop-blur-md border-b border-white/10 z-30">
        {/* ── Row 1: brand · hubs · utilities ─────────────────────── */}
        <div className="h-14 flex items-center px-4 md:px-6 gap-3 md:gap-2.5 xl:gap-5">
          {/* Brand — the producer's logo when they have set one. Contained
              rather than covered: a wide wordmark cropped to fill loses its
              ends, and this is the one place the mark has to stay legible at
              24px. */}
          <Link href={homeHref} onNavigate={openHome} aria-label={shell ? `${shell.org.name} home` : 'U2C Beatstore home'} className="flex items-center gap-2.5 group shrink-0 -m-2.5 p-2.5">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logoUrl}
                alt=""
                className="h-7 w-7 rounded-[6px] object-contain"
              />
            ) : (
              <div className="w-6 h-6 rounded-[6px] bg-white flex items-center justify-center">
                <span className="text-[10px] font-black text-black tracking-tighter">U2C</span>
              </div>
            )}
            {/* The logo mark already says U2C, so the producer bar carries no
                text label. Inside an org shell the name stays: it tells a
                member which organisation they are in. */}
            {shell && (
              <span className="max-w-[16rem] truncate text-[11px] font-semibold tracking-[0.22em] uppercase text-white/90 group-hover:text-white hidden xl:inline">
                {shell.org.name}
              </span>
            )}
          </Link>

          {/* Organization switcher (Label OS). Renders nothing with the flag
              off or when the user has only one place to be. */}
          <OrgSwitcher />

          {/* Primary hubs — each opens its surfaces as a dropdown, so every
              destination is one click from a single row. This is what replaced
              the permanent second row of sub-tabs. */}
          <nav className="hidden md:flex items-center gap-2 lg:gap-3 xl:gap-4 flex-1">
            {producerChrome && <Link href="/library" onNavigate={openHome} aria-current={onHome ? 'page' : undefined}
              className={cn('workspace-pill inline-flex min-h-10 items-center px-3 lg:px-5 text-[11px] lg:text-sm',
                onHome ? 'bg-white/10 text-white' : 'text-white/60 hover:text-white')}>Home</Link>}
            {hubs.map((g) => (
              <HubMenu key={g.key} group={g} active={!onHome && group?.key === g.key} pathname={pathname} />
            ))}
          </nav>

          {/* Spacer on mobile so the right cluster hugs the edge */}
          <div className="flex-1 md:hidden" />

          {/* Search (⌘K) — desktop. /api/search is producer-only. */}
          {producerChrome && (<button
            onClick={() => openPalette(true)}
            className="workspace-field hidden md:flex items-center justify-center gap-2 size-9 xl:size-auto xl:h-9 xl:w-56 xl:justify-start bg-white/[0.04] border border-white/10 rounded-md xl:px-3 text-[11px] text-white/60 hover:border-white/20 hover:text-white transition-colors shrink-0"
            title="Search (⌘K)"
            aria-label="Search"
          >
            <Search size={ICON_SIZE.sm} aria-hidden />
            <span className="hidden xl:inline flex-1 text-left">Search</span>
            <kbd className="hidden xl:inline text-[9px] font-mono border border-white/10 rounded px-1 py-0.5">⌘K</kbd>
          </button>)}

          {/* Session tempo + key. The only always-visible chrome that can host
              it: a second TopBar row is not available (the hub dropdowns
              replaced one), so it is a pill that states the session and opens
              a popover to change it. The pill narrows to its icon on a phone
              rather than disappearing — mobile mirrors web. */}
          {producerChrome && <SessionContextControl />}

          {/* Search icon — mobile (opens ⌘K palette) */}
          {producerChrome && (<button
            onClick={() => openPalette(true)}
            className="ctl-tap [--tap-y:2px] md:hidden w-10 h-10 rounded-full flex items-center justify-center text-white/60 hover:text-white hover:bg-white/[0.04] transition-colors"
            aria-label="Search"
          >
            <Search size={ICON_SIZE.lg} aria-hidden />
          </button>)}

          {/* Notifications — the panel was `absolute`, alone among the app's
              overlays, so it clipped inside any ancestor with overflow or a
              backdrop-blur stacking context. `ui/Popover` portals to <body>,
              positions with viewport rect coords, clamps to the screen, and
              already closes on Escape and outside click. */}
          {bellEnabled && (<Popover
            width={panelWidth}
            align="right"
            open={notifOpen}
            onOpenChange={setNotifOpen}
            trigger={({ open, toggle, ref }) => (
              <button
                ref={ref as (el: HTMLButtonElement | null) => void}
                onClick={toggle}
                aria-expanded={open}
                aria-haspopup="dialog"
                className="ctl-tap [--tap-y:2px] size-8 pointer-coarse:size-10 rounded-full flex items-center justify-center text-white/60 hover:text-white hover:bg-white/[0.04] transition-colors relative shrink-0"
                aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
                title="Notifications"
              >
                <Bell size={ICON_SIZE.lg} aria-hidden />
                {unread > 0 && (
                  <span className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-white text-black text-[9px] font-black flex items-center justify-center leading-none">
                    {unread > 9 ? '9+' : unread}
                  </span>
                )}
              </button>
            )}
          >
              <NotificationPanel
                notifications={notifs}
                unread={unread}
                hasMore={hasMore}
                orgBell={orgBell}
                attention={attention}
                hrefFor={(n) => (shell ? notificationHref(shell.org.slug, n) : presentNotification(n).href)}
                onMarkRead={markRead}
                onMarkAllRead={markAllRead}
                onOpenActivity={() => { setNotifOpen(false); setActivityOpen(true); }}
                onNavigate={(href) => { setNotifOpen(false); router.push(href); }}
              />
          </Popover>)}

          {/* View public storefront */}
          {producerChrome && (<Link
            href="/store"
            target="_blank"
            rel="noopener noreferrer"
            title="View public storefront"
            aria-label="View public storefront"
            className="hidden md:flex ctl-tap [--tap-y:2px] size-8 pointer-coarse:size-10 rounded-full items-center justify-center text-white/60 hover:text-white hover:bg-white/[0.04] transition-colors shrink-0"
          >
            <ICONS.store size={ICON_SIZE.lg} aria-hidden />
          </Link>)}

          {/* Settings */}
          {producerChrome && (<Link
            href="/settings"
            aria-label="Open settings"
            title="Settings"
            aria-current={isItemActive('/settings', pathname) ? 'page' : undefined}
            className={cn(
              'hidden md:flex ctl-tap [--tap-y:2px] size-8 pointer-coarse:size-10 rounded-full items-center justify-center transition-colors shrink-0',
              isItemActive('/settings', pathname)
                ? 'bg-[var(--surface-primary)] text-white'
                : 'text-white/60 hover:text-white hover:bg-white/[0.04]',
            )}
          >
            <ICONS.settings size={ICON_SIZE.lg} aria-hidden />
          </Link>)}

          {/* Mobile menu — on the right, because that is the edge the drawer
              slides in from. A left-hand control opening a right-hand panel
              reads as a mistake every time. */}
          <button
            onClick={() => setMobileOpen(true)}
            className="ctl-tap [--tap-y:2px] md:hidden w-10 h-10 rounded-full flex items-center justify-center text-white/60 hover:text-white hover:bg-white/[0.04] transition-colors order-last"
            aria-label="Open navigation menu"
          >
            <Menu size={ICON_SIZE.lg} aria-hidden />
          </button>

          {/* Profile — account menu: profile + settings + sign out, so every
              dashboard page (owner, admin, collaborator) reaches sign-out. A Label OS
              member gets sign-out only: profile and settings are producer chrome. */}
          <Popover
            align="right"
            width={212}
            label="Account"
            trigger={({ open, toggle, ref }) => (
              <button
                ref={ref as (el: HTMLButtonElement | null) => void}
                onClick={toggle}
                aria-expanded={open}
                aria-haspopup="dialog"
                aria-label="Open account menu"
                title="Account"
                className={cn(
                  'flex items-center justify-center shrink-0 ctl-tap [--tap-y:2px] size-8 pointer-coarse:size-10 rounded-full border transition-colors',
                  open || isItemActive('/profile', pathname) || isItemActive('/settings', pathname)
                    ? 'bg-white/20 border-white/40'
                    : 'bg-white/[0.05] border-white/20 hover:border-white/30',
                )}
              >
                <User size={ICON_SIZE.md} aria-hidden className={open || isItemActive('/profile', pathname) ? 'text-white' : 'text-white/60'} />
              </button>
            )}
          >
            {(close) => (
              <nav className="p-1" aria-label="Account">
                {producerChrome && (<>
                <Link
                  href="/profile"
                  onClick={close}
                  aria-current={isItemActive('/profile', pathname) ? 'page' : undefined}
                  className={cn(
                    'tap flex min-h-10 items-center gap-3 rounded-lg px-2.5 text-[13px] font-medium tracking-tight transition-colors',
                    isItemActive('/profile', pathname) ? 'bg-[#101010] text-white' : 'text-white/65 hover:bg-white/[0.06] hover:text-white',
                  )}
                >
                  <User size={ICON_SIZE.md} strokeWidth={ICON_STROKE.thin} aria-hidden className="shrink-0" />
                  <span className="truncate">Profile</span>
                </Link>
                <Link
                  href="/settings"
                  onClick={close}
                  aria-current={isItemActive('/settings', pathname) ? 'page' : undefined}
                  className={cn(
                    'tap flex min-h-10 items-center gap-3 rounded-lg px-2.5 text-[13px] font-medium tracking-tight transition-colors',
                    isItemActive('/settings', pathname) ? 'bg-[#101010] text-white' : 'text-white/65 hover:bg-white/[0.06] hover:text-white',
                  )}
                >
                  <ICONS.settings size={ICON_SIZE.md} strokeWidth={ICON_STROKE.thin} aria-hidden className="shrink-0" />
                  <span className="truncate">Settings</span>
                </Link>
                </>)}
                {producerChrome && <div className="my-1 border-t border-white/10" />}
                <SignOutButton onDone={close} />
              </nav>
            )}
          </Popover>
        </div>

      </header>

      {/* ── Mobile drawer — grouped by hub ──────────────────────── */}
      {mobileOpen && (
        <>
          <div
            onClick={() => setMobileOpen(false)}
 className="md:hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-40 ui-fade-in duration-200"
          />
          <aside
            ref={mobilePanelRef}
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            tabIndex={-1}
 className="md:hidden fixed top-0 right-0 bottom-0 w-[min(85vw,300px)] z-50 bg-[var(--background-primary)] border-l border-white/[0.06] flex flex-col ui-drawer-right duration-300 focus:outline-none"
            style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.04]">
              <span className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.22em] uppercase text-white">
                {logoUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={logoUrl} alt="" className="h-6 w-6 rounded-[5px] object-contain" />
                )}
                {shell ? shell.org.name : 'U2C Beatstore'}
              </span>
              <button
                onClick={() => setMobileOpen(false)}
                className="ctl-tap [--tap-y:2px] size-8 pointer-coarse:size-10 rounded-full flex items-center justify-center text-white/60 hover:text-white hover:bg-white/[0.04] transition-colors"
                aria-label="Close menu"
              >
                <X size={ICON_SIZE.lg} aria-hidden />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 overflow-y-auto">
              {producerChrome && <Link href="/library" onNavigate={openHome} onClick={() => setMobileOpen(false)}
                aria-current={onHome ? 'page' : undefined}
                className="mb-3 block rounded-lg px-3 py-3 text-sm text-white/75 aria-[current=page]:bg-white/10">Home</Link>}
              {drawerGroups.map((g) => (
                <div key={g.key} className="mb-4 last:mb-0">
                  <p className="px-3 mb-1.5 text-[9px] font-mono uppercase tracking-[0.2em] text-white/50 flex items-center gap-1.5">
                    <g.icon size={14} />
                    {g.label}
                  </p>
                  <div className="space-y-0.5">
                    {g.items.map((it) => {
                      const active = !onHome && isItemActive(it.href, pathname, it.exact);
                      const Icon = it.icon;
                      return (
                        <Link
                          key={it.href}
                          href={it.href === '/library' ? '/library?view=all' : it.href}
                          onClick={() => setMobileOpen(false)}
                          aria-current={active ? 'page' : undefined}
                          className={cn(
                            'flex items-center gap-3 px-3 py-2.5 rounded-md text-[13px] transition-colors',
                            active
                              ? 'bg-[var(--surface-primary)] text-white'
                              : 'text-white/60 hover:text-white hover:bg-white/[0.04]',
                          )}
                        >
                          <Icon size={ICON_SIZE.md} strokeWidth={ICON_STROKE.thin} aria-hidden />
                          <span className="font-medium tracking-tight">{it.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>
            {/* Sign-out belongs in the chrome, not two pages deep — otherwise
                admin/collaborator roles have no visible way out on mobile. */}
            <div className="px-3 py-3 border-t border-white/[0.06]">
              <SignOutButton onDone={() => setMobileOpen(false)} />
            </div>
          </aside>
        </>
      )}

      <ActivityPanel open={activityOpen} onClose={() => setActivityOpen(false)} />
    </>
  );
}

/**
 * One primary hub, rendered as a dropdown of its surfaces.
 *
 * Replaces the second fixed nav row. That row showed the active hub's
 * surfaces permanently — 44px of chrome on every page to serve the moment you
 * actually change surface. As a menu, every destination stays one click away
 * while costing nothing at rest.
 *
 * The trigger navigates as well as opens: clicking "Catalog" goes to the
 * hub's first surface, so the common case (switch hub, take the default page)
 * is still a single click and does not require aiming at a menu item.
 */
function HubMenu({ group, active, pathname }: { group: NavGroup; active: boolean; pathname: string }) {

  return (
    <Popover
      width={216}
      trigger={({ open, toggle, ref }) => (
        <button
          ref={ref as (el: HTMLButtonElement | null) => void}
          onClick={toggle}
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-current={active ? 'page' : undefined}
          className={cn(
            'workspace-pill workspace-hub flex items-center justify-center gap-2 px-3 lg:px-5 xl:px-6',
            active || open
              ? 'bg-[var(--surface-primary)] text-white'
              : 'text-white/60 hover:bg-[#101010] hover:text-white',
          )}
        >
          <span>{group.label}</span>
          <ChevronDown
            size={ICON_SIZE.xs}
            aria-hidden
            className={cn('transition-transform duration-[var(--dur-fast)]', open ? 'rotate-180' : '')}
          />
        </button>
      )}
    >
      {(close) => (
        /* A list of destinations, not a command menu. It used to declare
           role="menu" with role="menuitem" links, which tells a screen reader
           to expect arrow-key navigation this popover never implemented —
           and the ARIA menu pattern is for application commands, not links.
           A labelled nav list keeps Tab working the way links already do. */
        <nav className="p-1" aria-label={`${group.label} pages`}>
          {group.items.map((it) => {
            const itemActive = isItemActive(it.href, pathname, it.exact);
            const ItemIcon = it.icon;
            return (
              <Link
                key={it.href}
                href={it.href === '/library' ? '/library?view=all' : it.href}
                onClick={close}
                aria-current={itemActive ? 'page' : undefined}
                className={cn(
                  'tap flex min-h-10 items-center gap-3 rounded-lg px-2.5 text-[13px] font-medium tracking-tight transition-colors',
                  itemActive ? 'bg-[var(--surface-primary)] text-white' : 'text-white/65 hover:bg-white/[0.06] hover:text-white',
                )}
              >
                <ItemIcon size={ICON_SIZE.md} strokeWidth={ICON_STROKE.thin} aria-hidden className="shrink-0" />
                <span className="truncate">{it.label}</span>
              </Link>
            );
          })}
        </nav>
      )}
    </Popover>
  );
}
