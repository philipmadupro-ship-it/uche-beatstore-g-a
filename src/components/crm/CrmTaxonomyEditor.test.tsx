// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { CrmTaxonomyEditor } from './CrmTaxonomyEditor';
import { useCrmTaxonomyStore } from '@/hooks/useCrmTaxonomy';
import { buildTaxonomy } from '@/lib/crm/taxonomy';

vi.mock('@/hooks/useToast', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const calls: Array<{ method: string; url: string; body: unknown }> = [];

function fakeServer(reply: (c: { method: string; url: string; body: unknown }) => { status?: number; json: unknown }) {
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    const c = { method: init?.method ?? 'GET', url, body: init?.body ? JSON.parse(String(init.body)) : undefined };
    calls.push(c);
    const r = reply(c);
    return { ok: (r.status ?? 200) < 400, status: r.status ?? 200, json: async () => r.json } as Response;
  }));
}

beforeEach(() => {
  calls.length = 0;
  useCrmTaxonomyStore.setState({
    stages: buildTaxonomy('stage'), roles: buildTaxonomy('role'), schemaReady: true, loaded: true, loading: false,
  });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('CrmTaxonomyEditor', () => {
  it('lists the stages, every control named', () => {
    fakeServer(() => ({ json: {} }));
    render(<CrmTaxonomyEditor onClose={() => {}} />);
    expect(screen.getByTestId('taxonomy-row-prospect')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Hide Prospect' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Move Active up' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Blue for Prospect' }).getAttribute('aria-pressed')).toBe('true');
    // The first row cannot move up, the last cannot move down; built-ins cannot be deleted.
    expect((screen.getByRole('button', { name: 'Move Prospect up' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Move Archived down' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByRole('button', { name: 'Delete Prospect' })).toBeNull();
  });

  it('adds a stage: PUT with the label, and the server\'s list is shown', async () => {
    fakeServer((c) => {
      expect(c.method).toBe('PUT');
      const stages = buildTaxonomy('stage', [{ kind: 'stage', key: 'hot-lead', label: 'Hot lead', color: 'muted', position: null, hidden: false, role_group: null }]);
      return { status: 201, json: { key: 'hot-lead', stages, roles: buildTaxonomy('role') } };
    });
    render(<CrmTaxonomyEditor onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText('New stage name'), { target: { value: 'Hot lead' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add stage' }));
    await waitFor(() => expect(screen.getByTestId('taxonomy-row-hot-lead')).toBeTruthy());
    expect(calls[0].body).toMatchObject({ kind: 'stage', label: 'Hot lead' });
    expect(screen.getByRole('button', { name: 'Delete Hot lead' })).toBeTruthy();
  });

  it('reorders: PATCH with the swapped order', async () => {
    fakeServer(() => ({ json: { stages: buildTaxonomy('stage'), roles: buildTaxonomy('role') } }));
    render(<CrmTaxonomyEditor onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Move Active up' }));
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]).toMatchObject({ method: 'PATCH', body: { kind: 'stage', order: ['active', 'prospect', 'engaged', 'customer', 'cold', 'archived'] } });
  });

  it('hides a value and offers it back', async () => {
    fakeServer(() => ({
      json: { stages: buildTaxonomy('stage', [{ kind: 'stage', key: 'prospect', label: null, color: null, position: null, hidden: true, role_group: null }]), roles: buildTaxonomy('role') },
    }));
    render(<CrmTaxonomyEditor onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Hide Prospect' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Show Prospect' })).toBeTruthy());
    expect(calls[0].body).toMatchObject({ kind: 'stage', key: 'prospect', hidden: true });
  });

  it('shows the roles tab with a group per role and a role-sized add form', () => {
    fakeServer(() => ({ json: {} }));
    render(<CrmTaxonomyEditor onClose={() => {}} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Roles' }));
    expect(screen.getByLabelText('Tab for Rapper')).toBeTruthy();
    expect(screen.getByLabelText('New role name')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Blue for Rapper' })).toBeNull();
  });

  it('before mig 212 it says so and every control is disabled', () => {
    useCrmTaxonomyStore.setState({ schemaReady: false });
    fakeServer(() => ({ json: {} }));
    render(<CrmTaxonomyEditor onClose={() => {}} />);
    expect(screen.getByRole('status').textContent).toContain('212');
    expect((screen.getByRole('button', { name: 'Hide Prospect' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByLabelText('New stage name') as HTMLInputElement).disabled).toBe(true);
  });

  it('a refused change is reported and the list is unchanged', async () => {
    const { toast } = await import('@/hooks/useToast');
    fakeServer(() => ({ status: 409, json: { error: 'You already have "Active"' } }));
    render(<CrmTaxonomyEditor onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText('New stage name'), { target: { value: 'Active' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add stage' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(screen.getAllByTestId(/^taxonomy-row-/)).toHaveLength(6);
  });
});
