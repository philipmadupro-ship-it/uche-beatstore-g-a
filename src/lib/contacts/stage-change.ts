import type { CrmStage } from '@/lib/contracts';
import { humanizeKey } from '@/lib/crm/taxonomy';

/**
 * Human-readable description of a CRM pipeline transition.
 *
 * `contact_activity` supported `kind: 'stage_change'` from the day it was
 * created (mig 094) and the POST route's Zod enum accepted it — but nothing
 * ever wrote one. Only manual notes and the Stripe webhook touched the table,
 * so the timeline had a hole exactly where pipeline history belonged: you
 * could see that a contact was "negotiating" but never when they got there,
 * what they were before, or how long the move took.
 *
 * Pure so the phrasing is unit-tested rather than asserted inside a route —
 * the same reason filterAndSortTracks and scoreLead live in lib/.
 */

const STAGE_LABELS: Record<string, string> = {
  prospect: 'Prospect',
  active: 'Active',
  engaged: 'Engaged',
  customer: 'Customer',
  cold: 'Cold',
  archived: 'Archived',
};

/** Display label for a stage, or "Unset" for a null/cleared stage. */
export function stageLabel(
  stage: CrmStage | null | undefined,
  /** The owner's own labels (lib/crm/taxonomy); built-in wording when absent. */
  labels?: Readonly<Record<string, string>>,
): string {
  if (!stage) return 'Unset';
  return labels?.[stage] ?? (STAGE_LABELS as Record<string, string>)[stage] ?? humanizeKey(stage);
}

export interface StageChange {
  title: string;
  body: string | null;
}

/**
 * Describe a transition, or return null when nothing actually moved — callers
 * use the null to skip writing a no-op row (a PATCH that resends the current
 * stage, or a bulk edit that includes contacts already on the target stage).
 */
export function describeStageChange(
  from: CrmStage | null | undefined,
  to: CrmStage | null | undefined,
  labels?: Readonly<Record<string, string>>,
): StageChange | null {
  const before = from ?? null;
  const after = to ?? null;
  if (before === after) return null;

  if (after === null) return { title: `Stage cleared (was ${stageLabel(before, labels)})`, body: null };
  if (before === null) return { title: `Stage set to ${stageLabel(after, labels)}`, body: null };
  return { title: `Stage: ${stageLabel(before, labels)} → ${stageLabel(after, labels)}`, body: null };
}
