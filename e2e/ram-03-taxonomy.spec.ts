import { expect, test, type Page } from '@playwright/test';
import { startStubSupabase, signInCookie, stubSupabaseConfigured } from './fixtures/stub-supabase';
import { makeContacts } from './fixtures/crm-contacts';
import { buildTaxonomy, normalizeRowInput, positionsFor, slugKey, type TaxonomyRow } from '../src/lib/crm/taxonomy';

/**
 * RAM-03: stages and roles are the producer's own. The page talks to a
 * STATEFUL stand-in of /api/crm/taxonomy (same pure rules as the real route:
 * keys, validation, order), so "change it, reload, it is still there" is
 * exercised in a browser. The real route, table and constraints are covered by
 * route.test.ts and supabase/local/checks/212_crm_taxonomy.sql.
 */
const day = 86_400_000;
const ago = (n: number) => new Date(Date.now() - n * day).toISOString();
type C = ReturnType<typeof makeContacts>[number];

let stub: Awaited<ReturnType<typeof startStubSupabase>> = null;
test.beforeAll(async () => { if (stubSupabaseConfigured()) stub = await startStubSupabase(); });
test.afterAll(async () => { await stub?.close(); });
test.beforeEach(async ({ context, baseURL }) => { if (stub) await context.addCookies([signInCookie(baseURL!)]); });

const FIXTURE: C[] = [
  { id: 'c-pia', name: 'Pia Press', email: 'pia@example.com', category: 'press', secondary_category: null, crm_status: 'prospect', tags: [], created_at: ago(30), role: null, label: null, buyer_pipeline_status: null },
  { id: 'c-kai', name: 'Kai Friend', email: 'kai@example.com', category: 'friend', secondary_category: null, crm_status: 'legacy-stage', tags: [], created_at: ago(20), role: null, label: null, buyer_pipeline_status: null },
] as C[];

interface Fake { rows: TaxonomyRow[]; patches: unknown[]; ready: boolean }

async function stubApis(page: Page, fake: Fake, contacts: C[] = FIXTURE) {
  const lists = () => ({ schemaReady: fake.ready, stages: buildTaxonomy('stage', fake.rows), roles: buildTaxonomy('role', fake.rows) });
  await page.route('**/api/**', (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname;
    if (p === '/api/crm/taxonomy') {
      if (req.method() === 'GET') return route.fulfill({ json: lists() });
      if (!fake.ready) return route.fulfill({ status: 503, json: { error: 'needs migration 212' } });
      const b = req.postDataJSON();
      if (req.method() === 'PUT') {
        const entries = buildTaxonomy(b.kind, fake.rows);
        const key = b.key ?? slugKey(b.label, entries.map((e) => e.key));
        const cur = fake.rows.find((r) => r.kind === b.kind && r.key === key);
        const n = normalizeRowInput({
          kind: b.kind, key, label: b.label ?? cur?.label ?? null,
          color: b.color !== undefined ? b.color : cur?.color ?? null,
          hidden: b.hidden ?? cur?.hidden ?? false,
          role_group: b.role_group !== undefined ? b.role_group : cur?.role_group ?? null,
          position: cur?.position ?? null,
        });
        if (!n.ok) return route.fulfill({ status: 400, json: { error: n.error } });
        fake.rows = [...fake.rows.filter((r) => !(r.kind === b.kind && r.key === key)), n.row];
        return route.fulfill({ status: cur ? 200 : 201, json: { key, ...lists() } });
      }
      if (req.method() === 'PATCH') {
        const pos = positionsFor(b.order);
        const entries = buildTaxonomy(b.kind, fake.rows);
        fake.rows = [
          ...fake.rows.filter((r) => r.kind !== b.kind),
          ...entries.map((e) => {
            const cur = fake.rows.find((r) => r.kind === b.kind && r.key === e.key);
            return { kind: b.kind, key: e.key, label: cur?.label ?? null, color: cur?.color ?? null, hidden: cur?.hidden ?? false, role_group: cur?.role_group ?? null, position: pos[e.key] ?? null } as TaxonomyRow;
          }),
        ];
        return route.fulfill({ json: lists() });
      }
    }
    if (p === '/api/contacts') return route.fulfill({ json: contacts });
    if (p === '/api/beat_sends') return route.fulfill({ json: { sends: [] } });
    if (p === '/api/contacts/scores') return route.fulfill({ json: { scores: {} } });
    if (p === '/api/contacts/segments') return route.fulfill({ json: { segments: [] } });
    if (p === '/api/contacts/artists') return route.fulfill({ json: { schemaReady: true, artists: [] } });
    if (p === '/api/contacts/roles') return route.fulfill({ json: { contacts: [] } });
    if (p === '/api/tracks') return route.fulfill({ json: [] });
    if (p === '/api/projects') return route.fulfill({ json: { projects: [] } });
    if (p === '/api/campaigns') return route.fulfill({ json: { campaigns: [] } });
    if (p === '/api/email') return route.fulfill({ json: { fromEmail: 'hello@example.com', producerName: 'Uche' } });
    if (p === '/api/beat_sends/duplicates') return route.fulfill({ json: { duplicates: [] } });
    const m = p.match(/^\/api\/contacts\/([^/]+)$/);
    if (m && req.method() === 'PATCH') { fake.patches.push({ id: m[1], ...req.postDataJSON() }); return route.fulfill({ json: { contact: {} } }); }
    if (m) return route.fulfill({ json: { contact: contacts.find((c) => c.id === m[1]) ?? contacts[0] } });
    return route.fulfill({ json: { items: [], activity: [], tasks: [], summary: {} } });
  });
}

