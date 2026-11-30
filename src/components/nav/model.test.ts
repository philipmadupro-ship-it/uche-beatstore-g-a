import { describe, expect, it } from 'vitest';
import { ALL_CAPABILITIES } from '@/lib/labelos/capabilities';
import { NAV_GROUPS, activeGroupIn, navGroupsFor, type NavGroup } from './model';

/** Labels, hrefs and icon names: everything a hub renders. */
function shape(groups: NavGroup[]) {
  const name = (icon: NavGroup['icon']) =>
    (icon as { displayName?: string }).displayName ?? (icon as { render?: { displayName?: string } }).render?.displayName ?? '?';
  return groups.map((g) => ({
    key: g.key,
    label: g.label,
    icon: name(g.icon),
    items: g.items.map((it) => ({ label: it.label, href: it.href, icon: name(it.icon) })),
  }));
}

/**
 * The producer's hubs as they were before Label OS (LABEL-09 acceptance
 * criterion 1). If this fails, the producer's dashboard nav changed.
 */
const PRODUCER_HUBS = [
  {
    key: 'catalog',
    label: 'Catalog',
    icon: 'Library',
    items: [
      { label: 'Library', href: '/library', icon: 'Library' },
      { label: 'Projects', href: '/projects', icon: 'Layers' },
      { label: 'Playlists', href: '/playlists', icon: 'ListMusic' },
      { label: 'Studio', href: '/studio', icon: 'AudioLines' },
      { label: 'Offline', href: '/offline', icon: 'CloudOff' },
      { label: 'Add-ons', href: '/addons', icon: 'Puzzle' },
    ],
  },
  {
    key: 'store',
    label: 'Store',
    icon: 'Store',
    items: [
      { label: 'Editor', href: '/store-editor', icon: 'Store' },
      { label: 'Cover Art', href: '/cover-art', icon: 'Palette' },
      { label: 'Sales', href: '/sales', icon: 'ShoppingBag' },
      { label: 'Analytics', href: '/analytics', icon: 'ChartColumn' },
    ],
  },
  {
    key: 'crm',
    label: 'CRM',
    icon: 'Users',
    items: [
      { label: 'Contacts', href: '/contacts', icon: 'Users' },
      { label: 'Campaigns', href: '/campaigns', icon: 'Send' },
      { label: 'Calendar', href: '/calendar', icon: 'Calendar' },
      { label: 'Links', href: '/links', icon: 'Link2' },
    ],
  },
];

describe('navGroupsFor: owner settings (LABEL-51)', () => {
  const orgItems = (groups: NavGroup[]) => groups.find((g) => g.key === 'org')!.items.map((i) => i.label);
  it('draws Settings only for the owner', () => {
    const caps = new Set(ALL_CAPABILITIES);
    expect(orgItems(navGroupsFor('label', caps, { slug: 'nsh', viewerIsProducer: false, isOwner: true }))).toContain('Settings');
    expect(orgItems(navGroupsFor('label', caps, { slug: 'nsh', viewerIsProducer: false, isOwner: false }))).not.toContain('Settings');
    expect(orgItems(navGroupsFor('label', caps, { slug: 'nsh', viewerIsProducer: false }))).not.toContain('Settings');
  });
});

