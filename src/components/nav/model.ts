import {
  Layers, ListMusic, Users, Calendar, User, BarChart3, Palette,
  Building2, UsersRound, Mic2, Inbox, Disc3, Scale, Music2,
  ShieldCheck, LayoutDashboard, Puzzle,
} from '@/lib/ui/silverline';
import { ICONS } from '@/lib/ui/icons';
import { ORG_KINDS, type Capability } from '@/lib/labelos/capabilities';
import { canSeeLegalQueue } from '@/lib/labelos/legal-queue';
import { canSeeParties } from '@/lib/labelos/parties-view';
import { pageAllowed } from '@/lib/labelos/role-view';
import { canSeeContracts } from '@/lib/labelos/contracts-nav';
import { ADMIN_CENTRE_CAPABILITY } from '@/lib/labelos/admin-centre';

/**
 * Navigation model — Spotify-style hubs.
 *
 * The 12+ dashboard surfaces are grouped into 3 primary HUBS (Catalog / Store
 * / CRM) plus an Account group reached via the avatar. Routes are unchanged —
 * this is purely how the nav is presented.
 *
 * Lives in its own module because both the top bar and the secondary nav
 * panel render from it. Two copies of this list would drift the moment a
 * surface is added, and the symptom — a page reachable from one nav but not
 * the other — is the kind you only notice by accident.
 */
export interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
  /** Active on this exact path only: the item's href is also the prefix of its siblings' (Finance → Overview). */
  exact?: boolean;
}

export interface NavGroup {
  key: string;
  label: string;
  icon: NavItem['icon'];
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    key: 'catalog', label: 'Catalog', icon: ICONS.library,
    items: [
      { label: 'Library', href: '/library', icon: ICONS.library },
      { label: 'Projects', href: '/projects', icon: Layers },
      { label: 'Playlists', href: '/playlists', icon: ListMusic },
      { label: 'Studio', href: '/studio', icon: ICONS.studio },
      { label: 'Offline', href: '/offline', icon: ICONS.offline },
      { label: 'Add-ons', href: '/addons', icon: Puzzle },
    ],
  },
  {
    key: 'store', label: 'Store', icon: ICONS.store,
    items: [
      { label: 'Editor', href: '/store-editor', icon: ICONS.store },
      { label: 'Cover Art', href: '/cover-art', icon: Palette },
      { label: 'Sales', href: '/sales', icon: ICONS.sales },
      { label: 'Analytics', href: '/analytics', icon: BarChart3 },
    ],
  },
  {
    key: 'crm', label: 'CRM', icon: Users,
    items: [
      { label: 'Contacts', href: '/contacts', icon: Users },
      { label: 'Campaigns', href: '/campaigns', icon: ICONS.send },
      { label: 'Calendar', href: '/calendar', icon: Calendar },
      { label: 'Links', href: '/links', icon: ICONS.link },
    ],
  },
];

// Reached via the avatar rather than as a primary hub, but still a real group
// so the panel stays populated on /profile and /settings.
export const ACCOUNT_GROUP: NavGroup = {
  key: 'account', label: 'Account', icon: User,
  items: [
    { label: 'Profile', href: '/profile', icon: User },
    { label: 'Settings', href: '/settings', icon: ICONS.settings },
  ],
};

export const ALL_GROUPS = [...NAV_GROUPS, ACCOUNT_GROUP];

export function isItemActive(href: string, pathname: string, exact = false): boolean {
  return pathname === href || (!exact && pathname.startsWith(href + '/'));
}

export function activeGroupFor(pathname: string): NavGroup {
  return ALL_GROUPS.find((g) => g.items.some((it) => isItemActive(it.href, pathname))) ?? NAV_GROUPS[0];
}

/** The group of the current page among `groups`, else the first (undefined when empty). */
export function activeGroupIn(groups: readonly NavGroup[], pathname: string): NavGroup | undefined {
  return groups.find((g) => g.items.some((it) => isItemActive(it.href, pathname, it.exact))) ?? groups[0];
}