async function openList(page: Page) {
  await page.addInitScript(() => { try { localStorage.setItem('contacts.view', 'network'); } catch { /* */ } });
  await page.goto('/contacts');
  await expect(async () => {
    await page.getByTitle('Refresh').click();
    await expect(page.getByTestId('contact-row').first()).toBeVisible({ timeout: 2500 });
  }).toPass({ timeout: 25_000 });
}
const row = (page: Page, name: string) => page.getByTestId('contact-row').filter({ hasText: name });
const customise = (page: Page) => page.getByRole('button', { name: 'Customise stages and roles' }).first().click();

test('add a stage and a role, reload: both are still there and usable on a contact', async ({ page }) => {
  const fake: Fake = { rows: [], patches: [], ready: true };
  await stubApis(page, fake);
  await openList(page);

  await customise(page);
  await page.getByLabel('New stage name').fill('Hot lead');
  await page.getByRole('button', { name: 'Add stage' }).click();
  await expect(page.getByTestId('taxonomy-row-hot-lead')).toBeVisible();

  await page.getByRole('tab', { name: 'Roles' }).click();
  await page.getByLabel('New role name').fill('Vocalist');
  await page.getByRole('button', { name: 'Add role' }).click();
  await expect(page.getByTestId('taxonomy-row-vocalist')).toBeVisible();
  await page.keyboard.press('Escape');

  await page.reload();
  await expect(async () => {
    await page.getByTitle('Refresh').click();
    await expect(page.getByTestId('contact-row').first()).toBeVisible({ timeout: 2500 });
  }).toPass({ timeout: 25_000 });

  // The row menu now offers the new stage and the new role, and writing them PATCHes the key.
  await page.getByRole('button', { name: 'More actions for Pia Press' }).click();
  await page.getByRole('menuitemcheckbox', { name: 'Hot lead' }).click();
  await expect.poll(() => fake.patches).toContainEqual({ id: 'c-pia', crm_status: 'hot-lead' });
  await page.getByRole('button', { name: 'More actions for Pia Press' }).click();
  await page.getByRole('menuitemcheckbox', { name: 'Vocalist' }).click();
  await expect.poll(() => fake.patches).toContainEqual({ id: 'c-pia', category: 'vocalist' });
});

test('rename a built-in stage: the contact keeps its key, the label changes everywhere after reload', async ({ page }) => {
  const fake: Fake = { rows: [], patches: [], ready: true };
  await stubApis(page, fake);
  await openList(page);
  await expect(row(page, 'Pia Press').getByRole('button', { name: /CRM stage for Pia Press/ })).toContainText('Prospect');

  await customise(page);
  await page.getByRole('button', { name: 'Edit stage name for Prospect' }).click();
  const input = page.getByRole('textbox', { name: /stage name for Prospect/ });
  await input.fill('Cold lead');
  await input.press('Enter');
  await expect(page.getByTestId('taxonomy-row-prospect')).toContainText('Cold lead');
  await page.keyboard.press('Escape');

  await page.reload();
  await expect(async () => {
    await page.getByTitle('Refresh').click();
    await expect(page.getByTestId('contact-row').first()).toBeVisible({ timeout: 2500 });
  }).toPass({ timeout: 25_000 });
  await expect(row(page, 'Pia Press').getByRole('button', { name: /CRM stage for Pia Press/ })).toContainText('Cold lead');
  // Stored value untouched: the rename never rewrote a contact.
  expect(fake.patches).toEqual([]);
});

