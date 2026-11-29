/**
 * Request bodies of the publishing routes. Zod here, rules in ./metadata, so
 * the server re-checks what the form already checked.
 */
import { z } from 'zod';
import { PRIVACY_OPTIONS } from './platforms';
import { TAG_MAX } from './metadata';

export const PublishBodySchema = z.object({
  platform: z.literal('youtube').default('youtube'),
  visualizer_id: z.string().uuid(),
  title: z.string().max(400),
  description: z.string().max(20_000),
  tags: z.array(z.string().max(TAG_MAX * 2)).max(80).default([]),
  privacy: z.enum(PRIVACY_OPTIONS),
  publish_at: z.string().datetime({ offset: true }).nullable().optional(),
  made_for_kids: z.boolean().default(false),
}).strict();
export type PublishBody = z.infer<typeof PublishBodySchema>;

/** The `publish` preset: how the copy is written, and the usual privacy. */
export const PublishPresetSettingsSchema = z.object({
  titleTemplate: z.string().trim().min(1).max(300),
  // addon_presets.settings is capped at 4 KB (mig 209), so a template is shorter than a description.
  descriptionTemplate: z.string().max(3000),
  privacy: z.enum(PRIVACY_OPTIONS),
}).strict();
export type PublishPresetSettings = z.infer<typeof PublishPresetSettingsSchema>;