// ── Label OS (LABEL-09) ─────────────────────────────────────────────────

/** The org shell a nav is rendered in (`/o/<slug>/…`). */
export interface OrgNavContext {
  slug: string;
  /**
   * The viewer is the producer, i.e. may use the producer dashboard routes
   * (/library …). Those routes stay producer-only (06 §3.3), so a member of
   * a producer org who is not the producer is never shown links that bounce.
   */
  viewerIsProducer: boolean;
  /**
   * The modules the org is licensed for (LABEL-47, lib/labelos/entitlements).
   * A hub or entry that belongs to a module the org lacks is not drawn, since
   * its pages answer 404. Absent = the default licence (every module).
   */
  modules?: ReadonlySet<string> | readonly string[];
  /** The viewer's role is `owner` (LABEL-51): the owner-only settings entry is drawn. */
  isOwner?: boolean;
  /** The viewer's role in the org (LABEL-70): a label's roster artist gets "My music", not the label's roster wording. */
  role?: string;
}

/** Is the module in the org's licence? No list = the default (yes). */
function licensed(org: OrgNavContext, module: string): boolean {
  if (!org.modules) return true;
  return Array.isArray(org.modules) ? org.modules.includes(module) : (org.modules as ReadonlySet<string>).has(module);
}

/**
 * The pages every org has, under its slug. Every member can see who is in
 * their org (136's RLS lets them read co-members), so Members is not gated.
 */
function orgGroup(slug: string, orgKind: string, caps: ReadonlySet<Capability | string> | null, isOwner = false, storeLicensed = true): NavGroup {
  const base = `/o/${slug}`;
  const items: NavGroup['items'] = [{ label: 'Members', href: `${base}/settings/members`, icon: UsersRound }];
  // LABEL-71: the page where a credited artist answers "may this go on the store?" (the bell links to it) and where the
  // store owner sees the music of connected artists. Every member can open it; it shows each of them only what is theirs.
  if (storeLicensed) items.push({ label: 'Store listings', href: `${base}/releases/store`, icon: ICONS.store });
  // Doc 25 phase 3: the admin centre, first, for whoever runs the team of a label or artist org (lib/labelos/admin-centre's rule).
  if ((orgKind === 'label' || orgKind === 'artist') && caps?.has(ADMIN_CENTRE_CAPABILITY)) {
    items.unshift({ label: 'Admin', href: `${base}/settings`, icon: ShieldCheck });
  }
  // LABEL-41: label and artist orgs connect to each other; the people who run the org manage it.
  if ((orgKind === 'label' || orgKind === 'artist') && caps?.has('org.manage')) {
    items.push({ label: 'Connections', href: `${base}/settings/connections`, icon: ICONS.link });
  }
  // LABEL-51: the owner's settings (gates, thresholds, departments).
  if (isOwner && orgKind !== 'producer') items.push({ label: 'Settings', href: `${base}/settings/organization`, icon: ICONS.settings });
  return { key: 'org', label: 'Organization', icon: Building2, items };
}

/**
 * The roster hub (LABEL-10): the org's artists, which are its contacts
 * (17 R3). Label and artist orgs only — a producer org's people are the
 * producer's CRM, which the producer hubs already reach — and only for a
 * member who can see the catalogue (the page's own capability).
 */
