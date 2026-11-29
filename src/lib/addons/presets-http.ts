import { NextResponse } from 'next/server';

/** 503 naming migration 209, for every preset write before it is applied. */
export const presetsNotReady = () =>
  NextResponse.json(
    { error: 'Saving presets to your account needs migration 209 applied on Supabase. They are kept in this browser until then.', migration: '209', schemaReady: false },
    { status: 503 },
  );