test('reorder and hide: the picker follows, and a contact on a hidden or unknown stage still shows it', async ({ page }) => {
  const fake: Fake = { rows: [], patches: [], ready: true };
  await stubApis(page, fake);
  await openList(page);
  await customise(page);
  await page.getByRole('button', { name: 'Move Active up' }).click();
  await expect(page.getByTestId(/^taxonomy-row-/).first()).toHaveAttribute('data-testid', 'taxonomy-row-active');
  await page.getByRole('button', { name: 'Hide Engaged' }).click();
  await expect(page.getByRole('button', { name: 'Show Engaged' })).toBeVisible();
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'More actions for Pia Press' }).click();
  const items = page.getByRole('menuitemcheckbox');
  await expect(page.getByRole('menuitemcheckbox', { name: 'Engaged' })).toHaveCount(0);
  await expect(page.getByRole('menuitemcheckbox', { name: 'Active' })).toHaveCount(1);
  await page.keyboard.press('Escape');
  void items;

  // Kai holds a stage that is in nobody's list: it is shown (humanised), not blanked.
  await expect(row(page, 'Kai Friend').getByRole('button', { name: /CRM stage for Kai Friend/ })).toContainText('Legacy stage');
});

test('before the migration is applied: the editor opens, says why, and nothing can be changed', async ({ page }) => {
  const fake: Fake = { rows: [], patches: [], ready: false };
  await stubApis(page, fake);
  await openList(page);
  await customise(page);
  await expect(page.getByRole('status')).toContainText('212');
  await expect(page.getByRole('button', { name: 'Hide Prospect' })).toBeDisabled();
  await expect(page.getByLabel('New stage name')).toBeDisabled();
  await page.keyboard.press('Escape');
  // The built-in list still drives the row.
  await page.getByRole('button', { name: 'More actions for Pia Press' }).click();
  await expect(page.getByRole('menuitemcheckbox', { name: 'Customer' })).toBeVisible();
});

test('the editor fits a phone: no horizontal overflow, controls reachable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  const fake: Fake = { rows: [], patches: [], ready: true };
  await stubApis(page, fake);
  await openList(page);
  await customise(page);
  await expect(page.getByTestId('taxonomy-row-prospect')).toBeVisible();
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(over).toBeLessThanOrEqual(0);
  const box = await page.getByRole('dialog').boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390.5);
});

/** Review screenshots (RAM03_SHOTS=<dir>): the editor on both tabs and the list with the producer's own values. */
for (const w of [1440, 390]) {
  test.describe(`shots ${w}`, () => {
  test.use({ viewport: { width: w, height: w === 390 ? 844 : 900 }, deviceScaleFactor: 2 });
  test(`screenshots at ${w}`, async ({ page }) => {
    test.skip(!process.env.RAM03_SHOTS, 'screenshot run only');
    const out = `${process.env.RAM03_SHOTS}/${process.env.RAM03_PHASE ?? 'after'}`;
    const fake: Fake = {
      ready: true, patches: [],
      rows: [
        { kind: 'stage', key: 'hot-lead', label: 'Hot lead', color: 'orange', position: 5, hidden: false, role_group: null },
        { kind: 'stage', key: 'prospect', label: 'Cold lead', color: null, position: null, hidden: false, role_group: null },
        { kind: 'stage', key: 'archived', label: null, color: null, position: null, hidden: true, role_group: null },
        { kind: 'role', key: 'vocalist', label: 'Vocalist', color: null, position: null, hidden: false, role_group: 'other' },
      ],
    };
    const contacts = [
      { ...FIXTURE[0], crm_status: 'hot-lead', category: 'vocalist' },
      { ...FIXTURE[1], crm_status: 'legacy-stage' },
    ] as C[];
    await stubApis(page, fake, contacts);
    await openList(page);
    await page.screenshot({ path: `${out}/taxonomy-list-${w}.png`, fullPage: false });
    await customise(page);
    await expect(page.getByTestId('taxonomy-row-hot-lead')).toBeVisible();
    await page.screenshot({ path: `${out}/taxonomy-stages-${w}.png` });
    await page.getByRole('tab', { name: 'Roles' }).click();
    await expect(page.getByTestId('taxonomy-row-vocalist')).toBeVisible();
    await page.screenshot({ path: `${out}/taxonomy-roles-${w}.png` });
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'More actions for Pia Press' }).click();
    await expect(page.getByRole('menuitemcheckbox', { name: 'Hot lead' })).toBeVisible();
    await page.screenshot({ path: `${out}/taxonomy-row-menu-${w}.png` });
  });  });
}