function rosterGroup(slug: string, caps: ReadonlySet<Capability | string> | null, orgKind: string, role: string | undefined, artistic: boolean): NavGroup {
  // LABEL-37: Music is the org-wide list of songs with the structured filter bar and saved views; same capability as the roster.
  // LABEL-70: an independent artist's org and a label's roster artist have no roster to run: "My music" and their own artist page.
  if (orgKind === 'artist' || role === 'artist') {
    const own: NavGroup['items'] = [
      { label: 'My music', href: `/o/${slug}/music`, icon: Music2 },
      { label: 'Artist profile', href: `/o/${slug}/artists`, icon: Mic2 },
    ];
    // LABEL-68 / 70: an independent artist who holds the artistic department (`creative.read`) keeps its workspace.
    if (artistic && caps?.has('creative.read')) own.push({ label: 'Artistic direction', href: `/o/${slug}/creative`, icon: Palette });
    return { key: 'roster', label: 'My music', icon: Music2, items: own };
  }
  const items: NavGroup['items'] = [
    { label: 'Artists', href: `/o/${slug}/artists`, icon: Mic2 },
    { label: 'Music', href: `/o/${slug}/music`, icon: Music2 },
  ];
  // The A&R inbox (LABEL-25) is the reviewers' queue: only a member who can rate sees the entry. The page is a label staff tool (`pageAllowed('ar')`, LABEL-70): a roster artist reads the reviews of their songs on the song page.
  if (caps?.has('review.write')) items.push({ label: 'A&R inbox', href: `/o/${slug}/ar`, icon: Inbox });
  // The artistic direction workspace (LABEL-68): `creative.read`, in an org that has the artistic department.
  if (artistic && caps?.has('creative.read')) items.push({ label: 'Artistic direction', href: `/o/${slug}/creative`, icon: Palette });
  return { key: 'roster', label: 'Artists', icon: Mic2, items };
}

/**
 * The release hub (LABEL-33, 07 §2.5): the board of every release with its
 * gates. Label and artist orgs, for a member who can see the catalogue — the
 * board's own capability — so the entry never points at a page that 404s.
 */
function releasesGroup(slug: string): NavGroup {
  return { key: 'releases', label: 'Releases', icon: Disc3, items: [{ label: 'Releases', href: `/o/${slug}/releases`, icon: Disc3 }] };
}

/**
 * The rights hub: Parties (LABEL-54) — the rights holders and their payee data,
 * for anyone who reads a party at all (`canSeeParties`; what they are shown is
 * the server's call) — and the legal queue (LABEL-31), for the members who work
 * it: the legal gate or the contracts, plus the catalogue (`canSeeLegalQueue`,
 * the page's own check), in orgs licensed for the contracts module. Label and
 * artist orgs only. The IA's wider Rights hub (splits overview) grows here; a
 * link to a page not built would be a dead link.
 */
function rightsGroup(slug: string, items: { parties: boolean; legal: boolean; contracts: boolean }): NavGroup | null {
  const links = [
    ...(items.parties ? [{ label: 'Parties', href: `/o/${slug}/rights/parties`, icon: UsersRound }] : []),
    ...(items.contracts ? [{ label: 'Contracts', href: `/o/${slug}/rights/contracts`, icon: ICONS.contract }] : []),
    ...(items.legal ? [{ label: 'Legal queue', href: `/o/${slug}/rights/legal`, icon: Scale }] : []),
  ];
  return links.length === 0 ? null : { key: 'rights', label: 'Rights', icon: Scale, items: links };
}

/**
 * The finance hub (LABEL-62): Earnings — the imported distributor files and the
 * needs-review queue. For anyone who reads finance, in orgs licensed for the
 * finance module (the page's own check). Statements (LABEL-63) and the overview and advances
 * ledger (LABEL-64) live here too.
 */
function financeGroup(slug: string): NavGroup {
  return { key: 'finance', label: 'Finance', icon: ICONS.financeOverview, items: [
      { label: 'Overview', href: `/o/${slug}/finance`, icon: ICONS.financeOverview, exact: true },
      { label: 'Earnings', href: `/o/${slug}/finance/earnings`, icon: ICONS.financeEarnings },
      { label: 'Advances', href: `/o/${slug}/finance/advances`, icon: ICONS.financeAdvances },
      { label: 'Statements', href: `/o/${slug}/finance/statements`, icon: ICONS.financeStatements },
    ],
  };
}