describe('navGroupsFor', () => {
  it('the producer dashboard renders exactly the hubs it always had', () => {
    expect(shape(NAV_GROUPS)).toEqual(PRODUCER_HUBS);
    // The dashboard (no org shell) gets the very same objects, whatever the
    // capabilities say: nothing about it depends on Label OS.
    expect(navGroupsFor('producer', null)).toBe(NAV_GROUPS);
    expect(navGroupsFor('producer', new Set(ALL_CAPABILITIES))).toBe(NAV_GROUPS);
    expect(navGroupsFor('producer', new Set())).toBe(NAV_GROUPS);
  });

  it('a producer org opened by its producer: the same hubs, then the org’s own', () => {
    const groups = navGroupsFor('producer', new Set(ALL_CAPABILITIES), { slug: 'uche', viewerIsProducer: true });
    expect(shape(groups.slice(0, 3))).toEqual(PRODUCER_HUBS);
    expect(shape(groups.slice(3))).toEqual([
      { key: 'org', label: 'Organization', icon: 'Building2', items: [{ label: 'Members', href: '/o/uche/settings/members', icon: 'UsersRound' }, { label: 'Store listings', href: '/o/uche/releases/store', icon: 'Store' }] },
    ]);
  });

  it('a producer org opened by a member who is not the producer: only the org’s own pages', () => {
    // The producer hubs are producer-only routes (/library …); a member would bounce.
    const groups = navGroupsFor('producer', new Set(['catalog.read']), { slug: 'uche', viewerIsProducer: false });
    expect(groups.map((g) => g.key)).toEqual(['org']);
  });

  it('a label org lists the pages that exist for it, under its slug', () => {
    const groups = navGroupsFor('label', new Set(['catalog.read']), { slug: 'night-shift', viewerIsProducer: true });
    expect(shape(groups)).toEqual([
      { key: 'roster', label: 'Artists', icon: 'MicVocal', items: [{ label: 'Artists', href: '/o/night-shift/artists', icon: 'MicVocal' }, { label: 'Music', href: '/o/night-shift/music', icon: 'Music2' }] },
      { key: 'releases', label: 'Releases', icon: 'Disc3', items: [{ label: 'Releases', href: '/o/night-shift/releases', icon: 'Disc3' }] },
      { key: 'org', label: 'Organization', icon: 'Building2', items: [{ label: 'Members', href: '/o/night-shift/settings/members', icon: 'UsersRound' }, { label: 'Store listings', href: '/o/night-shift/releases/store', icon: 'Store' }] },
    ]);
  });

  it('the A&R inbox entry is for members who can review (LABEL-25), and only there', () => {
    const items = (caps: string[]) => navGroupsFor('label', new Set(caps), { slug: 'ns', viewerIsProducer: false }).find((g) => g.key === 'roster')?.items.map((i) => i.href);
    expect(items(['catalog.read', 'review.write'])).toEqual(['/o/ns/artists', '/o/ns/music', '/o/ns/ar']);
    expect(items(['catalog.read', 'review.comment'])).toEqual(['/o/ns/artists', '/o/ns/music']);
    expect(items(['catalog.read'])).toEqual(['/o/ns/artists', '/o/ns/music']);
  });

  it('Music (LABEL-37) is in the roster hub for anyone with catalog.read — a roster artist included, who then gets only their scope from the page — and for nobody else', () => {
    const music = (kind: string, caps: string[]) => navGroupsFor(kind, new Set(caps), { slug: 's', viewerIsProducer: false }).flatMap((g) => g.items).some((i) => i.href === '/o/s/music');
    expect(music('label', ['catalog.read'])).toBe(true);
    expect(music('label', ['catalog.read', 'catalog.write', 'audio.finished', 'review.comment', 'rights.read'])).toBe(true); // role artist
    expect(music('artist', ['catalog.read'])).toBe(true);
    expect(music('label', ['release.write'])).toBe(false);
    expect(music('label', [])).toBe(false);
    expect(music('producer', ['catalog.read'])).toBe(false);
  });

  it('the Artists hub needs catalog.read, and is for label and artist orgs only (LABEL-10)', () => {
    expect(navGroupsFor('label', new Set(), { slug: 'ns', viewerIsProducer: false }).map((g) => g.key)).toEqual(['org']);
    expect(navGroupsFor('artist', new Set(['catalog.read']), { slug: 'nova', viewerIsProducer: false }).map((g) => g.key)).toEqual(['roster', 'releases', 'org']);
    const producer = navGroupsFor('producer', new Set(ALL_CAPABILITIES), { slug: 'uche', viewerIsProducer: true });
    expect(producer.map((g) => g.key)).not.toContain('roster');
  });

  it('the Releases hub (LABEL-33) is for label and artist orgs, for a member who can read the catalogue, and nowhere else', () => {
    const keys = (kind: string, caps: string[], viewerIsProducer = false) => navGroupsFor(kind, new Set(caps), { slug: 's', viewerIsProducer }).map((g) => g.key);
    expect(keys('label', ['catalog.read'])).toContain('releases');
    expect(keys('artist', ['catalog.read'])).toContain('releases');
    expect(keys('label', [])).not.toContain('releases');
    expect(keys('label', ['release.write'])).not.toContain('releases');
    expect(keys('producer', ALL_CAPABILITIES as unknown as string[], true)).not.toContain('releases');
    expect(activeGroupIn(navGroupsFor('label', new Set(['catalog.read']), { slug: 's', viewerIsProducer: false }), '/o/s/releases/abc')?.key).toBe('releases');
  });

  it('a hub of a module the org is not licensed for is not drawn (LABEL-47); no list = the default licence', () => {
    const caps = new Set(['catalog.read', 'release.approve.legal', 'contracts.read', 'org.manage']);
    const keys = (modules?: string[]) => navGroupsFor('label', caps, { slug: 'ns', viewerIsProducer: false, modules }).map((g) => g.key);
    expect(keys()).toContain('rights');
    expect(keys(['contracts'])).toContain('rights');
    expect(keys(['export', 'digest'])).not.toContain('rights');
    expect(keys([])).toEqual(['roster', 'releases', 'org']);
    // A Set works too, and nothing else moves.
    expect(navGroupsFor('label', caps, { slug: 'ns', viewerIsProducer: false, modules: new Set(['store']) }).map((g) => g.key)).toEqual(['roster', 'releases', 'org']);
    // The producer's dashboard is unchanged whatever the list.
    expect(navGroupsFor('producer', null)).toBe(NAV_GROUPS);
  });

  it('the Rights hub (legal queue, LABEL-31) is for members who work the queue, in label orgs only (LABEL-70: an independent artist has no legal queue)', () => {
    const keys = (kind: string, caps: string[]) => navGroupsFor(kind, new Set(caps), { slug: 'ns', viewerIsProducer: false }).map((g) => g.key);
    expect(keys('label', ['catalog.read', 'release.approve.legal'])).toEqual(['roster', 'releases', 'rights', 'org']);
    expect(keys('label', ['catalog.read', 'release.write', 'contracts.read'])).toEqual(['roster', 'releases', 'rights', 'org']);
    expect(keys('artist', ['catalog.read', 'release.approve.legal'])).not.toContain('rights');
    // The catalogue ability alone, a reviewer, a producer function: no entry.
    expect(keys('label', ['catalog.read'])).not.toContain('rights');
    expect(keys('label', ['catalog.read', 'review.write'])).not.toContain('rights');
    expect(keys('label', ['catalog.read', 'rights.write'])).not.toContain('rights');
    expect(keys('producer', ['catalog.read', 'release.approve.legal', 'contracts.read'])).not.toContain('rights');
    const hub = navGroupsFor('label', new Set(['catalog.read', 'release.approve.legal']), { slug: 'ns', viewerIsProducer: false }).find((g) => g.key === 'rights');
    expect(hub?.items.map((i) => i.href)).toEqual(['/o/ns/rights/legal']);
  });

  it('the Contracts page (LABEL-57) is for contracts staff, rights readers and own-line members, in orgs licensed for contracts', () => {
    const hrefs = (caps: string[], modules?: string[]) =>
      navGroupsFor('label', new Set(caps), { slug: 'ns', viewerIsProducer: false, modules }).find((g) => g.key === 'rights')?.items.map((i) => i.href) ?? [];
    expect(hrefs(['catalog.read', 'contracts.read'])).toEqual(['/o/ns/rights/contracts']);
    expect(hrefs(['catalog.read', 'rights.read.own_line'])).toEqual(['/o/ns/rights/parties', '/o/ns/rights/contracts']);
    expect(hrefs(['catalog.read', 'rights.read'])).toEqual(['/o/ns/rights/parties', '/o/ns/rights/contracts']);
    expect(hrefs(['catalog.read', 'contracts.read'], ['export'])).toEqual([]);
    expect(hrefs(['catalog.read'])).toEqual([]);
    expect(navGroupsFor('producer', new Set(['contracts.read']), { slug: 'ns', viewerIsProducer: false }).some((g) => g.key === 'rights')).toBe(false);
  });

  it('Parties (LABEL-54) is in the Rights hub for anyone who reads a party; the legal queue stays for those who work it', () => {
    const hub = (kind: string, caps: string[], modules?: string[]) =>
      navGroupsFor(kind, new Set(caps), { slug: 'ns', viewerIsProducer: false, ...(modules ? { modules: new Set(modules) } : {}) }).find((g) => g.key === 'rights')?.items.map((i) => i.href);
    // An own-line producer, a rights reader (a roster artist holds it) and finance each get Parties.
    // (LABEL-57: a rights reader or own-line member also gets Contracts, their own, once sent.)
    expect(hub('label', ['catalog.read', 'rights.read.own_line'])).toEqual(['/o/ns/rights/parties', '/o/ns/rights/contracts']);
    expect(hub('label', ['catalog.read', 'rights.read'])).toEqual(['/o/ns/rights/parties', '/o/ns/rights/contracts']);
    expect(hub('label', ['finance.read'])).toEqual(['/o/ns/rights/parties']);
    // Legal gets both, queue second; without the contracts module the queue goes and Parties stays.
    expect(hub('label', ['catalog.read', 'rights.read', 'rights.read.own_line', 'release.approve.legal'])).toEqual(['/o/ns/rights/parties', '/o/ns/rights/contracts', '/o/ns/rights/legal']);
    expect(hub('label', ['catalog.read', 'rights.read', 'release.approve.legal'], ['store'])).toEqual(['/o/ns/rights/parties']);
    // Neither a reviewer nor marketing, and never a producer org.
    expect(hub('label', ['catalog.read', 'review.write'])).toBeUndefined();
    expect(hub('label', ['catalog.read', 'rights.write'])).toBeUndefined();
    expect(hub('producer', ['catalog.read', 'rights.read'])).toBeUndefined();
  });

  it('Connections (LABEL-41) is for label and artist orgs, for whoever holds org.manage', () => {
    // Store listings (LABEL-71) sits between Members and Connections for every kind that is licensed for the store.
    const items = (kind: string, caps: string[]) => navGroupsFor(kind, new Set(caps), { slug: 's', viewerIsProducer: false }).find((g) => g.key === 'org')?.items.map((i) => i.href);
    const STORE = '/o/s/releases/store';
    expect(items('label', ['org.manage', 'catalog.read'])).toEqual(['/o/s/settings/members', STORE, '/o/s/settings/connections']);
    expect(items('artist', ['org.manage'])).toEqual(['/o/s/settings/members', STORE, '/o/s/settings/connections']);
    expect(items('label', ['catalog.read'])).toEqual(['/o/s/settings/members', STORE]);
    expect(items('producer', ['org.manage'])).toEqual(['/o/s/settings/members', STORE]);
  });

  it('Store listings (LABEL-71) is drawn only for an org licensed for the store', () => {
    const items = (modules: string[]) => navGroupsFor('label', new Set(['catalog.read']), { slug: 's', viewerIsProducer: false, modules }).find((g) => g.key === 'org')?.items.map((i) => i.label);
    expect(items(['store'])).toContain('Store listings');
    expect(items(['finance'])).not.toContain('Store listings');
  });

  it('an org without its slug, or of an unknown kind, has nothing to link to', () => {
    expect(navGroupsFor('label', new Set(ALL_CAPABILITIES))).toEqual([]);
    expect(navGroupsFor('agency', new Set(ALL_CAPABILITIES), { slug: 'x', viewerIsProducer: true })).toEqual([]);
  });

  it('activeGroupIn finds the group of the current page, else the first', () => {
    const groups = navGroupsFor('label', new Set(), { slug: 'ns', viewerIsProducer: false });
    expect(activeGroupIn(groups, '/o/ns/settings/members')?.key).toBe('org');
    expect(activeGroupIn(groups, '/elsewhere')?.key).toBe('org');
    expect(activeGroupIn([], '/x')).toBeUndefined();
  });
});

