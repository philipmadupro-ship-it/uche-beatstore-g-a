/**
 * RAM-03 against a REAL database (scripts/local-db): the producer's own
 * stages and roles through the real /api/crm/taxonomy route and the real
 * crm_taxonomy table (mig 213). Acceptance: create or change a stage / role,
 * reload, and it persists, and a contact can be put on it.
 *
 * Skipped unless E2E_REAL_DB=1. Run: `npm run e2e:real-db`.
 */
import { test, expect, type APIRequestContext, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { SERVICE_KEY, PRODUCER_ID, sessionCookie } from '../scripts/local-db/jwt.mjs';

const REST = 'http://127.0.0.1:54321/rest/v1';
const run = randomUUID().slice(0, 6);
const contactId = randomUUID();
const contactName = `Tax ${run}`;

test.skip(process.env.E2E_REAL_DB !== '1', 'needs the local database stack (scripts/local-db)');
test.describe.configure({ mode: 'serial' });
test.setTimeout(90_000);

async function rest(request: APIRequestContext, method: string, table: string, body?: unknown, query = '') {
  const res = await request.fetch(`${REST}/${table}${query}`, {
    method,
    headers: { apikey: SERVICE_KEY, authorization: `Bearer ${SERVICE_KEY}`, 'content-type': 'application/json', prefer: 'return=representation' },
    data: body === undefined ? undefined : JSON.stringify(body),
  });
  expect(res.ok(), `${method} ${table}: ${await res.text()}`).toBeTruthy();
  return res.json();
}

async function asProducer(page: Page, baseURL: string) {
  const c = sessionCookie(PRODUCER_ID, 'producer@local.test');
  await page.context().addCookies([{ name: c.name, value: c.value, url: baseURL }]);
  await page.addInitScript(() => { try { localStorage.setItem('contacts.view', 'network'); } catch { /* */ } });
}

test.beforeAll(async ({ request }) => {
  await rest(request, 'DELETE', 'crm_taxonomy', undefined, `?user_id=eq.${PRODUCER_ID}`);
  await rest(request, 'POST', 'contacts', [
    { id: contactId, user_id: PRODUCER_ID, name: contactName, email: `tax-${run}@local.test`, category: 'friend', secondary_category: null, crm_status: 'prospect' },
  ]);
});
test.afterAll(async ({ request }) => {
  await rest(request, 'DELETE', 'contacts', undefined, `?id=eq.${contactId}`);
  await rest(request, 'DELETE', 'crm_taxonomy', undefined, `?user_id=eq.${PRODUCER_ID}`);
});

const stageButton = (page: Page) => page.getByTestId('contact-row').filter({ hasText: contactName }).getByRole('button', { name: new RegExp(`CRM stage for ${contactName}`) });

test('1 · create a stage and a role, reload: both persist in the table and in the editor', async ({ page, baseURL, request }) => {
  await asProducer(page, baseURL!);
  await page.goto('/contacts');
  await expect(page.getByTestId('contact-row').filter({ hasText: contactName })).toBeVisible();
  await page.getByRole('button', { name: 'Customise stages and roles' }).first().click();

  await page.getByLabel('New stage name').fill(`Hot lead ${run}`);
  await page.getByRole('button', { name: 'Add stage' }).click();
  await expect(page.getByTestId(`taxonomy-row-hot-lead-${run}`)).toBeVisible();

  await page.getByRole('tab', { name: 'Roles' }).click();
  await page.getByLabel('New role name').fill(`Vocalist ${run}`);
  await page.getByRole('button', { name: 'Add role' }).click();
  await expect(page.getByTestId(`taxonomy-row-vocalist-${run}`)).toBeVisible();

  const rows = await rest(request, 'GET', 'crm_taxonomy', undefined, `?user_id=eq.${PRODUCER_ID}&select=kind,key,label,role_group,color`);
  expect(rows).toEqual(expect.arrayContaining([
    expect.objectContaining({ kind: 'stage', key: `hot-lead-${run}`, label: `Hot lead ${run}` }),
    expect.objectContaining({ kind: 'role', key: `vocalist-${run}`, role_group: 'other' }),
  ]));

  await page.reload();
  await page.getByRole('button', { name: 'Customise stages and roles' }).first().click();
  await expect(page.getByTestId(`taxonomy-row-hot-lead-${run}`)).toBeVisible();
  await page.getByRole('tab', { name: 'Roles' }).click();
  await expect(page.getByTestId(`taxonomy-row-vocalist-${run}`)).toBeVisible();
});

test('2 · put a contact on the new stage and role, reload: the contact keeps them', async ({ page, baseURL, request }) => {
  await asProducer(page, baseURL!);
  await page.goto('/contacts');
  const menu = () => page.getByRole('button', { name: `More actions for ${contactName}` });
  await menu().click();
  await page.getByRole('menuitemcheckbox', { name: `Hot lead ${run}` }).click();
  await expect.poll(async () => (await rest(request, 'GET', 'contacts', undefined, `?id=eq.${contactId}&select=crm_status`))[0]?.crm_status).toBe(`hot-lead-${run}`);
  await menu().click();
  await page.getByRole('menuitemcheckbox', { name: `Vocalist ${run}` }).click();
  await expect.poll(async () => (await rest(request, 'GET', 'contacts', undefined, `?id=eq.${contactId}&select=category`))[0]?.category).toBe(`vocalist-${run}`);

  await page.reload();
  await expect(stageButton(page)).toContainText(`Hot lead ${run}`);
  await expect(page.getByTestId('contact-row').filter({ hasText: contactName })).toContainText(`Vocalist ${run}`);
});

test('3 · rename and hide built-ins, reorder: reload shows the producer\'s own list', async ({ page, baseURL, request }) => {
  await asProducer(page, baseURL!);
  await page.goto('/contacts');
  await page.getByRole('button', { name: 'Customise stages and roles' }).first().click();
  await page.getByRole('button', { name: 'Edit stage name for Cold' }).click();
  const input = page.getByRole('textbox', { name: /stage name for Cold/ });
  await input.fill('On ice');
  await input.press('Enter');
  await expect(page.getByTestId('taxonomy-row-cold')).toContainText('On ice');
  await page.getByRole('button', { name: 'Hide Archived' }).click();
  await expect(page.getByRole('button', { name: 'Show Archived' })).toBeVisible();
  await page.getByRole('button', { name: 'Move Active up' }).click();

  // The reorder is the last write; wait for it before reading the table.
  const stageRows = () => rest(request, 'GET', 'crm_taxonomy', undefined, `?user_id=eq.${PRODUCER_ID}&kind=eq.stage&select=key,label,hidden,position`);
  await expect.poll(async () => (await stageRows()).find((r: { key: string }) => r.key === 'active')?.position ?? null).not.toBeNull();
  const rows = await stageRows();
  expect(rows.find((r: { key: string }) => r.key === 'cold')).toMatchObject({ label: 'On ice' });
  expect(rows.find((r: { key: string }) => r.key === 'archived')).toMatchObject({ hidden: true });
  const pos = (k: string) => rows.find((r: { key: string }) => r.key === k).position;
  expect(pos('active')).toBeLessThan(pos('prospect'));

  await page.reload();
  await page.getByRole('button', { name: `More actions for ${contactName}` }).click();
  await expect(page.getByRole('menuitemcheckbox', { name: 'On ice' })).toBeVisible();
  await expect(page.getByRole('menuitemcheckbox', { name: 'Archived' })).toHaveCount(0);
  const labels = await page.getByRole('menuitemcheckbox').allTextContents();
  expect(labels.indexOf('Active')).toBeLessThan(labels.indexOf('Prospect'));
});

test('4 · the API refuses a stage that is not the caller\'s, and a custom value in use cannot be deleted', async ({ page, baseURL }) => {
  await asProducer(page, baseURL!);
  const bad = await page.request.patch(`${baseURL}/api/contacts/${contactId}`, { data: { crm_status: 'not-one-of-mine' } });
  expect(bad.status()).toBe(400);
  expect((await bad.json()).error).toContain('not one of your stages');
  const inUse = await page.request.delete(`${baseURL}/api/crm/taxonomy?kind=stage&key=hot-lead-${run}`);
  expect(inUse.status()).toBe(409);
  expect((await inUse.json()).used).toBe(1);
});
