import type { AdminClient } from '@/lib/auth/ownership';
import { RENDER_JOB_COLUMNS, type RenderJobRow } from './render-jobs';

/** The caller's own RUNNING job, or null. Every worker route starts here, so a token only ever reaches its owner's claimed jobs. */
export async function loadRunningJob(admin: AdminClient, jobId: string, userId: string): Promise<(RenderJobRow & { user_id: string }) | null> {
  const { data } = await admin
    .from('visualizer_render_jobs')
    .select(`${RENDER_JOB_COLUMNS}, user_id`)
    .eq('id', jobId)
    .eq('user_id', userId)
    .eq('status', 'running')
    .maybeSingle();
  return (data as unknown as (RenderJobRow & { user_id: string }) | null) ?? null;
}

export const NOT_RUNNING = { error: 'Job is no longer running', canceled: true } as const;