/** The executive overview (LABEL-67): one link, for the persons `pageAllowed('exec')` admits. */
function execGroup(slug: string): NavGroup {
  return { key: 'exec', label: 'Executive', icon: LayoutDashboard, items: [{ label: 'Overview', href: `/o/${slug}/exec`, icon: LayoutDashboard, exact: true }] };
}

/**
 * The hubs for an org context (07-information-architecture.md §1). One model,
 * one function, so the top bar and the org shell cannot drift.
 *
 * - The producer's dashboard (no org shell): `NAV_GROUPS`, the same objects as
 *   before Label OS, whatever the capabilities. The producer's personal org
 *   IS that dashboard.
 * - Inside an org shell: a producer org shows the producer hubs to its
 *   producer, then the org's own pages; a label or artist org shows the pages
 *   that exist for it: Artists (LABEL-10, catalog.read), then the org's own
 *   pages. The IA's other label hubs (Overview, Releases, A&R, Rights) are
 *   added here by the tasks that build those pages (LABEL-17, 18, 24, 29,
 *   31; Releases is LABEL-33's), each gated on its capability in `caps`; a hub that pointed at a
 *   page not yet built would be a dead link.
 * - Anything unknown: no hubs.
 */
export function navGroupsFor(
  orgKind: string,
  caps: ReadonlySet<Capability | string> | null,
  org?: OrgNavContext,
): NavGroup[] {
  if (!(ORG_KINDS as readonly string[]).includes(orgKind)) return [];
  if (!org) return orgKind === 'producer' ? NAV_GROUPS : [];
  const producerHubs = orgKind === 'producer' && org.viewerIsProducer ? NAV_GROUPS : [];
  const roster = orgKind !== 'producer' && caps?.has('catalog.read') ? [rosterGroup(org.slug, caps, orgKind, org.role, licensed(org, 'artistic'))] : [];
  const releases = orgKind !== 'producer' && caps?.has('catalog.read') ? [releasesGroup(org.slug)] : [];
  // The legal queue belongs to the contracts module (LABEL-47); Parties is for anyone who reads a party.
  const rightsHub =
    orgKind !== 'producer' && caps
      ? rightsGroup(org.slug, { parties: canSeeParties(caps), legal: orgKind === 'label' && canSeeLegalQueue(caps) && licensed(org, 'contracts'), contracts: canSeeContracts(caps) && licensed(org, 'contracts') })
      : null;
  const rights = rightsHub ? [rightsHub] : [];
  const finance = orgKind !== 'producer' && caps?.has('finance.read') && licensed(org, 'finance') ? [financeGroup(org.slug)] : [];
  // LABEL-63: the payee's own artist (a roster artist, or the owner of an artist org) reads the statements issued to them.
  // Finance staff already have the Finance hub (with Statements); everyone else who may open the page (`pageAllowed('statements')`: a roster artist, or the owner of an artist org) gets their own.
  const ownStatements =
    orgKind !== 'producer' && caps && !caps.has('finance.read') &&
    pageAllowed('statements', { kind: orgKind, role: org.role ?? (org.isOwner ? 'owner' : ''), capabilities: caps, modules: org.modules })
      ? [{ key: 'finance', label: 'Finance', icon: ICONS.financeOverview, items: [{ label: 'My statements', href: `/o/${org.slug}/finance/statements`, icon: ICONS.financeStatements }] } as NavGroup]
      : [];
  const exec = orgKind !== 'producer' && caps && pageAllowed('exec', { kind: orgKind, role: org.role ?? (org.isOwner ? 'owner' : ''), capabilities: caps, modules: org.modules }) ? [execGroup(org.slug)] : [];
  return [...producerHubs, ...roster, ...releases, ...rights, ...finance, ...ownStatements, ...exec, orgGroup(org.slug, orgKind, caps, org.isOwner === true, licensed(org, 'store'))];
}
