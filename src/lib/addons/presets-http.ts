import { NextResponse } from 'next/server';

/** 503 naming migration 209, for every preset write before it is applied. */
export const presetsNotReady = () =>
  NextResponse.json(
    { error: 'Saving presets to your account needs migration 209 applied on Supabase. They are kept in this browser until then.', migration: '209', schemaReady: false },
    { status: 503 },
  );

/**
 * 503 for a publish template before migration 211 widens `addon_presets.kind`
 * (209 alone refuses the kind with a CHECK violation). The hook keeps the
 * preset in this browser, exactly as it does before 209.
 */
export const publishPresetsNotReady = () =>
  NextResponse.json(
    { error: 'Saving publish templates to your account needs migration 211 applied on Supabase. They are kept in this browser until then.', migration: '211', schemaReady: false },
    { status: 503 },
  );

/** Postgres CHECK violation (23514), e.g. a kind the applied migrations do not know yet. */
export const isCheckViolation = (err: unknown): boolean =>
  !!err && typeof err === 'object' && (err as { code?: unknown }).code === '23514';