describe('the admin centre entry (doc 25, phase 3)', () => {
  it('heads the Organization hub of a label or artist org for whoever manages members', () => {
    for (const kind of ['label', 'artist'] as const) {
      const org = navGroupsFor(kind, new Set(['catalog.read', 'members.manage']), { slug: 's', viewerIsProducer: false }).find((g) => g.key === 'org')!;
      expect(org.items[0]).toMatchObject({ label: 'Admin', href: '/o/s/settings' });
    }
  });
  it('is not drawn for a member who cannot manage the team, nor in a producer org', () => {
    const member = navGroupsFor('label', new Set(['catalog.read']), { slug: 's', viewerIsProducer: false }).find((g) => g.key === 'org')!;
    expect(member.items.map((i) => i.label)).not.toContain('Admin');
    const producer = navGroupsFor('producer', new Set(['members.manage']), { slug: 's', viewerIsProducer: true }).find((g) => g.key === 'org')!;
    expect(producer.items.map((i) => i.label)).not.toContain('Admin');
  });
});

describe('the artistic direction entry (LABEL-68)', () => {
  const hrefs = (kind: string, caps: string[], modules?: string[]) =>
    navGroupsFor(kind, new Set(caps), { slug: 'ns', viewerIsProducer: false, ...(modules ? { modules } : {}) }).find((g) => g.key === 'roster')?.items.map((i) => i.href) ?? [];

  it('is drawn for creative.read in a label or artist org, in the Artists hub', () => {
    expect(hrefs('label', ['catalog.read', 'creative.read'])).toContain('/o/ns/creative');
    expect(hrefs('artist', ['catalog.read', 'creative.read'])).toContain('/o/ns/creative');
  });
  it('is not drawn without creative.read, or in an org without the artistic department, or in a producer org', () => {
    expect(hrefs('label', ['catalog.read'])).not.toContain('/o/ns/creative');
    expect(hrefs('label', ['catalog.read', 'creative.read'], ['store', 'contracts'])).not.toContain('/o/ns/creative');
    expect(hrefs('label', ['catalog.read', 'creative.read'], ['artistic'])).toContain('/o/ns/creative');
    expect(navGroupsFor('producer', new Set(['catalog.read', 'creative.read']), { slug: 'ns', viewerIsProducer: false }).some((g) => g.key === 'roster')).toBe(false);
  });
});
