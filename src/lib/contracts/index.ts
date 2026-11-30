/**
 * Shared client + server contracts.
 *
 * Until now every route declared its own `const Body = z.object(...)`
 * inline. Clients sent fetch bodies blindly — when a contract drifted
 * the failure was a 400 with a server-side reason the client couldn't
 * preview against.
 *
 * Hosting the schemas here lets:
 *   - Routes import them as the source of truth.
 *   - Clients import them to validate BEFORE sending, surface field-level
 *     errors in the UI, and stay type-safe end-to-end via z.infer.
 *
 * Convention: every export pair is `XSchema` (Zod) + `X` (the inferred TS
 * type). e.g. `RateBodySchema` and `RateBody = z.infer<typeof RateBodySchema>`.
 */
import { sanitizeStoreTheme } from '@/lib/store-editor/theme-schema';
import { z } from 'zod';
import { TOKEN_SCOPES } from '@/lib/auth/api-token';
import { isCurrency as isFinanceCurrency } from '@/lib/labelos/finance/currency';
import { STORE_EVENT_TYPES } from '@/lib/store/funnel';
import { DECISIONS } from '@/lib/contacts/decisions';
import { ORG_UPLOAD_RELATIONS } from '@/lib/labelos/org-upload';
import { ASSET_SENSITIVITIES, ORG_ASSET_KINDS } from '@/lib/labelos/org-assets';
import { parseIdentifier, type IdentifierKind } from '@/lib/labelos/identifiers';
import { RELEASE_MAX_ITEMS, RELEASE_TYPES } from '@/lib/labelos/releases';
import { CONTRACT_TYPE_IDS, type ContractTypeId } from '@/lib/labelos/contract-types';
import { PARTY_ROLES, TEMPLATE_TYPE_IDS, type PartyRole, type TemplateTypeId } from '@/lib/labelos/contracts/types';
import { STORE_PLAYBACKS } from '@/lib/labelos/store-listing';
import { CURSOR_RE } from '@/lib/labelos/activity-feed';
import { DECISIONS as APPROVAL_DECISIONS, ALL_GATES as APPROVAL_GATES, NOTE_MAX as APPROVAL_NOTE_MAX, SUBJECT_KINDS as APPROVAL_SUBJECT_KINDS } from '@/lib/labelos/approvals';
import { SONG_STAGES } from '@/lib/labelos/song-stage';
import { NOTE_MAX, REVIEW_VERDICTS } from '@/lib/labelos/song-review';
import { ASSET_KINDS as MARKETING_ASSET_KINDS, ASSET_STATUSES as MARKETING_ASSET_STATUSES, BUDGET_STATUSES as MARKETING_BUDGET_STATUSES, PLAN_LIMITS as MARKETING_LIMITS, PLAN_PHASES as MARKETING_PHASES, PLATFORMS as MARKETING_PLATFORMS, PLATFORM_STEPS as MARKETING_PLATFORM_STEPS } from '@/lib/labelos/marketing-plan';
import { parseDay } from '@/lib/labelos/release-calendar';
import { PRESS_LIMITS, cleanHttpsUrl } from '@/lib/labelos/press';
import { TASK_NOTES_MAX, TASK_OBJECT_KINDS, TASK_TITLE_MAX } from '@/lib/labelos/tasks';
import { SPLIT_KINDS, SPLIT_ROLES } from '@/lib/labelos/splits';
import { ACCOUNT_FACES } from '@/lib/labelos/account';
import { MODULES } from '@/lib/labelos/entitlements';
import {
  DIRECTION_KEYWORDS_MAX,
  DIRECTION_KEYWORD_MAX,
  DIRECTION_TEXT_MAX,
  REFERENCE_KINDS,
  REFERENCE_NOTE_MAX,
  REFERENCE_TITLE_MAX,
  REFERENCE_URL_MAX,
  REFERENCE_VISIBILITIES,
  safeReferenceUrl,
} from '@/lib/labelos/direction';
import {
  MAX_CUE_SHEET_BYTES,
  MAX_VISUALIZER_BYTES,
  MAX_VISUALIZER_SECONDS,
  VISUALIZER_ASPECTS,
  VISUALIZER_LOOKS,
  VISUALIZER_SOURCES,
  VISUALIZER_STAGES,
  jsonByteSize,
} from '@/lib/visualizers/rules';

// ── Tracks ──────────────────────────────────────────────────────────────

export const RateBodySchema = z.object({
  rating: z.number().int().min(0).max(5),
});
export type RateBody = z.infer<typeof RateBodySchema>;

export const LyricsSaveBodySchema = z.object({
  content: z.string(),
  snapshot: z.boolean().optional(),
});
export type LyricsSaveBody = z.infer<typeof LyricsSaveBodySchema>;

export const TagCreateBodySchema = z.object({
  tag: z.string().min(1).max(80),
  category: z.string().max(40).optional(),
});
export type TagCreateBody = z.infer<typeof TagCreateBodySchema>;

export const TagDeleteBodySchema = z.object({
  tag: z.string().min(1),
});
export type TagDeleteBody = z.infer<typeof TagDeleteBodySchema>;

// DELETE /api/upload/image — discard an uploaded cover nothing references.
export const UploadedImageDeleteBodySchema = z.object({
  url: z.string().min(1).max(2000),
}).strict();
export type UploadedImageDeleteBody = z.infer<typeof UploadedImageDeleteBodySchema>;

// PATCH /api/tracks/[id] — allow-list editable columns. Anything not
// in this schema is dropped by readBody, which prevents callers from
// writing to internal columns (user_id, id, analyze_status) or
// triggering DB-level "column does not exist" errors.
export const TrackPatchBodySchema = z.object({
  title: z.string().min(1).max(200).optional(),
  type: z.enum(['beat', 'instrumental', 'song', 'remix', 'loop', 'topline']).optional(),
  // Instrumental (no vocals) flag — distinct from `type` (migration 079).
  instrumental: z.boolean().optional(),
  status: z.enum(['finished', 'needs_work', 'archived', 'maq']).nullable().optional(),
  notes: z.string().max(10000).nullable().optional(),
  cover_url: z.string().nullable().optional(),
  peaks_url: z.string().nullable().optional(),
  bpm: z.number().nullable().optional(),
  key: z.string().nullable().optional(),
  scale: z.string().nullable().optional(),
  loudness: z.number().nullable().optional(),
  rating: z.number().int().min(0).max(5).nullable().optional(),
  duration_seconds: z.number().nullable().optional(),
  energy: z.number().nullable().optional(),
  danceability: z.number().nullable().optional(),
  valence: z.number().nullable().optional(),
  acousticness: z.number().nullable().optional(),
  // Per-track listing fields (migration 021). NULL on either price
  // inherits the producer's profile default.
  description: z.string().max(5000).nullable().optional(),
  lease_price_usd: z.number().nonnegative().nullable().optional(),
  exclusive_price_usd: z.number().nonnegative().nullable().optional(),
  store_listed: z.boolean().optional(),
  // Exclusive-sold lock (mig 075). Set true by the webhook on exclusive sale;
  // the producer can clear it here to re-list.
  exclusive_sold: z.boolean().optional(),
  // Producer-curated "Picks" badge on /store. Independent of store_listed
  // (must be listed to appear; not all listed tracks are picks). Migration 054.
  store_featured: z.boolean().optional(),
  free_download_enabled: z.boolean().optional(),
  // Overlay the producer's voice tag on this beat's store preview (mig 072).
  voice_tag_enabled: z.boolean().optional(),
  store_sort_order: z.number().int().nullable().optional(),
  // Scheduled publish (migration 056). When set on a draft, the cron
  // route /api/cron/publish-scheduled flips store_listed=true at that
  // timestamp and clears this field. Null clears any pending schedule.
  scheduled_publish_at: z.string().datetime().nullable().optional(),
  // A song's main beat (migration 124). Any beat the producer owns; the DB
  // refuses another owner's beat and the song itself.
  beat_track_id: z.string().uuid().nullable().optional(),
}).strict();
export type TrackPatchBody = z.infer<typeof TrackPatchBodySchema>;

// PATCH /api/tracks/[id]/stem-files — rename / recategorise one stem file.
//
// The categories mirror the route's own allow-list, `topline` included: a
// topline is a recorded idea rather than a deliverable stem, and the producer
// share filters on exactly that value.
export const STEM_FILE_CATEGORIES = [
  'vocals', 'drums', 'bass', 'melody', 'fx', 'other', 'topline',
] as const;

export const StemFilePatchBodySchema = z.object({
  file_id: z.string().min(1),
  label: z.string().min(1).max(120).optional(),
  category: z.enum(STEM_FILE_CATEGORIES).optional(),
}).strict().refine(
  (b) => b.label !== undefined || b.category !== undefined,
  { message: 'Nothing to update' },
);
export type StemFilePatchBody = z.infer<typeof StemFilePatchBodySchema>;

// ── Notifications ───────────────────────────────────────────────────────

/**
 * Mark specific notifications read.
 *
 * Opening the bell used to PATCH `action=read_all`, so glancing at the panel
 * cleared every notification whether or not the producer had looked at it —
 * open it to check one thing and the rest are gone. Reading is now something
 * you do to a notification, not something that happens because a panel
 * rendered, so the route needs to take ids.
 */
export const NotificationReadBodySchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(100),
}).strict();
export type NotificationReadBody = z.infer<typeof NotificationReadBodySchema>;

// ── Track collaborators (migration 115) ────────────────────────────────
//
// `role` mirrors `title-metadata.ts`'s `CollaboratorRole` — kept as a plain
// string union here rather than importing that module's type, so this
// contract has no dependency on the parser. The column itself is free text
// (see the migration), a producer typing a role that isn't one of these three
// still writes fine; the enum only bounds what THIS route's POST accepts.
export const COLLABORATOR_ROLES = ['producer', 'feature', 'collaborator'] as const;

export const CollaboratorCreateBodySchema = z.object({
  name: z.string().trim().min(1).max(120),
  role: z.enum(COLLABORATOR_ROLES),
}).strict();
export type CollaboratorCreateBody = z.infer<typeof CollaboratorCreateBodySchema>;

export const CollaboratorDeleteBodySchema = z.object({
  id: z.string().min(1),
}).strict();
export type CollaboratorDeleteBody = z.infer<typeof CollaboratorDeleteBodySchema>;

/** PATCH /api/tracks/[id]/collaborators — link a credit to a CRM contact (mig 124), or unlink with null. */
export const CollaboratorLinkBodySchema = z.object({
  id: z.string().min(1),
  contact_id: z.string().uuid().nullable(),
}).strict();
export type CollaboratorLinkBody = z.infer<typeof CollaboratorLinkBodySchema>;

// ── Projects ────────────────────────────────────────────────────────────

export const PROJECT_STATUSES = ['in_progress', 'final', 'archived'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const ProjectPatchBodySchema = z.object({
  name: z.string().min(1).max(200).optional(),
  cover_url: z.string().nullable().optional(),
  description: z.string().max(10000).nullable().optional(),
  status: z.enum(PROJECT_STATUSES).optional(),
  bpm_target: z.number().nullable().optional(),
  key_target: z.string().nullable().optional(),
  store_featured: z.boolean().optional(),
  store_order: z.number().nullable().optional(),
  price_usd: z.number().nonnegative().nullable().optional(),
  is_public: z.boolean().optional(),
  // Template slug + checklist (mig 084)
  template: z.string().max(40).nullable().optional(),
  checklist: z.array(z.object({
    id: z.string(),
    label: z.string().max(200),
    done: z.boolean(),
  })).max(50).nullable().optional(),
  // Pin/favorite (mig 085)
  pinned: z.boolean().optional(),
}).strict();

export type ProjectPatchBody = z.infer<typeof ProjectPatchBodySchema>;

// ── Project folders (multi-membership collections) ───────────────────────
export const FolderCreateBodySchema = z.object({
  name: z.string().min(1).max(120),
  color: z.string().max(20).nullable().optional(),
  cover_url: z.string().nullable().optional(),
}).strict();
export type FolderCreateBody = z.infer<typeof FolderCreateBodySchema>;

export const FolderPatchBodySchema = z.object({
  name: z.string().min(1).max(120).optional(),
  position: z.number().int().optional(),
  color: z.string().max(20).nullable().optional(),
  cover_url: z.string().nullable().optional(),
}).strict();
export type FolderPatchBody = z.infer<typeof FolderPatchBodySchema>;

// PUT /api/projects/[id]/folders — replace the project's folder membership set.
export const ProjectFoldersSetBodySchema = z.object({
  folder_ids: z.array(z.string().uuid()).max(200),
}).strict();
export type ProjectFoldersSetBody = z.infer<typeof ProjectFoldersSetBodySchema>;


export const ProjectCommentCreateBodySchema = z.object({
  body: z.string().min(1).max(5000),
  track_id: z.string().nullable().optional(),
  parent_id: z.string().nullable().optional(),
  author_name: z.string().max(120).optional(),
  // Region anchor — both-or-neither enforced server-side too.
  region_start: z.number().nonnegative().nullable().optional(),
  region_end: z.number().positive().nullable().optional(),
});
export type ProjectCommentCreateBody = z.infer<typeof ProjectCommentCreateBodySchema>;

export const ProjectTracksAddBodySchema = z.object({
  track_ids: z.array(z.string()).min(1),
});
export type ProjectTracksAddBody = z.infer<typeof ProjectTracksAddBodySchema>;

export const ProjectTracksDeleteBodySchema = z.object({
  track_id: z.string().min(1),
});
export type ProjectTracksDeleteBody = z.infer<typeof ProjectTracksDeleteBodySchema>;

// ── Project shares ──────────────────────────────────────────────────────

export const SHARE_ROLES = ['viewer', 'commenter', 'editor'] as const;
export type ShareRole = (typeof SHARE_ROLES)[number];

export const ProjectShareCreateBodySchema = z.object({
  role: z.enum(SHARE_ROLES).optional(),
  allow_downloads: z.boolean().optional(),
  expires_days: z.number().int().min(0).max(365).optional(),
  password: z.string().min(1).max(200).optional().nullable(),
  invited_email: z.string().email().optional().nullable(),
  /** SHARE-07: the producer's own contact this link is for. Checked against the owner; the identity of comments left through the link. */
  contact_id: z.string().uuid().optional().nullable(),
  label: z.string().max(200).optional().nullable(),
  recipient_kind: z.enum(['client', 'producer', 'rapper', 'friend']).optional(),
  // When true the share page renders Buy buttons on the license
  // card (Stripe Checkout). Off by default so a producer doesn't
  // accidentally turn a casual send into a storefront.
  sales_enabled: z.boolean().optional(),
  // Full track (default) or the 75 s preview only. Mig 121, lib/share/playback.
  full_playback: z.boolean().optional(),
});
export type ProjectShareCreateBody = z.infer<typeof ProjectShareCreateBodySchema>;

export const ProjectSharePatchBodySchema = z.object({
  allow_downloads: z.boolean().optional(),
  full_playback: z.boolean().optional(),
  role: z.enum(SHARE_ROLES).optional(),
  label: z.string().optional(),
  invited_email: z.string().optional(),
  revoke: z.boolean().optional(),
  /** Day count from now; 0 = never expires. */
  expires_days: z.number().int().min(0).max(365).optional(),
  /** A string sets a new password (bcrypt), null clears it. */
  password: z.string().min(1).max(200).nullable().optional(),
  recipient_kind: z.enum(['client', 'producer', 'rapper', 'friend']).optional(),
  sales_enabled: z.boolean().optional(),
});
export type ProjectSharePatchBody = z.infer<typeof ProjectSharePatchBodySchema>;

/** PATCH /api/share/[token] — a token share (`share_links`). */
export const ShareLinkPatchBodySchema = z.object({
  title: z.string().max(1000).optional(),
  allow_downloads: z.boolean().optional(),
  full_playback: z.boolean().optional(),
  expires_days: z.number().int().min(0).max(365).optional(),
  password: z.string().min(1).max(200).nullable().optional(),
  recipient_kind: z.enum(['client', 'producer', 'rapper', 'friend']).optional(),
  sales_enabled: z.boolean().optional(),
  /** The link's whole new track list, in order. Never empty. */
  track_ids: z.array(z.string().uuid()).min(1).max(500).optional(),
});
export type ShareLinkPatchBody = z.infer<typeof ShareLinkPatchBodySchema>;

// ── Playlists ───────────────────────────────────────────────────────────

export const PlaylistPatchBodySchema = z.object({
  name: z.string().min(1).max(200).optional(),
  // Migration 061 — curator's note shown on /store/playlists/[id]
  description: z.string().max(2000).nullable().optional(),
  cover_url: z.string().nullable().optional(),
  store_featured: z.boolean().optional(),
  store_order: z.number().int().nullable().optional(),
  pinned: z.boolean().optional(),
}).strict();
export type PlaylistPatchBody = z.infer<typeof PlaylistPatchBodySchema>;

// ── Playlist folders (mig 087-088) ───────────────────────────────────────
export const PlaylistFolderCreateBodySchema = z.object({
  name: z.string().min(1).max(120),
  color: z.string().max(20).nullable().optional(),
}).strict();
export type PlaylistFolderCreateBody = z.infer<typeof PlaylistFolderCreateBodySchema>;

export const PlaylistFolderPatchBodySchema = z.object({
  name: z.string().min(1).max(120).optional(),
  position: z.number().int().optional(),
  color: z.string().max(20).nullable().optional(),
}).strict();
export type PlaylistFolderPatchBody = z.infer<typeof PlaylistFolderPatchBodySchema>;

export const PlaylistFoldersSetBodySchema = z.object({
  folder_ids: z.array(z.string().uuid()).max(200),
}).strict();
export type PlaylistFoldersSetBody = z.infer<typeof PlaylistFoldersSetBodySchema>;

export const PlaylistTracksAddBodySchema = z.object({
  track_ids: z.array(z.string()).min(1),
});
export type PlaylistTracksAddBody = z.infer<typeof PlaylistTracksAddBodySchema>;

export const PlaylistTracksDeleteBodySchema = z.object({
  track_id: z.string().min(1),
});
export type PlaylistTracksDeleteBody = z.infer<typeof PlaylistTracksDeleteBodySchema>;

export const PlaylistTracksReorderBodySchema = z.object({
  track_ids: z.array(z.string()),
});
export type PlaylistTracksReorderBody = z.infer<typeof PlaylistTracksReorderBodySchema>;

// ── Campaigns ───────────────────────────────────────────────────────────

export const CampaignPatchBodySchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(5000).nullable().optional(),
  nudge_after_days: z.number().int().min(1).max(60).nullable().optional(),
}).strict();
export type CampaignPatchBody = z.infer<typeof CampaignPatchBodySchema>;

export const CampaignTargetsAddBodySchema = z.object({
  contact_ids: z.array(z.string().uuid()).min(1).max(200),
});
export type CampaignTargetsAddBody = z.infer<typeof CampaignTargetsAddBodySchema>;

export const CampaignTargetsDeleteBodySchema = z.object({
  contact_id: z.string().uuid(),
});
export type CampaignTargetsDeleteBody = z.infer<typeof CampaignTargetsDeleteBodySchema>;

// ── Duplicate-send check (SHARE-08) ─────────────────────────────────────
// One entry per recipient: a saved contact (`contact_id`) or a typed address
// (`email`, matched to a contact by normalised email). `track_ids` and
// `project_id` describe what is about to be sent; a project counts as its
// current tracks.
export const BeatSendsDuplicatesBodySchema = z
  .object({
    recipients: z
      .array(
        z
          .object({
            contact_id: z.string().uuid().optional(),
            email: z.string().trim().min(3).max(320).optional(),
          })
          .refine((r) => !!r.contact_id || !!r.email, { message: 'contact_id or email required' }),
      )
      .min(1)
      .max(200),
    track_ids: z.array(z.string().uuid()).max(500).optional(),
    project_id: z.string().uuid().optional(),
  })
  .refine((b) => (b.track_ids?.length ?? 0) > 0 || !!b.project_id, { message: 'track_ids or project_id required' });
export type BeatSendsDuplicatesBody = z.infer<typeof BeatSendsDuplicatesBodySchema>;

// ── Project share invites ───────────────────────────────────────────────

/**
 * POST /api/projects/[id]/shares/[shareId]/invite.
 *
 * `contact_id` asks the route to record the send in `beat_sends`. Send it only
 * when the invite is NOT part of a campaign: a campaign send is recorded by
 * `/api/campaigns/[id]/targets` instead, and sending both writes two rows.
 */
export const ProjectShareInviteBodySchema = z.object({
  email: z.string().trim().max(320).nullable().optional(),
  message: z.string().max(5000).optional().default(''),
  contact_id: z.string().uuid().nullable().optional(),
});
export type ProjectShareInviteBody = z.infer<typeof ProjectShareInviteBodySchema>;

// ── Beat sends ──────────────────────────────────────────────────────────

export const BEAT_SEND_STATUSES = [
  'sent', 'opened', 'interested', 'negotiating', 'placed', 'pass',
] as const;
export type BeatSendStatus = (typeof BEAT_SEND_STATUSES)[number];

export const BeatSendPatchBodySchema = z.object({
  status: z.enum(BEAT_SEND_STATUSES).optional(),
  message: z.string().max(5000).optional(),
});
export type BeatSendPatchBody = z.infer<typeof BeatSendPatchBodySchema>;

// ── Contact segments (mig 090) — saved CRM filter combos ──────────────────
export const ContactSegmentFiltersSchema = z.object({
  search: z.string().max(200).optional(),
  category: z.string().max(40).optional(),
  status: z.enum(['all', 'active', 'engaged', 'cold']).optional(),
  sort: z.enum(['recent', 'name', 'category']).optional(),
}).strict();
export type ContactSegmentFilters = z.infer<typeof ContactSegmentFiltersSchema>;

export const ContactSegmentCreateBodySchema = z.object({
  name: z.string().min(1).max(60),
  filters: ContactSegmentFiltersSchema,
}).strict();
export type ContactSegmentCreateBody = z.infer<typeof ContactSegmentCreateBodySchema>;

// Rename a saved segment, retarget its filters, or reorder it. Every field is
// optional so a rename doesn't have to resend the filter payload; the route
// rejects a body that would change nothing.
export const ContactSegmentUpdateBodySchema = z.object({
  name: z.string().min(1).max(60).optional(),
  filters: ContactSegmentFiltersSchema.optional(),
  position: z.number().int().min(0).max(1000).optional(),
}).strict();
export type ContactSegmentUpdateBody = z.infer<typeof ContactSegmentUpdateBodySchema>;

// ── Find-or-create a contact by email (ad-hoc send) ───────────────────────
export const ContactResolveBodySchema = z.object({
  email: z.string().email().max(200),
  name: z.string().max(120).optional(),
}).strict();
export type ContactResolveBody = z.infer<typeof ContactResolveBodySchema>;

// ── CRM lifecycle stage (mig 092) ─────────────────────────────────────────
// Editable, stored. Distinct from the auto-computed activity tone.
//
// Ordered as the pipeline reads, because this array drives the dropdown.
// `customer` is terminal-positive and set automatically by the Stripe webhook
// on any completed purchase — before it existed the stage the producer
// actually manages never moved on a sale (only the parallel
// `buyer_pipeline_status` column did, which the stage cell doesn't read).
// Mig 092 enforces the allowed values in Zod rather than a CHECK constraint,
// so adding a stage needs no schema change.
export const CRM_STAGES = ['prospect', 'active', 'engaged', 'customer', 'cold', 'archived'] as const;
export type BuiltinCrmStage = (typeof CRM_STAGES)[number];
/**
 * A stage KEY. The built-ins above plus any custom key the producer made
 * (mig 213, lib/crm/taxonomy); the route checks a written key against the
 * caller's own list, so the schema only checks its shape.
 */
export type CrmStage = BuiltinCrmStage | (string & {});
/** Shape of a stage key on the wire. Not membership: that is `keyAccepted`, per owner. */
export const CrmStageKeySchema = z.string().trim().min(1).max(40);

// ── Contact create / edit ─────────────────────────────────────────────────
// One field list shared by POST /api/contacts and PATCH /api/contacts/[id],
// so the two can't drift. They did: the create route hand-destructured seven
// keys and silently dropped everything else, including `phone` and `category`
// — both of which AddContactModal has always collected, and `category` drives
// the CRM filters. A hand-added contact lost them on every save.
const ContactWritableFields = {
  email: z.string().email().max(200).nullable().optional(),
  phone: z.string().max(60).nullable().optional(),
  role: z.string().max(120).nullable().optional(),
  label: z.string().max(120).nullable().optional(),
  category: z.string().max(60).nullable().optional(),
  /** The one extra role beside `category` (mig 134, lib/contacts/roles). */
  secondary_category: z.string().max(60).nullable().optional(),
  genre: z.string().max(120).nullable().optional(),
  country: z.string().max(120).nullable().optional(),
  city: z.string().max(120).nullable().optional(),
  instagram: z.string().max(120).nullable().optional(),
  twitter: z.string().max(120).nullable().optional(),
  website: z.string().max(300).nullable().optional(),
  notes: z.string().max(10000).nullable().optional(),
  crm_status: CrmStageKeySchema.nullable().optional(),
  /** Mig 124. A URL /api/upload/image returned: public http(s) or an app path, never a private reference. */
  avatar_url: z.string().max(500)
    .refine((v) => /^https?:\/\//.test(v) || (v.startsWith('/') && !v.startsWith('//')), { message: 'Avatar must be an uploaded image URL' })
    .nullable().optional(),
} as const;

export const ContactCreateBodySchema = z.object({
  name: z.string().min(1).max(200),
  ...ContactWritableFields,
}).strict();
export type ContactCreateBody = z.infer<typeof ContactCreateBodySchema>;

export const ContactPatchBodySchema = z.object({
  name: z.string().min(1).max(200).optional(),
  ...ContactWritableFields,
}).strict();
export type ContactPatchBody = z.infer<typeof ContactPatchBodySchema>;

// Batch edit a set of contacts (stage and/or category).
export const ContactsBatchPatchBodySchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(1000),
  patch: z.object({
    crm_status: CrmStageKeySchema.nullable().optional(),
    category: z.string().max(40).nullable().optional(),
  }).strict(),
}).strict();
export type ContactsBatchPatchBody = z.infer<typeof ContactsBatchPatchBodySchema>;

// Bulk add/remove tags across many contacts in one request.
export const ContactsBulkTagsBodySchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(1000),
  add: z.array(z.string().min(1).max(40)).max(50).optional(),
  remove: z.array(z.string().min(1).max(40)).max(50).optional(),
}).strict();
export type ContactsBulkTagsBody = z.infer<typeof ContactsBulkTagsBodySchema>;

// ── License purchases ──────────────────────────────────────────────────
// license_purchases.line_items is a JSON column the Stripe webhook writes
// from cart_items metadata. Stripe metadata caps each value at 500 chars
// so cart_items is also size-capped at insert. These schemas let
// consumers (/api/sales, /api/analytics, future delivery checks) validate
// rows on read instead of trusting whatever the webhook last wrote.

// POST /api/licenses/[id]/contract-draft — wording to draft with when it is not saved yet.
export const LicenseContractDraftBodySchema = z.object({
  template: z.string().max(50000).nullish(),
}).strict();
export type LicenseContractDraftBody = z.infer<typeof LicenseContractDraftBodySchema>;

export const PurchaseLineItemSchema = z.object({
  track_id: z.string().min(1),
  license_id: z.string().min(1),
  license_type: z.enum(['lease', 'exclusive']),
});
export type PurchaseLineItem = z.infer<typeof PurchaseLineItemSchema>;

export const PurchaseLineItemsSchema = z.array(PurchaseLineItemSchema);

/**
 * Safe parser for the `line_items` JSON column. Returns an empty array
 * for any malformed row so callers don't have to wrap their reads in
 * try/catch. Logs unknown shapes once via the caller's logger.
 */
export function parsePurchaseLineItems(raw: unknown): PurchaseLineItem[] {
  const parsed = PurchaseLineItemsSchema.safeParse(raw);
  if (parsed.success) return parsed.data;
  // Older rows can be `null` or use a different shape; treat as empty.
  return [];
}

// ── Stems ────────────────────────────────────────────────────────────────
// POST /api/stems — kick off a Demucs/Moises split. Gated on track
// ownership; validated so a bad body 400s instead of throwing on a
// missing field deep in the dispatcher.
// The audio always comes from the owned track row, and the model is the
// backend default: no UI chooses either, so neither is a field (zod drops
// unknown keys, so an older client still sending them validates).
export const StemStartBodySchema = z.object({
  trackId: z.string().min(1),
});
export type StemStartBody = z.infer<typeof StemStartBodySchema>;

// ── Share links ──────────────────────────────────────────────────────────
// POST /api/share — legacy track/project share-link creation.
export const ShareCreateBodySchema = z.object({
  track_ids: z.array(z.string().min(1)).min(1),
  title: z.string().max(200).nullish(),
  cover_url: z.string().max(2000).nullish(),
  project_id: z.string().nullish(),
  kind: z.enum(['track', 'project']).optional(),
  allow_downloads: z.boolean().optional(),
  expires_days: z.number().int().min(0).max(3650).optional(),
  password: z.string().min(1).max(200).nullish(),
  recipient_kind: z.enum(['client', 'producer', 'rapper', 'friend']).optional(),
  full_playback: z.boolean().optional(),
});
export type ShareCreateBody = z.infer<typeof ShareCreateBodySchema>;

// ── Creator profile ────────────────────────────────────────────────────────
// POST/PATCH /api/profile. The form historically sent price + numeric fields
// as strings (the route parseFloat/Number-coerces), so those accept string OR
// number here. All fields optional; unknown keys are dropped (not .strict) so
// the route's existing whitelist-by-destructure stays the source of truth.
const numericLike = z.union([z.number(), z.string()]).nullish();
/**
 * A storefront layout, bounded rather than exhaustively typed.
 *
 * `passthrough` on the section object is deliberate: section settings grow, and
 * a producer's saved storefront must keep round-tripping when they do. The
 * caps are the actual protection — an unbounded sections array or an
 * unbounded string is what would let a hand-rolled request bloat a row that is
 * read on every storefront render. The DB carries a hard 256KB check too.
 */
const StoreLayoutSchema = z.object({
  version: z.number().int().min(1).max(1000),
  sections: z
    .array(
      z
        .object({
          id: z.string().min(1).max(120),
          kind: z.string().min(1).max(60),
          name: z.string().max(200).optional(),
          locked: z.boolean().optional(),
          base: z.record(z.string(), z.unknown()),
          overrides: z.record(z.string(), z.unknown()).optional(),
          content: z.record(z.string(), z.unknown()).optional(),
        })
        .passthrough(),
    )
    .max(60),
  // Lenient (PROFILE-04): an object is required, but every theme value is
  // coerced to its stock value when invalid — never a 400 — and unknown keys
  // are kept. See lib/store-editor/theme-schema.ts.
  theme: z.record(z.string(), z.unknown()).transform(sanitizeStoreTheme),
  updatedAt: z.string().max(40).optional(),
});

export const CreatorProfilePatchSchema = z.object({
  display_name: z.string().max(200).nullish(),
  bio: z.string().max(10000).nullish(),
  hero_image_url: z.string().max(2000).nullish(),
  default_artwork_url: z.string().max(2000).nullish(),
  logo_url: z.string().max(2000).nullish(),
  default_artwork_project_url: z.string().max(2000).nullish(),
  default_artwork_playlist_url: z.string().max(2000).nullish(),
  // Array of {hex,weight} from the client-side extractor. Validated again on
  // read via normalisePalette — this only bounds the size so a hand-rolled
  // request can't push an unbounded blob into the row.
  default_artwork_palette: z
    .array(z.object({ hex: z.string().max(9), weight: z.number().optional() }))
    .max(12)
    .nullish(),
  default_artwork_project_palette: z
    .array(z.object({ hex: z.string().max(9), weight: z.number().optional() }))
    .max(12)
    .nullish(),
  default_artwork_playlist_palette: z
    .array(z.object({ hex: z.string().max(9), weight: z.number().optional() }))
    .max(12)
    .nullish(),
  credits: z.string().max(10000).nullish(),
  license_lease_price_usd: numericLike,
  license_exclusive_price_usd: numericLike,
  license_notes: z.string().max(10000).nullish(),
  license_agreement: z.string().max(50000).nullish(),
  default_discount_percent: numericLike,
  instagram_handle: z.string().max(200).nullish(),
  twitter_handle: z.string().max(200).nullish(),
  spotify_url: z.string().max(2000).nullish(),
  soundcloud_url: z.string().max(2000).nullish(),
  website_url: z.string().max(2000).nullish(),
  contact_email: z.string().max(200).nullish(),
  accent_color: z.string().max(40).nullish(),
  font_style: z.string().max(40).nullish(),
  // Without this key the object schema strips it, and the Store Editor's text
  // colour was dropped from every save (STORE-06).
  text_color_primary: z.string().max(40).nullish(),
  seo_title: z.string().max(200).nullish(),
  seo_description: z.string().max(500).nullish(),
  og_image_url: z.string().max(2000).nullish(),
  license_template_md: z.string().max(50000).nullish(),
  share_card_style: z.string().max(40).nullish(),
  share_video_style: z.string().max(40).nullish(),
  lossless_exports: z.boolean().optional(),
  auto_tagging: z.boolean().optional(),
  voice_tag_url: z.string().max(2000).nullish(),
  voice_tag_interval_seconds: numericLike,
  bundle_discount_threshold: numericLike,
  bundle_discount_percent: numericLike,
  /**
   * Storefront section layout + theme.
   *
   * Structure is checked here only far enough to reject something that is not
   * a layout at all and to bound the size — the same posture as
   * `default_artwork_palette`. The real coercion happens on READ, in
   * `normalizeLayout`, which drops unknown section kinds and fills in theme
   * keys added since the document was saved. Validating exhaustively here
   * instead would mean a layout saved today stops being accepted the moment a
   * new section kind ships, which is the wrong failure for a producer's
   * existing storefront.
   */
  store_layout: StoreLayoutSchema.nullish(),
});
export type CreatorProfilePatch = z.infer<typeof CreatorProfilePatchSchema>;

// ── Contact import (JSON branch) ──────────────────────────────────────────
// POST /api/contacts/import with { contacts: [...] }. The multipart branch
// re-parses a file server-side and is validated there; this schema guards
// the pre-parsed JSON list. Only `name` is required (mirrors ParsedContact).
export const ContactImportItemSchema = z.object({
  name: z.string().min(1).max(200),
  email: z.string().max(200).optional(),
  phone: z.string().max(60).optional(),
  role: z.string().max(80).optional(),
  label: z.string().max(80).optional(),
  category: z.string().max(80).optional(),
  genre: z.string().max(80).optional(),
  country: z.string().max(80).optional(),
  city: z.string().max(80).optional(),
  instagram: z.string().max(200).optional(),
  twitter: z.string().max(200).optional(),
  website: z.string().max(2000).optional(),
  notes: z.string().max(10000).optional(),
}).passthrough();
export type ContactImportItem = z.infer<typeof ContactImportItemSchema>;

export const ContactImportBodySchema = z.object({
  contacts: z.array(ContactImportItemSchema).min(1).max(5000),
});
export type ContactImportBody = z.infer<typeof ContactImportBodySchema>;

// ── Buyer data erasure (GDPR) ───────────────────────────────────────────────
// POST /api/privacy/erase — producer-initiated anonymisation of a buyer's PII
// across their purchase records. Email is the only buyer identifier we hold.
export const ErasureRequestSchema = z.object({
  email: z.string().email().max(200),
}).strict();
export type ErasureRequest = z.infer<typeof ErasureRequestSchema>;

// ── Storefront funnel events ───────────────────────────────────────────────
// POST /api/store/event — public, fire-and-forget telemetry. event_type is
// constrained to the known funnel vocabulary; metadata is a bounded free-form
// payload (cart contents, amount, source surface). Everything else optional so
// a lost field never drops a whole event.
export const StoreEventBodySchema = z.object({
  event_type: z.enum(STORE_EVENT_TYPES),
  session_id: z.string().min(1).max(100),
  track_id: z.string().max(100).optional(),
  license_id: z.string().max(100).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});
export type StoreEventBody = z.infer<typeof StoreEventBodySchema>;

// ── Artist workspace (migrations 122–126) ───────────────────────────────

export const PROJECT_CONTACT_ROLES = ['artist', 'featured', 'manager', 'engineer', 'collaborator'] as const;

/** POST /api/projects/[id]/contacts — link a contact to a project. */
export const ProjectContactLinkBodySchema = z.object({
  contact_id: z.string().uuid(),
  role: z.enum(PROJECT_CONTACT_ROLES).optional().default('artist'),
  in_portal: z.boolean().optional().default(false),
  allow_downloads: z.boolean().optional().default(false),
}).strict();
export type ProjectContactLinkBody = z.infer<typeof ProjectContactLinkBodySchema>;

/** PATCH /api/projects/[id]/contacts/[contactId] — portal permissions and role. */
export const ProjectContactPatchBodySchema = z.object({
  role: z.enum(PROJECT_CONTACT_ROLES).optional(),
  in_portal: z.boolean().optional(),
  allow_downloads: z.boolean().optional(),
  can_comment: z.boolean().optional(),
  /** Mig 191: the contact may upload their own files into this project from their portal. */
  can_upload: z.boolean().optional(),
  /** Mig 135: the pitch a label sees on this project in their portal. Empty clears it. */
  pitch_note: z.string().max(2000).nullable().optional(),
}).strict().refine((b) => Object.keys(b).length > 0, { message: 'Nothing to update' });
export type ProjectContactPatchBody = z.infer<typeof ProjectContactPatchBodySchema>;

/** PUT /api/contacts/[id]/decisions — the producer sets decisions on one or more beats. */
export const ContactDecisionBodySchema = z.object({
  track_ids: z.array(z.string().uuid()).min(1).max(200),
  decision: z.enum(DECISIONS).nullable(),
  project_id: z.string().uuid().nullable().optional(),
}).strict();
export type ContactDecisionBody = z.infer<typeof ContactDecisionBodySchema>;

/** POST /api/contacts/[id]/portal — create, revoke or reissue the artist's portal. */
export const ArtistPortalActionBodySchema = z.object({
  action: z.enum(['create', 'revoke', 'reissue', 'settings']),
  password: z.string().min(4).max(200).nullable().optional(),
  /** settings: hand Notify to the daily digest cron (mig 129). */
  auto_digest: z.boolean().optional(),
  /** settings: the artist must confirm their email before the portal opens (mig 131). */
  require_sign_in: z.boolean().optional(),
}).strict().refine((b) => b.action !== 'settings' || b.auto_digest !== undefined || b.require_sign_in !== undefined || b.password !== undefined, { message: 'Nothing to update' });
export type ArtistPortalActionBody = z.infer<typeof ArtistPortalActionBodySchema>;

/** POST /api/contacts/[id]/notify — one digest email of what is new in the portal. */
export const ArtistNotifyBodySchema = z.object({
  message: z.string().max(2000).optional().default(''),
}).strict();
export type ArtistNotifyBody = z.infer<typeof ArtistNotifyBodySchema>;

/** POST /api/portal/[token]/reaction — the artist's Interested / Pass (null takes it back). */
export const PortalReactionBodySchema = z.object({
  track_id: z.string().uuid(),
  decision: z.enum(['interested', 'passed']).nullable(),
}).strict();
export type PortalReactionBody = z.infer<typeof PortalReactionBodySchema>;

/** POST /api/portal/[token]/play — one play, logged once per track per visit window. */
export const PortalPlayBodySchema = z.object({
  track_id: z.string().uuid(),
}).strict();
export type PortalPlayBody = z.infer<typeof PortalPlayBodySchema>;

// ── Artist workspace, phase 2 (migrations 127–129) ───────────────────────

const ASSET_KINDS = ['reference', 'artwork', 'lyrics', 'document', 'audio', 'other'] as const;

/** POST /api/projects/[id]/assets/presign — a presigned PUT for a large project file. */
export const ProjectAssetPresignBodySchema = z.object({
  file_name: z.string().min(1).max(300),
  size_bytes: z.number().int().positive(),
}).strict();
export type ProjectAssetPresignBody = z.infer<typeof ProjectAssetPresignBodySchema>;

/** POST /api/projects/[id]/assets (JSON) — register a file uploaded with a presigned PUT. */
export const ProjectAssetRegisterBodySchema = z.object({
  url: z.string().min(1).max(500),
  file_name: z.string().min(1).max(300),
  kind: z.enum(ASSET_KINDS).optional(),
  label: z.string().max(200).optional(),
  in_portal: z.boolean().optional().default(false),
}).strict();
export type ProjectAssetRegisterBody = z.infer<typeof ProjectAssetRegisterBodySchema>;

/** Fields of a multipart POST /api/projects/[id]/assets besides the file. */
export const ProjectAssetFormFieldsSchema = z.object({
  kind: z.enum(ASSET_KINDS).optional(),
  label: z.string().max(200).optional(),
  in_portal: z.enum(['true', 'false']).optional().transform((v) => v === 'true'),
});

/** PATCH /api/projects/[id]/assets/[assetId] */
export const ProjectAssetPatchBodySchema = z.object({
  label: z.string().trim().min(1).max(200).optional(),
  kind: z.enum(ASSET_KINDS).optional(),
  in_portal: z.boolean().optional(),
  position: z.number().int().min(0).max(100000).optional(),
}).strict().refine((b) => Object.keys(b).length > 0, { message: 'Nothing to update' });
export type ProjectAssetPatchBody = z.infer<typeof ProjectAssetPatchBodySchema>;

// ── Contact uploads through the portal (PORTAL-UP, mig 191) ──────────────
// The kind is guessed from the name and the file always lands in the portal
// (the artist sees what they sent); the producer recategorises it later.

/** POST /api/portal/[token]/files/presign */
export const PortalUploadPresignBodySchema = z.object({
  project_id: z.string().uuid(),
  file_name: z.string().min(1).max(300),
  size_bytes: z.number().int().positive(),
}).strict();
export type PortalUploadPresignBody = z.infer<typeof PortalUploadPresignBodySchema>;

/**
 * POST /api/portal/[token]/files (JSON) — register a file uploaded with a
 * presigned PUT. `upload_id` is the opaque `<id>.<ext>` the presign returned:
 * a public visitor never sees or sends a storage reference.
 */
export const PortalUploadRegisterBodySchema = z.object({
  project_id: z.string().uuid(),
  upload_id: z.string().regex(/^[A-Za-z0-9_-]{6,64}\.[a-z0-9]{1,8}$/, 'Invalid upload id'),
  file_name: z.string().min(1).max(300),
  label: z.string().max(200).optional(),
}).strict();
export type PortalUploadRegisterBody = z.infer<typeof PortalUploadRegisterBodySchema>;

/** Fields of a multipart POST /api/portal/[token]/files besides the file. */
export const PortalUploadFormFieldsSchema = z.object({
  project_id: z.string().uuid(),
  label: z.string().max(200).optional(),
});

const commentRegion = <T extends { region_start?: number | null; region_end?: number | null }>(b: T) =>
  (b.region_start == null) === (b.region_end == null)
  && (b.region_start == null || (b.region_end as number) > (b.region_start as number));

/** POST /api/portal/[token]/comments — the artist comments on a portal project or beat. */
export const PortalCommentBodySchema = z.object({
  project_id: z.string().uuid(),
  track_id: z.string().uuid().nullable().optional(),
  parent_id: z.string().uuid().nullable().optional(),
  body: z.string().trim().min(1, 'Comment cannot be empty').max(5000, 'Comment too long'),
  region_start: z.number().min(0).max(86400).nullable().optional(),
  region_end: z.number().min(0).max(86400).nullable().optional(),
}).strict().refine(commentRegion, { message: 'A time range needs a start before its end' });
export type PortalCommentBody = z.infer<typeof PortalCommentBodySchema>;

/** POST /api/contacts/[id]/comments — the producer writes in an artist's portal thread. */
export const ArtistCommentBodySchema = z.object({
  project_id: z.string().uuid(),
  track_id: z.string().uuid().nullable().optional(),
  parent_id: z.string().uuid().nullable().optional(),
  body: z.string().trim().min(1, 'Comment cannot be empty').max(5000, 'Comment too long'),
}).strict();
export type ArtistCommentBody = z.infer<typeof ArtistCommentBodySchema>;

// ── Artist messages + requests (mig 130) ─────────────────────────────────

const messageBody = z.string().trim().min(1, 'Message cannot be empty').max(4000, 'Message too long');

/** POST /api/portal/[token]/messages — the artist writes, or asks for something. */
export const PortalMessageBodySchema = z.object({
  body: messageBody,
  kind: z.enum(['message', 'request']).optional().default('message'),
  project_id: z.string().uuid().nullable().optional(),
}).strict();
export type PortalMessageBody = z.infer<typeof PortalMessageBodySchema>;

/** POST /api/contacts/[id]/messages — the producer writes to the artist. */
export const ArtistMessageBodySchema = z.object({
  body: messageBody,
  /** false keeps the message in the portal only (no email fallback). */
  email: z.boolean().optional().default(true),
}).strict();
export type ArtistMessageBody = z.infer<typeof ArtistMessageBodySchema>;

/** PATCH /api/contacts/[id]/messages/[messageId] — the producer moves a request. */
export const ArtistRequestPatchBodySchema = z.object({
  request_status: z.enum(['open', 'done', 'declined']),
}).strict();
export type ArtistRequestPatchBody = z.infer<typeof ArtistRequestPatchBodySchema>;

/** POST /api/portal/[token]/sign-in — ask for a link (no code) or redeem one. */
export const PortalSignInBodySchema = z.object({
  code: z.string().min(10).max(600).optional(),
}).strict();
export type PortalSignInBody = z.infer<typeof PortalSignInBodySchema>;

/** PUT /api/tracks/[id]/beats — the beats a song is built on, main beat first (mig 132). */
export const SongBeatsBodySchema = z.object({
  beat_ids: z.array(z.string().uuid()).max(12, 'A song can be built on at most 12 beats'),
}).strict().refine((b) => new Set(b.beat_ids).size === b.beat_ids.length, { message: 'A beat is listed twice' });
export type SongBeatsBody = z.infer<typeof SongBeatsBodySchema>;

// ── Linked material (migs 132 + 133) ─────────────────────────────────────

/**
 * POST / DELETE /api/tracks/[id]/links — link another track to this one.
 * `direction: 'out'` (default) reads "track_id is this track's <relation>"
 * (this song's beat, this beat's loop); 'in' reads the other way round.
 */
export const TrackLinkBodySchema = z.object({
  track_id: z.string().uuid(),
  relation: z.enum(['beat', 'instrumental', 'loop', 'topline', 'version']),
  direction: z.enum(['out', 'in']).optional().default('out'),
}).strict();
export type TrackLinkBody = z.infer<typeof TrackLinkBodySchema>;
/**
 * DELETE /api/tracks/[id]/links. Also takes the Label OS relations (mig 140),
 * so a master or demo link the drawer shows can always be removed; creating
 * one (POST, TrackLinkBodySchema) stays refused on the producer route.
 */
export const TrackUnlinkBodySchema = z.object({
  track_id: z.string().uuid(),
  relation: z.enum(['beat', 'instrumental', 'loop', 'topline', 'version', 'master', 'demo']),
  direction: z.enum(['out', 'in']).optional().default('out'),
}).strict();

// ── Label OS invitations (LABEL-08) ──────────────────────────────────────

/**
 * POST /api/org/[orgId]/invitations. Which roles and functions are allowed is
 * decided per org kind by `validateInvitationGrant` (lib/labelos/invitations),
 * so here they are only bounded strings. `contact_ids` are the roster artists
 * (contacts, 17 R3) the member is limited to; the route checks they are on
 * that org's roster.
 */
export const OrgInvitationCreateBodySchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(200),
  role: z.string().min(1).max(40),
  functions: z.array(z.string().min(1).max(40)).max(9).optional().default([]),
  contact_ids: z.array(z.string().uuid()).max(100).optional().default([]),
}).strict();
export type OrgInvitationCreateBody = z.infer<typeof OrgInvitationCreateBodySchema>;

/**
 * POST /api/org/[orgId]/team-accounts (doc 25): create a login for a person
 * directly — what an invitation carries, plus their name and the password
 * the creator chose (checked by lib/labelos/team-accounts#passwordProblem).
 */
export const TeamAccountCreateBodySchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(200),
  name: z.string().trim().min(1, 'Enter their name').max(80),
  password: z.string().max(200),
  role: z.string().min(1).max(40),
  functions: z.array(z.string().min(1).max(40)).max(9).optional().default([]),
  contact_ids: z.array(z.string().uuid()).max(100).optional().default([]),
}).strict();
export type TeamAccountCreateBody = z.infer<typeof TeamAccountCreateBodySchema>;

/** PATCH /api/org/[orgId]/team-accounts/[userId]: reset the password, or switch the account off / on. */
export const TeamAccountPatchBodySchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('reset_password'), password: z.string().max(200) }).strict(),
  z.object({ action: z.literal('disable') }).strict(),
  z.object({ action: z.literal('enable') }).strict(),
]);
export type TeamAccountPatchBody = z.infer<typeof TeamAccountPatchBodySchema>;

/** POST /api/org/account/password: a team account sets its own password. */
export const AccountPasswordBodySchema = z.object({ password: z.string().max(200) }).strict();

/**
 * POST /api/org/join. The token travels in the body, never an API query
 * string (the join PAGE's own URL does carry it, as share links do). `preview` reads what the invitation is
 * for (no session needed); `accept` joins (session required).
 */
export const OrgJoinBodySchema = z.object({
  token: z.string().min(1).max(200),
  action: z.enum(['preview', 'accept']).optional().default('accept'),
}).strict();
export type OrgJoinBody = z.infer<typeof OrgJoinBodySchema>;

/** The owner-editable settings keys, shared by PATCH …/settings and the setup wizard's `settings`. */
const OrgSettingsPatchFields = {
  legal_gate: z.enum(['on', 'off']),
  marketing_gate: z.enum(['on', 'off']),
  require_signed_master_split: z.boolean(),
  attention_release_days: z.number().int().min(1).max(365),
  attention_stalled_days: z.number().int().min(1).max(365),
  departments_off: z.array(z.enum(['contracts', 'finance', 'marketing', 'pr', 'executive', 'artistic', 'store', 'search', 'digest'])).max(9),
  /** LABEL-48: the contract types the org works with (lib/labelos/contract-types). */
  contract_types: z.array(z.enum(CONTRACT_TYPE_IDS as [ContractTypeId, ...ContractTypeId[]])).max(8),
};

/**
 * POST /api/org/setup (LABEL-48, first slice). What the new account is and
 * what its organization is called (src/lib/labelos/setup.ts).
 */
export const OrgSetupBodySchema = z.object({
  face: z.enum(['independent', 'label']),
  name: z.string().min(1).max(200),
  /**
   * The wizard's choices (LABEL-48), written with the org in one transaction.
   * Same keys and values as PATCH …/settings; `planSettingsChange` judges them
   * in the route and migration 192's validator again in the database.
   */
  settings: z.object(OrgSettingsPatchFields).partial().strict().optional(),
}).strict();
export type OrgSetupBody = z.infer<typeof OrgSetupBodySchema>;

// ── Label OS org settings + members (LABEL-09) ───────────────────────────

/** PATCH /api/org/[orgId]. The name only: the slug never changes. */
export const OrgPatchBodySchema = z.object({
  name: z.string().trim().min(1, 'Name the organization').max(80),
}).strict();
export type OrgPatchBody = z.infer<typeof OrgPatchBodySchema>;

/** PUT /api/org/[orgId]/digest (LABEL-38): the caller's own weekly-digest switch. */
export const DigestPreferenceBodySchema = z.object({ enabled: z.boolean() }).strict();

/**
 * PUT /api/org/[orgId]/digest/slack (LABEL-38). The URL is only checked for
 * shape here; whether it is a Slack webhook is `validateSlackWebhookUrl`.
 */
export const DigestSlackBodySchema = z.object({ url: z.string().max(400) }).strict();

/**
 * DELETE /api/org/[orgId] (LABEL-39). The owner types the organization's
 * name; whether it matches is `confirmationMatches` (lib/labelos/org-lifecycle),
 * checked by the route against the stored name, not here.
 */
export const OrgDeleteBodySchema = z.object({
  confirmName: z.string().max(200),
}).strict();
export type OrgDeleteBody = z.infer<typeof OrgDeleteBodySchema>;

/**
 * `organizations.settings` as release readiness reads it (LABEL-32, 09 §4).
 * Unknown keys are dropped; every key is total — a missing or malformed
 * value reads as its default, so a bad row can never switch a gate off
 * (`legal_gate` / `marketing_gate` leave "on" only for the exact string
 * "off"). Read-only: nothing here is a request body.
 */
export const OrgReadinessSettingsSchema = z.object({
  legal_gate: z.enum(['on', 'off']).catch('on'),
  marketing_gate: z.enum(['on', 'off']).catch('on'),
  require_signed_master_split: z.boolean().catch(false),
  /** LABEL-65: the marketing gate also needs a marketing plan with its required timeline items. Off unless exactly `true`. */
  marketing_plan_required: z.boolean().catch(false),
  /**
   * LABEL-68: the OPTIONAL creative approval gate on a release (`creative.approve`). Off unless the stored value is exactly
   * the string `on` — a missing, misspelt or malformed value reads as off, so a bad row can never add a gate nobody asked for.
   */
  creative_gate: z.enum(['on', 'off']).catch('off'),
  /** The shorter side of cover art, in pixels (09 §4: 3000 is the common DSP minimum). Whole numbers 600-10000; anything else reads as 3000. */
  artwork_min_px: z.number().int().min(600).max(10000).catch(3000),
});
export type OrgReadinessSettings = z.infer<typeof OrgReadinessSettingsSchema>;

/** Total over any stored value: null, a string or an array reads as the defaults. */
export function parseReadinessSettings(raw: unknown): OrgReadinessSettings {
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  return OrgReadinessSettingsSchema.parse(obj);
}

/**
 * `organizations.settings` as Needs attention reads it (LABEL-35, 07 §2.1).
 * Two thresholds, whole days, total: a missing, non-numeric, fractional or
 * out-of-range value reads as its default, so a bad row can neither switch
 * the list off nor flood it. Unknown keys are dropped. Read-only.
 */
export const ATTENTION_DEFAULTS = { attention_release_days: 30, attention_stalled_days: 30 } as const;
const attentionDays = (fallback: number) => z.number().int().min(1).max(365).catch(fallback);
export const OrgAttentionSettingsSchema = z.object({
  /** A draft release whose target date is this many days away (or past) is listed when a gate is blocked. */
  attention_release_days: attentionDays(ATTENTION_DEFAULTS.attention_release_days),
  /** A song in a working stage for MORE than this many days is listed. */
  attention_stalled_days: attentionDays(ATTENTION_DEFAULTS.attention_stalled_days),
});
export type OrgAttentionSettings = z.infer<typeof OrgAttentionSettingsSchema>;

/** Total over any stored value: null, a string or an array reads as the defaults. */
export function parseAttentionSettings(raw: unknown): OrgAttentionSettings {
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  return OrgAttentionSettingsSchema.parse(obj);
}

/**
 * PATCH /api/org/[orgId]/settings (LABEL-51): the owner-editable organization
 * settings. Every key is optional; at least one is required. Whether a
 * department named in `departments_off` is part of the org's licence is
 * `planSettingsChange` (lib/labelos/org-settings), checked by the route;
 * here the names are only bounded to the switchable departments.
 */
export const OrgSettingsPatchBodySchema = z.object({
  ...OrgSettingsPatchFields,
  /** LABEL-76 (migration 196): the cover-art minimum, whole pixels. Same range as `OrgReadinessSettingsSchema` and the SQL validator. Not a setup-wizard key. */
  artwork_min_px: z.number().int().min(600).max(10000),
}).partial().strict().refine((b) => Object.values(b).some((v) => v !== undefined), { message: 'Nothing to change' });
export type OrgSettingsPatchBody = z.infer<typeof OrgSettingsPatchBodySchema>;

/**
 * PATCH /api/org/[orgId]/members. Which roles, functions, scopes and
 * switches are allowed is decided per org kind and per actor by
 * `planMemberChange` (lib/labelos/members), so here they are only bounded
 * strings. At least one field besides `user_id`.
 */
export const OrgMemberPatchBodySchema = z.object({
  user_id: z.string().uuid(),
  role: z.string().min(1).max(40).optional(),
  functions: z.array(z.string().min(1).max(40)).max(9).optional(),
  scope: z.string().min(1).max(20).optional(),
  cap_grants: z.array(z.string().min(1).max(60)).max(40).optional(),
  cap_revokes: z.array(z.string().min(1).max(60)).max(40).optional(),
}).strict().refine(
  (b) => b.role !== undefined || b.functions !== undefined || b.scope !== undefined || b.cap_grants !== undefined || b.cap_revokes !== undefined,
  { message: 'Nothing to change' },
);
export type OrgMemberPatchBody = z.infer<typeof OrgMemberPatchBodySchema>;

// ── Label OS external project members (LABEL-21) ─────────────────────────

/**
 * POST /api/org/[orgId]/projects/[id]/members — invite a person with their
 * own account to ONE project. The role is one of the four external project
 * roles (06 §2.6), checked by `validateProjectInvite` (lib/labelos/project-
 * members); here only bounded. `allow_downloads` is what a viewer or
 * commenter may do with masters; a contributor or editor always may.
 */
export const OrgProjectInviteBodySchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(200),
  role: z.string().min(1).max(40),
  allow_downloads: z.boolean().optional().default(false),
  /** LABEL-69: invite as a collaborator (beatmaker, producer, rapper, feature, engineer) and propose that credit on `song_id` once they accept. Both or neither. */
  collaborator_role: z.string().min(1).max(40).optional(),
  song_id: z.string().uuid().optional(),
}).strict();
export type OrgProjectInviteBody = z.infer<typeof OrgProjectInviteBodySchema>;

/** PATCH /api/org/[orgId]/projects/[id]/members/[userId]. At least one field; `expires_at: null` clears the expiry. */
export const OrgProjectMemberPatchBodySchema = z.object({
  role: z.string().min(1).max(40).optional(),
  allow_downloads: z.boolean().optional(),
  expires_at: z.string().max(40).nullable().optional(),
}).strict().refine(
  (b) => b.role !== undefined || b.allow_downloads !== undefined || b.expires_at !== undefined,
  { message: 'Nothing to change' },
);
export type OrgProjectMemberPatchBody = z.infer<typeof OrgProjectMemberPatchBodySchema>;

// ── Label OS org contacts + artist scope (LABEL-10) ──────────────────────

/**
 * POST / PATCH /api/org/[orgId]/contacts[/id]: an org's own people directory
 * (17 R3, Q2). The producer's field list, so the two cannot drift — minus
 * `notes` and `crm_status`, the CRM's private fields: an org contact is read
 * by every member in scope, including the roster artist it describes (role
 * `artist`, D5), so it must not hold business-internal notes. `org_id` and
 * `user_id` are never accepted from the body.
 */
const ORG_CONTACT_PRIVATE = { notes: true, crm_status: true } as const;
export const OrgContactCreateBodySchema = ContactCreateBodySchema.omit(ORG_CONTACT_PRIVATE);
export type OrgContactCreateBody = z.infer<typeof OrgContactCreateBodySchema>;
export const OrgContactPatchBodySchema = ContactPatchBodySchema.omit(ORG_CONTACT_PRIVATE).refine(
  (b) => Object.keys(b).length > 0,
  { message: 'Nothing to change' },
);
export type OrgContactPatchBody = z.infer<typeof OrgContactPatchBodySchema>;

/**
 * PUT /api/org/[orgId]/members/artists: the roster contacts an
 * artists-scoped member sees (member_artist_scopes), replaced as a whole.
 * An empty list is allowed and means "sees nothing". At most 150: past that
 * a member should see the whole org, and the list must fit in the audit
 * event (16 KB) and in a PostgREST `in.(…)` filter.
 */
export const ORG_MEMBER_ARTISTS_MAX = 150;
export const OrgMemberArtistsBodySchema = z.object({
  user_id: z.string().uuid(),
  contact_ids: z.array(z.string().uuid()).max(ORG_MEMBER_ARTISTS_MAX),
}).strict();
export type OrgMemberArtistsBody = z.infer<typeof OrgMemberArtistsBodySchema>;

// ── Label OS org audio (LABEL-13) ────────────────────────────────────────

/**
 * GET /api/org/[orgId]/audio/[trackId] query. The track is the path; the
 * query only names WHICH of its stored files (`variant`, parsed by
 * `parseOrgAudioVariant` in lib/labelos/org-audio) and whether to download.
 * `src` / `key` (what `/api/audio` takes) are refused outright: the route
 * never takes a URL or an `r2://` reference from the client. Any other
 * parameter (a player's cache-buster) is ignored.
 */
export const OrgAudioQuerySchema = z.object({
  variant: z.string().max(40).optional(),
  download: z.enum(['0', '1']).optional(),
  src: z.undefined({ message: 'Name a track, not a file' }).optional(),
  key: z.undefined({ message: 'Name a track, not a file' }).optional(),
});
export type OrgAudioQuery = z.infer<typeof OrgAudioQuerySchema>;

// ── Label OS activity feeds (LABEL-20) ───────────────────────────────────

/** Newest events per page of a feed, and the most one page may ask for. */
export const ORG_ACTIVITY_DEFAULT_LIMIT = 100;
export const ORG_ACTIVITY_MAX_LIMIT = 200;

/**
 * GET /api/org/[orgId]/activity query. At most one of `artist` / `project` /
 * `song` picks the feed (none = the org overview feed). `since` keeps events
 * after an instant (the overview's "since your last visit"), `before` is the
 * previous page's `nextBefore` — a `<created_at>_<id>` position, so events
 * written in one transaction are never split by a page boundary. Instants are
 * ISO with an offset; anything else is a 400, never a silent default. Empty
 * values (`?before=`) are read as absent.
 */
export const OrgActivityQuerySchema = z
  .object({
    artist: z.string().uuid().optional(),
    project: z.string().uuid().optional(),
    song: z.string().uuid().optional(),
    since: z.string().datetime({ offset: true }).optional(),
    before: z.string().regex(CURSOR_RE, { message: 'before must be a cursor from a previous page' }).optional(),
    limit: z.coerce.number().int().min(1).max(ORG_ACTIVITY_MAX_LIMIT).default(ORG_ACTIVITY_DEFAULT_LIMIT),
  })
  .refine((q) => [q.artist, q.project, q.song].filter(Boolean).length <= 1, { message: 'Ask for one of artist, project or song' });
export type OrgActivityQuery = z.infer<typeof OrgActivityQuerySchema>;

/**
 * POST /api/org/[orgId]/overview/seen: the member has looked at the digest up
 * to `through` (the `asOf` the digest was served with — not "now", or an
 * event written while the page was open would be marked seen unseen). The
 * user is always the session's; the body names no one.
 */
export const OrgOverviewSeenBodySchema = z.object({ through: z.string().datetime({ offset: true }) }).strict();
export type OrgOverviewSeenBody = z.infer<typeof OrgOverviewSeenBodySchema>;

// ── Label OS org upload (LABEL-14) ───────────────────────────────────────

/**
 * What an org upload becomes (lib/labelos/org-upload): a new song for a
 * roster artist, or material linked to an existing org song. Sent at init
 * (checked before a byte moves) and again at complete (checked again — the
 * session row stores no intent, and access may have changed meanwhile).
 */
export const OrgUploadIntentSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('song'), contactId: z.string().uuid() }),
  z.object({ kind: z.literal('link'), songId: z.string().uuid(), relation: z.enum(ORG_UPLOAD_RELATIONS) }),
]);
export type OrgUploadIntentBody = z.infer<typeof OrgUploadIntentSchema>;

/**
 * POST /api/org/[orgId]/upload/init. Unlike the producer route it takes no
 * `projectId`, `replaceTrackId` or `trackType`: the destination and the type
 * follow from the intent, and are decided by the server. Unknown keys drop.
 */
export const OrgUploadInitSchema = z.object({
  fileName: z.string().trim().min(1).max(300),
  fileSize: z.number().int().positive(),
  fileType: z.string().max(120).optional(),
  as: OrgUploadIntentSchema,
});

/** POST /api/org/[orgId]/upload/complete. `analysis` is validated per field by `parseClientAnalysis`. */
export const OrgUploadCompleteSchema = z.object({
  sessionId: z.string().min(1).max(64),
  analysis: z.unknown().optional(),
  as: OrgUploadIntentSchema,
});

/** POST /api/org/[orgId]/upload/abort. */
export const OrgUploadSessionSchema = z.object({ sessionId: z.string().min(1).max(64) });

// ── Label OS org files (LABEL-15) ────────────────────────────────────────
// The presign body is the producer's (ProjectAssetPresignBodySchema). None of
// these takes `in_portal`: org files are not in any portal (the portal is
// producer-owned until a later task), and a restricted file never may be.

/** POST /api/org/[orgId]/projects/[id]/assets (JSON) — register a presigned upload. */
export const OrgAssetRegisterBodySchema = z.object({
  url: z.string().min(1).max(500),
  file_name: z.string().min(1).max(300),
  kind: z.enum(ORG_ASSET_KINDS).optional(),
  label: z.string().max(200).optional(),
  sensitivity: z.enum(ASSET_SENSITIVITIES).optional(),
}).strict();
export type OrgAssetRegisterBody = z.infer<typeof OrgAssetRegisterBodySchema>;

/** Fields of a multipart POST /api/org/[orgId]/projects/[id]/assets besides the file. */
export const OrgAssetFormFieldsSchema = z.object({
  kind: z.enum(ORG_ASSET_KINDS).optional(),
  label: z.string().max(200).optional(),
  sensitivity: z.enum(ASSET_SENSITIVITIES).optional(),
});

/** PATCH /api/org/[orgId]/projects/[id]/assets/[assetId] */
export const OrgAssetPatchBodySchema = z.object({
  label: z.string().trim().min(1).max(200).optional(),
  kind: z.enum(ORG_ASSET_KINDS).optional(),
  sensitivity: z.enum(ASSET_SENSITIVITIES).optional(),
  position: z.number().int().min(0).max(100000).optional(),
}).strict().refine((b) => Object.keys(b).length > 0, { message: 'Nothing to update' });
export type OrgAssetPatchBody = z.infer<typeof OrgAssetPatchBodySchema>;

// ── Label OS org comments (LABEL-22) ─────────────────────────────────────
// None of these takes an org, project, user, author or resolver: the org and
// project are the path, the author is the session, `resolved_by` is the
// caller. `visibility` is `artist` (default) or `internal`; the route refuses
// `internal` for anyone who is not on the team.

const COMMENT_UUID = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, 'Not a valid id');

/** POST /api/org/[orgId]/projects/[id]/comments */
export const OrgCommentCreateBodySchema = z.object({
  body: z.string().trim().min(1, 'Comment cannot be empty').max(5000, 'Comment too long'),
  track_id: COMMENT_UUID.nullish(),
  parent_id: COMMENT_UUID.nullish(),
  visibility: z.enum(['artist', 'internal']).optional(),
  // A moment in the recording. Both or neither; the route drops a half-set pin.
  region_start: z.number().finite().nonnegative().nullish(),
  region_end: z.number().finite().positive().nullish(),
}).strict();
export type OrgCommentCreateBody = z.infer<typeof OrgCommentCreateBodySchema>;

/** PATCH /api/org/[orgId]/projects/[id]/comments/[commentId] — words, who reads it, or resolve / reopen the thread. */
export const OrgCommentPatchBodySchema = z.object({
  body: z.string().trim().min(1, 'Comment cannot be empty').max(5000, 'Comment too long').optional(),
  visibility: z.enum(['artist', 'internal']).optional(),
  resolved: z.boolean().optional(),
}).strict().refine((b) => Object.keys(b).length > 0, { message: 'Nothing to update' });
export type OrgCommentPatchBody = z.infer<typeof OrgCommentPatchBodySchema>;

// ── Label OS releases (LABEL-16) ─────────────────────────────────────────
// None of these takes `org_id`, a `user_id` or a gate / delivery / store
// field: the org is the path, gates are LABEL-32, delivery LABEL-33 and the
// store LABEL-42. `state` moves only between draft and cancelled here.

/**
 * An industry code field (lib/labelos/identifiers): normalised on the way
 * in, blank → null, and an invalid code is a 400 whose message names the
 * field ("upc: not a valid UPC/EAN …") at that path.
 */
export function identifierField(kind: IdentifierKind) {
  return z
    .string()
    .max(40)
    .nullable()
    .transform((raw, ctx) => {
      if (raw === null || raw.trim() === '') return null;
      const parsed = parseIdentifier(kind, raw);
      if (!parsed.ok) {
        ctx.addIssue({ code: 'custom', message: parsed.error });
        return z.NEVER;
      }
      return parsed.value;
    });
}

/** Free text, trimmed; blank → null. */
const releaseText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .transform((v) => (v === null || v === '' ? null : v));

/** A calendar date (YYYY-MM-DD) that exists; null clears it. */
const releaseDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .refine((v) => {
    const d = new Date(`${v}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
  }, 'Not a calendar date')
  .nullable();

const releaseFields = {
  title: z.string().trim().min(1, 'Name the release').max(300),
  type: z.enum(RELEASE_TYPES),
  upc: identifierField('upc'),
  label_name: releaseText(200),
  c_line: releaseText(200),
  p_line: releaseText(200),
  primary_genre: releaseText(80),
  distributor: releaseText(120),
  /** ISO 3166-1 alpha-2 codes (WW = worldwide), once each; null = not stated (migration 175). */
  territories: z
    .array(z.string().regex(/^[A-Z]{2}$/, 'Use two-letter country codes (WW for worldwide)'))
    .min(1)
    .max(250)
    .refine((v) => new Set(v).size === v.length, 'List each territory once')
    .refine((v) => !v.includes('WW') || v.length === 1, 'WW means worldwide on its own')
    .nullable(),
  language: z
    .string()
    .trim()
    .regex(/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/, 'Use a language code such as en or pt-BR')
    .nullable(),
  target_date: releaseDate,
  release_date: releaseDate,
  artwork_asset_id: z.string().uuid().nullable(),
};

/** POST /api/org/[orgId]/releases. No `project_id` → the route creates the release's project. */
export const OrgReleaseCreateBodySchema = z.object({
  title: releaseFields.title,
  contact_id: z.string().uuid(),
  project_id: z.string().uuid().optional(),
  type: releaseFields.type.optional(),
  upc: releaseFields.upc.optional(),
  label_name: releaseFields.label_name.optional(),
  c_line: releaseFields.c_line.optional(),
  p_line: releaseFields.p_line.optional(),
  primary_genre: releaseFields.primary_genre.optional(),
  distributor: releaseFields.distributor.optional(),
  territories: releaseFields.territories.optional(),
  language: releaseFields.language.optional(),
  target_date: releaseFields.target_date.optional(),
  release_date: releaseFields.release_date.optional(),
  artwork_asset_id: releaseFields.artwork_asset_id.optional(),
  /** LABEL-42: the music is already out (an album on Spotify). Owner / admin only; needs a past `release_date`; skips every gate. */
  imported_released: z.literal(true).optional(),
}).strict();
export type OrgReleaseCreateBody = z.infer<typeof OrgReleaseCreateBodySchema>;

/**
 * PUT /api/org/[orgId]/releases/[releaseId]/store (LABEL-42): put a released
 * release on the public store (and choose how it plays), or take it off (and
 * say whether its promoted previews go, which the server honours only for
 * music that was never publicly out).
 */
export const OrgReleaseStoreBodySchema = z.discriminatedUnion('listed', [
  z.object({ listed: z.literal(true), playback: z.enum(STORE_PLAYBACKS).optional() }).strict(),
  z.object({ listed: z.literal(false), delete_previews: z.boolean().optional() }).strict(),
]);
export type OrgReleaseStoreBody = z.infer<typeof OrgReleaseStoreBodySchema>;

/**
 * PUT /api/org/[orgId]/releases/[releaseId]/consent (LABEL-71): a credited
 * artist's own answer on putting the release on the store. Only `yes` or
 * `no` — `proposed` is the system's word. The artist is the caller; the body
 * never names one, so nobody can answer for somebody else.
 */
export const OrgListingConsentBodySchema = z.object({ decision: z.enum(['yes', 'no']) }).strict();
export type OrgListingConsentBody = z.infer<typeof OrgListingConsentBodySchema>;

/**
 * PUT /api/org/[orgId]/connected-releases/[releaseId] (LABEL-71): the store
 * owner's Unlist (`listed: false`, a veto kept in their own org) and Allow
 * again (`listed: true` lifts it). Allowing does not list anything: the
 * artist's side still decides whether the release is on the store.
 */
export const OrgConnectedReleaseBodySchema = z.object({ listed: z.boolean() }).strict();
export type OrgConnectedReleaseBody = z.infer<typeof OrgConnectedReleaseBodySchema>;

/** PATCH /api/org/[orgId]/releases/[releaseId]. The project and the artist are fixed. */
export const OrgReleasePatchBodySchema = z.object({
  title: releaseFields.title.optional(),
  type: releaseFields.type.optional(),
  upc: releaseFields.upc.optional(),
  label_name: releaseFields.label_name.optional(),
  c_line: releaseFields.c_line.optional(),
  p_line: releaseFields.p_line.optional(),
  primary_genre: releaseFields.primary_genre.optional(),
  distributor: releaseFields.distributor.optional(),
  territories: releaseFields.territories.optional(),
  language: releaseFields.language.optional(),
  target_date: releaseFields.target_date.optional(),
  release_date: releaseFields.release_date.optional(),
  artwork_asset_id: releaseFields.artwork_asset_id.optional(),
  state: z.enum(['draft', 'cancelled']).optional(),
}).strict().refine((b) => Object.keys(b).length > 0, { message: 'Nothing to update' });
export type OrgReleasePatchBody = z.infer<typeof OrgReleasePatchBodySchema>;

/**
 * POST /api/org/[orgId]/tracks/[id]/stage (LABEL-24). `to` is a stored stage
 * (`released` is derived and is not accepted). `from` is the stage the caller
 * was looking at: when it is no longer the song's stage the move is a 409,
 * so a stale screen never overwrites someone else's decision.
 */
export const OrgSongStageBodySchema = z.object({
  to: z.enum(SONG_STAGES),
  from: z.enum(SONG_STAGES).optional(),
}).strict();
export type OrgSongStageBody = z.infer<typeof OrgSongStageBodySchema>;

/**
 * PUT /api/org/[orgId]/tracks/[id]/samples (LABEL-29): the song's sample
 * declaration. `note` and `asset_id` are optional: omitted keeps what is
 * there, `null` clears. Declaring `none` or `unknown` drops both (a clearance
 * of nothing is meaningless; `planSamples` does it, not the client).
 */
export const OrgSamplesBodySchema = z.object({
  samples: z.enum(['none', 'yes', 'unknown']),
  note: z.string().trim().max(2000).nullable().optional(),
  asset_id: z.string().uuid().nullable().optional(),
}).strict();
export type OrgSamplesBody = z.infer<typeof OrgSamplesBodySchema>;

/**
 * PUT /api/org/[orgId]/tracks/[id]/reviews (LABEL-25): MY review of a song.
 * Each field is optional: omitted keeps what is there, `null` clears it. The
 * merged review must still hold a rating, a verdict or a note.
 */
export const OrgSongReviewBodySchema = z.object({
  rating: z.number().int().min(1).max(5).nullable().optional(),
  verdict: z.enum(REVIEW_VERDICTS).nullable().optional(),
  note: z.string().max(NOTE_MAX).nullable().optional(),
}).strict().refine((b) => Object.keys(b).length > 0, { message: 'Send a rating, a verdict or a note' });
export type OrgSongReviewBody = z.infer<typeof OrgSongReviewBodySchema>;

/**
 * /api/org/[orgId]/parties (LABEL-27): a rights identity. Free text is
 * trimmed and length-bounded here; the legal identifiers are normalised and
 * checked by `partyColumns` (lib/labelos/parties), which is what the database
 * CHECKs accept. `user_id` links an account (an org member, or an external
 * member of one of the org's projects — the route checks which).
 */
const PARTY_TEXT = (max: number) => z.string().trim().max(max).nullable().optional();
const PartyFields = {
  kind: z.enum(['person', 'company']).optional(),
  display_name: z.string().trim().min(1).max(200).optional(),
  legal_name: PARTY_TEXT(200),
  email: PARTY_TEXT(320),
  ipi: PARTY_TEXT(32),
  isni: PARTY_TEXT(32),
  pro: PARTY_TEXT(80),
  pro_affiliation: z.enum(['affiliated', 'not_affiliated', 'unknown']).optional(),
  publisher_name: PARTY_TEXT(200),
  publisher_ipi: PARTY_TEXT(32),
  contact_id: z.string().uuid().nullable().optional(),
  user_id: z.string().uuid().nullable().optional(),
  // LABEL-54. Tax id and payment instructions are payee data: `rights.write` writes them, and
  // lib/labelos/payee refuses anything that looks like a bank or card number.
  address: PARTY_TEXT(500),
  country: PARTY_TEXT(2),
  tax_id: PARTY_TEXT(64),
  payment_instructions: PARTY_TEXT(500),
};
export const OrgPartyCreateBodySchema = z.object({ ...PartyFields, display_name: z.string().trim().min(1).max(200) }).strict();
export type OrgPartyCreateBody = z.infer<typeof OrgPartyCreateBodySchema>;
export const OrgPartyPatchBodySchema = z.object(PartyFields).strict().refine((b) => Object.keys(b).length > 0, { message: 'Nothing to update' });
export type OrgPartyPatchBody = z.infer<typeof OrgPartyPatchBodySchema>;

/**
 * POST /api/org/[orgId]/parties/[partyId]/confirm (LABEL-54): the person named by a party confirms
 * their own rights details, optionally correcting the legal fields first. Identity, links and payee
 * data are not here: the schema is strict, so they cannot be sent.
 */
export const OrgPartyConfirmBodySchema = z.object({
  legal_name: PARTY_TEXT(200),
  ipi: PARTY_TEXT(32),
  isni: PARTY_TEXT(32),
  pro: PARTY_TEXT(80),
  pro_affiliation: z.enum(['affiliated', 'not_affiliated', 'unknown']).optional(),
  publisher_name: PARTY_TEXT(200),
  publisher_ipi: PARTY_TEXT(32),
  address: PARTY_TEXT(500),
  country: PARTY_TEXT(2),
}).strict();
export type OrgPartyConfirmBody = z.infer<typeof OrgPartyConfirmBodySchema>;

/**
 * POST /api/org/[orgId]/tracks/[id]/credits (LABEL-27): propose a credit.
 * `party_id` / `name` / `contact_id` name WHO — a member without
 * `rights.write` (and every external member) may only omit them or name
 * themselves; the route refuses anything else (lib/labelos/credits#planPropose).
 */
export const OrgCreditProposeBodySchema = z.object({
  role: z.string().trim().min(1).max(60),
  scope: z.enum(['composition', 'recording']).nullable().optional(),
  role_detail: z.string().trim().max(200).nullable().optional(),
  party_id: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(200).optional(),
  contact_id: z.string().uuid().nullable().optional(),
}).strict();
export type OrgCreditProposeBody = z.infer<typeof OrgCreditProposeBodySchema>;

/** PATCH /api/org/[orgId]/tracks/[id]/credits/[creditId]: confirm or dispute (a dispute may say why). */
export const OrgCreditDecisionBodySchema = z.object({
  action: z.enum(['confirm', 'dispute']),
  note: z.string().trim().min(1).max(1000).nullable().optional(),
}).strict();
export type OrgCreditDecisionBody = z.infer<typeof OrgCreditDecisionBodySchema>;

/**
 * Split sheets (LABEL-28). A share is a decimal STRING ("33.3333") or a number
 * with at most four decimals; it is parsed to integer units by
 * lib/labelos/splits#parseShare (no float arithmetic ever touches it), so the
 * schema only bounds the shape.
 */
const SplitShareSchema = z.union([z.string().trim().regex(/^\d{1,3}(\.\d{1,4})?$/, 'A share has at most four decimals'), z.number().finite()]);
const SplitLineSchema = z.object({
  party_id: z.string().uuid(),
  role: z.enum(SPLIT_ROLES),
  share: SplitShareSchema,
}).strict();
const SplitNoteSchema = z.string().trim().max(2000).nullable().optional();

/** POST /api/org/[orgId]/tracks/[id]/splits: a new draft (optionally with lines). */
export const OrgSplitCreateBodySchema = z.object({
  kind: z.enum(SPLIT_KINDS),
  note: SplitNoteSchema,
  lines: z.array(SplitLineSchema).max(50).optional(),
}).strict();
export type OrgSplitCreateBody = z.infer<typeof OrgSplitCreateBodySchema>;

/** POST /api/org/[orgId]/contracts/[contractId]/splits: pre-fill split sheet drafts from a contract (LABEL-59). */
export const OrgContractSplitsBodySchema = z.object({
  /** One kind, or both of the kinds the contract type has a rule for. */
  kind: z.enum(SPLIT_KINDS).optional(),
  /** Replace an existing draft's lines. Without it an existing draft is never touched (409). */
  replace_draft: z.boolean().optional(),
}).strict();
export type OrgContractSplitsBody = z.infer<typeof OrgContractSplitsBodySchema>;

/** PATCH …/splits/[sheetId]: replace a draft's note and / or its whole set of lines. */
export const OrgSplitPatchBodySchema = z.object({
  note: SplitNoteSchema,
  lines: z.array(SplitLineSchema).max(50).optional(),
}).strict().refine((b) => b.note !== undefined || b.lines !== undefined, { message: 'Nothing to change' });
export type OrgSplitPatchBody = z.infer<typeof OrgSplitPatchBodySchema>;

/** POST …/splits/[sheetId]/signatures as JSON: an acknowledgement of one line. (An upload is multipart: `file` + optional `line_id`.) */
export const OrgSplitAcknowledgeBodySchema = z.object({
  method: z.literal('acknowledged'),
  line_id: z.string().uuid(),
}).strict();
export type OrgSplitAcknowledgeBody = z.infer<typeof OrgSplitAcknowledgeBodySchema>;
export const OrgSplitUploadFieldsSchema = z.object({ line_id: z.string().uuid().optional() }).strict();

/**
 * POST /api/org/[orgId]/tasks (LABEL-23): a task on at most ONE artist,
 * project, song or release (`target`), or on none (an org-level task), with an
 * optional assignee and due date. The target is fixed at creation: a task is
 * not moved between objects (make a new one).
 */
const TASK_TITLE = z.string().trim().min(1).max(TASK_TITLE_MAX);
const TASK_NOTES = z.string().max(TASK_NOTES_MAX);
export const OrgTaskCreateBodySchema = z.object({
  title: TASK_TITLE,
  notes: TASK_NOTES.nullable().optional(),
  due_at: z.string().datetime({ offset: true }).nullable().optional(),
  assignee_id: z.string().uuid().nullable().optional(),
  target: z.object({ kind: z.enum(TASK_OBJECT_KINDS), id: z.string().uuid() }).strict().nullable().optional(),
}).strict();
export type OrgTaskCreateBody = z.infer<typeof OrgTaskCreateBodySchema>;

/** PUT /api/org/[orgId]/artists/[contactId]/direction (LABEL-26): the whole document; an empty string clears a field. */
const DIRECTION_TEXT = z.string().max(DIRECTION_TEXT_MAX);
export const OrgDirectionPutBodySchema = z.object({
  direction: z.object({
    sound: DIRECTION_TEXT.optional(),
    lyrics: DIRECTION_TEXT.optional(),
    visual: DIRECTION_TEXT.optional(),
    influences: DIRECTION_TEXT.optional(),
    avoid: DIRECTION_TEXT.optional(),
    next: DIRECTION_TEXT.optional(),
    keywords: z.array(z.string().max(DIRECTION_KEYWORD_MAX)).max(DIRECTION_KEYWORDS_MAX).optional(),
  }).strict(),
}).strict();
export type OrgDirectionPutBody = z.infer<typeof OrgDirectionPutBodySchema>;

/** POST /api/org/[orgId]/artists/[contactId]/references: exactly the pointer the kind needs. */
const REFERENCE_TITLE = z.string().trim().min(1).max(REFERENCE_TITLE_MAX);
const REFERENCE_NOTE = z.string().trim().min(1).max(REFERENCE_NOTE_MAX);
export const OrgReferenceCreateBodySchema = z.object({
  kind: z.enum(REFERENCE_KINDS),
  title: REFERENCE_TITLE.optional(),
  note: REFERENCE_NOTE.nullable().optional(),
  url: z.string().max(REFERENCE_URL_MAX).optional(),
  track_id: z.string().uuid().optional(),
  asset_id: z.string().uuid().optional(),
  visibility: z.enum(REFERENCE_VISIBILITIES).optional(),
}).strict().superRefine((b, ctx) => {
  const need = (ok: boolean, path: string, message: string) => { if (!ok) ctx.addIssue({ code: 'custom', path: [path], message }); };
  const only = (...names: Array<'url' | 'track_id' | 'asset_id'>) => {
    for (const n of ['url', 'track_id', 'asset_id'] as const) if (!names.includes(n)) need(b[n] === undefined, n, `Not used by a ${b.kind} reference`);
  };
  if (b.kind === 'track') { need(!!b.track_id, 'track_id', 'Pick a track'); only('track_id'); }
  if (b.kind === 'file') { need(!!b.asset_id, 'asset_id', 'Pick a file'); only('asset_id'); }
  if (b.kind === 'link') { need(safeReferenceUrl(b.url) !== null, 'url', 'A link must be an https address'); need(!!b.title, 'title', 'Name the link'); only('url'); }
  if (b.kind === 'note') { need(!!b.note, 'note', 'Write the note'); need(!!b.title, 'title', 'Give the note a title'); only(); }
});
export type OrgReferenceCreateBody = z.infer<typeof OrgReferenceCreateBodySchema>;

/** PATCH …/references/[referenceId]: omitted keeps; the pointer of a reference never changes. */
export const OrgReferencePatchBodySchema = z.object({
  title: REFERENCE_TITLE.optional(),
  note: REFERENCE_NOTE.nullable().optional(),
  url: z.string().max(REFERENCE_URL_MAX).optional(),
  visibility: z.enum(REFERENCE_VISIBILITIES).optional(),
  position: z.number().int().min(0).max(100000).optional(),
}).strict().refine((b) => Object.keys(b).length > 0, { message: 'Nothing to update' });
export type OrgReferencePatchBody = z.infer<typeof OrgReferencePatchBodySchema>;

/** PATCH /api/org/[orgId]/tasks/[taskId]: omitted keeps, `null` clears; `done` ticks it off or reopens it. */
export const OrgTaskPatchBodySchema = z.object({
  title: TASK_TITLE.optional(),
  notes: TASK_NOTES.nullable().optional(),
  due_at: z.string().datetime({ offset: true }).nullable().optional(),
  assignee_id: z.string().uuid().nullable().optional(),
  done: z.boolean().optional(),
}).strict().refine((b) => Object.keys(b).length > 0, { message: 'Nothing to update' });
export type OrgTaskPatchBody = z.infer<typeof OrgTaskPatchBodySchema>;

/** The song or release an approval is about. */
const ApprovalSubjectSchema = z.object({ kind: z.enum(APPROVAL_SUBJECT_KINDS), id: z.string().uuid() }).strict();

/** POST /api/org/[orgId]/approvals: ask ONE member to decide a gate (LABEL-30). */
export const OrgApprovalRequestBodySchema = z.object({
  subject: ApprovalSubjectSchema,
  gate: z.enum(APPROVAL_GATES),
  approver_id: z.string().uuid(),
  note: z.string().max(APPROVAL_NOTE_MAX).nullable().optional(),
  /** "Send to legal" (LABEL-31): also hand the person asked a task on the subject, in the same action. */
  with_task: z.boolean().optional(),
}).strict();
export type OrgApprovalRequestBody = z.infer<typeof OrgApprovalRequestBodySchema>;

/** POST /api/org/[orgId]/approvals/decide: Approved, or Changes requested with a note. */
export const OrgApprovalDecideBodySchema = z.object({
  subject: ApprovalSubjectSchema,
  gate: z.enum(APPROVAL_GATES),
  decision: z.enum(APPROVAL_DECISIONS),
  note: z.string().max(APPROVAL_NOTE_MAX).nullable().optional(),
  /**
   * `snapshotKey` of the gate as the screen drew it. REQUIRED with "approved" (doc 21 #14; absent = 400 `seen_required`
   * from `planDecide`, which says it in words); when the facts moved since, 409 `changed_since_seen`. Optional here so
   * the refusal is that plain-spoken one, not a schema error.
   */
  seen: z.string().max(64).nullable().optional(),
}).strict();
export type OrgApprovalDecideBody = z.infer<typeof OrgApprovalDecideBodySchema>;

/** POST /api/org/[orgId]/releases/[releaseId]/deliver (LABEL-33). `override` + a note is the owner's way past unsatisfied gates. */
export const OrgReleaseDeliverBodySchema = z.object({
  distributor: z.string().trim().min(1).max(120),
  delivered_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD').optional(),
  override: z.boolean().optional(),
  override_note: z.string().max(1000).optional(),
}).strict();
export type OrgReleaseDeliverBody = z.infer<typeof OrgReleaseDeliverBodySchema>;

/**
 * POST /api/org/[orgId]/releases/[releaseId]/withdraw (LABEL-56). The reason is optional and recorded with the
 * (internal) audit event; `delete_previews` is the LABEL-42 unlist choice, honoured only for music that was never
 * publicly out.
 */
export const OrgReleaseWithdrawBodySchema = z.object({
  note: z.string().max(1000).optional(),
  delete_previews: z.boolean().optional(),
}).strict();
export type OrgReleaseWithdrawBody = z.infer<typeof OrgReleaseWithdrawBodySchema>;

/** POST /api/org/[orgId]/releases/[releaseId]/items — appended at the end. No master = the song itself. */
export const OrgReleaseItemCreateBodySchema = z.object({
  song_track_id: z.string().uuid(),
  master_track_id: z.string().uuid().optional(),
  version_title: releaseText(200).optional(),
  explicit: z.boolean().optional(),
}).strict();
export type OrgReleaseItemCreateBody = z.infer<typeof OrgReleaseItemCreateBodySchema>;

/** PATCH /api/org/[orgId]/releases/[releaseId]/items — the whole tracklist, in its new order. */
export const OrgReleaseItemsReorderBodySchema = z.object({
  order: z.array(z.string().uuid()).min(1).max(RELEASE_MAX_ITEMS),
}).strict();
export type OrgReleaseItemsReorderBody = z.infer<typeof OrgReleaseItemsReorderBodySchema>;

/** PATCH /api/org/[orgId]/releases/[releaseId]/items/[itemId]. The song is fixed; remove and add to change it. */
export const OrgReleaseItemPatchBodySchema = z.object({
  master_track_id: z.string().uuid().optional(),
  version_title: releaseText(200).optional(),
  explicit: z.boolean().optional(),
}).strict().refine((b) => Object.keys(b).length > 0, { message: 'Nothing to update' });
export type OrgReleaseItemPatchBody = z.infer<typeof OrgReleaseItemPatchBodySchema>;

// ── Artist ↔ label connection (LABEL-41) ──────────────────────────────

/**
 * POST /api/org/[orgId]/connections — ask the other side to connect: a label
 * names an ARTIST org by `slug` or by the `email` of one of its owners /
 * admins; an artist org names a LABEL the same way. Exactly one of the two.
 * A label may name one of its own roster contacts (`contact_id`) to stand for
 * the artist; without it one is created when the request is accepted.
 */
export const OrgConnectionCreateBodySchema = z.object({
  slug: z.string().trim().toLowerCase().min(1).max(80).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Not a valid organization slug').optional(),
  email: z.string().trim().toLowerCase().email().max(254).optional(),
  contact_id: z.string().uuid().optional(),
}).strict().refine((b) => (b.slug !== undefined) !== (b.email !== undefined), { message: 'Give either a slug or an email' });
export type OrgConnectionCreateBody = z.infer<typeof OrgConnectionCreateBodySchema>;

/**
 * PATCH /api/org/[orgId]/connections/[connectionId] — ARTIST SIDE ONLY: what
 * is shared. `project_ids` replaces the selected list (they must be projects
 * of the artist org); `share_mode` `all` shares the whole catalogue;
 * `allow_copies` lets the label copy a recording into its own org (D6).
 */
export const OrgConnectionShareBodySchema = z.object({
  share_mode: z.enum(['selected', 'all']).optional(),
  project_ids: z.array(z.string().uuid()).max(500).optional(),
  allow_copies: z.boolean().optional(),
}).strict().refine((b) => Object.keys(b).length > 0, { message: 'Nothing to update' });
export type OrgConnectionShareBody = z.infer<typeof OrgConnectionShareBodySchema>;

/**
 * POST /api/org/[orgId]/tracks/copy — "Use in a label song" (D6): copy a
 * recording into THIS (label) org. `source` is a recording in a project a
 * connected artist org shared (`connection`), or the caller's own producer
 * recording (`producer`). The copy keeps its provenance and has no live link
 * to the source.
 */
export const OrgTrackCopyBodySchema = z.object({
  source: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('connection'), track_id: z.string().uuid() }).strict(),
    z.object({ kind: z.literal('producer'), track_id: z.string().uuid() }).strict(),
  ]),
  /** Put the copy in one of the label's own projects (optional). */
  project_id: z.string().uuid().optional(),
}).strict();
export type OrgTrackCopyBody = z.infer<typeof OrgTrackCopyBodySchema>;

/**
 * POST /api/org/[orgId]/views (LABEL-37) — save a filter view. `definition` is
 * validated by `parseDefinition` (lib/labelos/filters.ts) in the route, which
 * answers with the field that is wrong; here it only has to be present.
 */
export const OrgViewCreateBodySchema = z.object({
  subject: z.enum(['songs', 'releases']),
  name: z.string().trim().min(1).max(80),
  definition: z.unknown().refine((v) => v !== undefined && v !== null, { message: 'A view needs a definition' }),
  shared: z.boolean().optional(),
}).strict();
export type OrgViewCreateBody = z.infer<typeof OrgViewCreateBodySchema>;

/** PATCH /api/org/[orgId]/views/[viewId]. The subject of a view never changes. */
export const OrgViewPatchBodySchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  definition: z.unknown().optional(),
  shared: z.boolean().optional(),
}).strict().refine((b) => b.name !== undefined || b.definition !== undefined || b.shared !== undefined, { message: 'Nothing to update' });
export type OrgViewPatchBody = z.infer<typeof OrgViewPatchBodySchema>;

// ── Label OS platform console (LABEL-47) ─────────────────────────────────

const PLATFORM_MODULES = z.array(z.enum(MODULES)).max(MODULES.length * 2);
const SEAT_CAP = z.number().int().min(1, 'At least one seat').max(100_000).nullable();
const ARTIST_CAP = z.number().int().min(0).max(100_000).nullable();

/**
 * POST /api/platform/licensees — a new licensee org with its face, licence
 * and (optionally) the owner to invite. `modules` omitted = everything the
 * face allows. Caps omitted or null = unlimited.
 */
export const PlatformLicenseeCreateBodySchema = z.object({
  name: z.string().trim().min(1, 'Name the organization').max(80),
  slug: z.string().trim().toLowerCase().min(2).max(60).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Lowercase letters, numbers and single hyphens'),
  face: z.enum(ACCOUNT_FACES),
  modules: PLATFORM_MODULES.optional(),
  max_seats: SEAT_CAP.optional(),
  max_artists: ARTIST_CAP.optional(),
  owner_email: z.string().trim().email('Not a valid email').max(254).optional(),
}).strict();

/** PATCH /api/platform/licensees/[orgId] — replace the licence (all three fields). */
export const PlatformEntitlementsBodySchema = z.object({
  modules: PLATFORM_MODULES,
  max_seats: SEAT_CAP,
  max_artists: ARTIST_CAP,
}).strict();

/** POST /api/platform/licensees/[orgId]/invitations — invite the licensee's owner. */
export const PlatformOwnerInviteBodySchema = z.object({
  email: z.string().trim().email('Not a valid email').max(254),
}).strict();

/**
 * PATCH /api/org/[orgId]/songs/[trackId] (LABEL-53): the recording / song
 * metadata editor. Every field is optional: omitted keeps what is there,
 * `null` (or a blank string) clears it — except the title. `expected` is the
 * compare-and-set token the editor was loaded with (`metadata_updated_at`,
 * `null` for a row nobody edited yet); a row that changed meanwhile is 409
 * with the current values. The values themselves are judged by
 * `planMetadataPatch` (lib/labelos/track-metadata.ts), which needs the
 * caller's capabilities; this contract only fixes the shape.
 */
const metadataText = z.string().max(4000).nullable().optional();
export const OrgTrackMetadataBodySchema = z.object({
  expected: z.string().max(64).nullable(),
  title: metadataText,
  version_label: metadataText,
  isrc: metadataText,
  iswc: metadataText,
  // A string is allowed so that "14o" reaches the planner, which names the field in its refusal.
  bpm: z.union([z.number().finite(), z.string().max(20)]).nullable().optional(),
  key: metadataText,
  language: metadataText,
  explicit: z.boolean().nullable().optional(),
  genre: metadataText,
  recorded_on: metadataText,
  p_line: metadataText,
  master_owner: metadataText,
  notes: metadataText,
}).strict();
export type OrgTrackMetadataBody = z.infer<typeof OrgTrackMetadataBodySchema>;


// ── Contracts and contract templates (LABEL-57) ─────────────────────────

const templateTypeEnum = z.enum(TEMPLATE_TYPE_IDS as [TemplateTypeId, ...TemplateTypeId[]]);
const partyRoleEnum = z.enum(PARTY_ROLES as unknown as [PartyRole, ...PartyRole[]]);

/** PUT /api/org/[orgId]/contract-templates/[type]: save the next version of the org's own template. */
export const OrgContractTemplateSaveBodySchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    clauses: z
      .array(
        z
          .object({
            id: z.string().trim().max(40).optional(),
            heading: z.string().trim().min(1).max(120),
            body: z.string().max(6000),
          })
          .strict(),
      )
      .min(1)
      .max(60),
  })
  .strict();
export type OrgContractTemplateSaveBody = z.infer<typeof OrgContractTemplateSaveBodySchema>;

const contractTerritories = z
  .array(z.string().regex(/^[A-Z]{2}$/, 'Use two-letter country codes (WW for worldwide)'))
  .min(1)
  .max(250)
  .refine((v) => new Set(v).size === v.length, 'List each territory once')
  .refine((v) => !v.includes('WW') || v.length === 1, 'WW means worldwide on its own')
  .nullable();

const contractParty = z.object({ party_id: z.string().uuid(), role: partyRoleEnum }).strict();
const contractFields = z.record(z.string().max(60), z.union([z.string().max(600), z.null()]));
const contractDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date like 2027-03-01').nullable();

const ContractFields = {
  title: z.string().trim().min(1).max(200),
  artist_contact_id: z.string().uuid().nullable(),
  track_id: z.string().uuid().nullable(),
  release_id: z.string().uuid().nullable(),
  effective_date: contractDate,
  term_months: z.number().int().min(1).max(1200).nullable(),
  territories: contractTerritories,
  fields: contractFields,
  parties: z.array(contractParty).max(20),
  internal_note: z.string().trim().max(2000).nullable(),
};

/** POST /api/org/[orgId]/contracts: a draft from a template (the org's latest version of the type, else the platform default). */
export const OrgContractCreateBodySchema = z
  .object({
    type: templateTypeEnum,
    /** `platform` forces the built-in wording even when the org has its own version. */
    source: z.enum(['org', 'platform']).optional(),
    title: ContractFields.title,
    artist_contact_id: ContractFields.artist_contact_id.optional(),
    track_id: ContractFields.track_id.optional(),
    release_id: ContractFields.release_id.optional(),
    effective_date: ContractFields.effective_date.optional(),
    term_months: ContractFields.term_months.optional(),
    territories: ContractFields.territories.optional(),
    fields: ContractFields.fields.optional(),
    parties: ContractFields.parties.optional(),
    internal_note: ContractFields.internal_note.optional(),
  })
  .strict();
export type OrgContractCreateBody = z.infer<typeof OrgContractCreateBodySchema>;

/** One clause of a contract's own wording (LABEL-58). Ids, lengths and merge keys are checked again by `cleanContractClauses`. */
const contractClause = z.object({
  id: z.string().trim().max(40).optional(),
  heading: z.string().max(400),
  body: z.string().max(20000),
});
const contractClauses = z.array(contractClause).min(1).max(60);

/** POST …/contracts/[contractId]/preview: the unsaved form, rendered by the server exactly as the PDF will say it. */
export const OrgContractPreviewBodySchema = z
  .object({
    title: ContractFields.title.optional(),
    artist_contact_id: ContractFields.artist_contact_id.optional(),
    track_id: ContractFields.track_id.optional(),
    release_id: ContractFields.release_id.optional(),
    effective_date: ContractFields.effective_date.optional(),
    term_months: ContractFields.term_months.optional(),
    territories: ContractFields.territories.optional(),
    fields: ContractFields.fields.optional(),
    parties: ContractFields.parties.optional(),
    clauses: contractClauses.optional(),
  })
  .strict();
export type OrgContractPreviewBody = z.infer<typeof OrgContractPreviewBodySchema>;

/** POST …/contracts/[contractId]/send: the version the sender reviewed; a newer one is refused. */
export const OrgContractSendBodySchema = z.object({ version: z.number().int().min(1) }).strict();

/**
 * LABEL-60 — signing. A drawn signature is a PNG data URL (parseDrawnSignature re-checks magic bytes and size);
 * `version` is the contract version the signer read, so a contract that moved on is a 409, not a signature on text
 * they did not see.
 */
const signatureName = z.string().min(2).max(200);
const signatureDrawing = z.string().max(400_000).optional();

/** POST /api/org/[orgId]/contracts/[contractId]/signing — a signed-in member signs for a party. */
export const OrgContractSignBodySchema = z
  .object({
    party_id: z.string().uuid(),
    version: z.number().int().min(1),
    /** The SHA-256 the signer's page showed (GET …/signing `documentSha256`): what they read is what is signed. */
    document_sha256: z.string().regex(/^[0-9a-f]{64}$/),
    name: signatureName,
    drawing: signatureDrawing,
  })
  .strict();

/** POST /api/sign/[token] — an external signer signs through their link (the party is the link's). */
export const PublicContractSignBodySchema = z
  .object({ version: z.number().int().min(1), document_sha256: z.string().regex(/^[0-9a-f]{64}$/), name: signatureName, drawing: signatureDrawing })
  .strict();

/** POST|DELETE …/signing/links — issue / rotate, or revoke, one party's signing link. */
export const OrgContractLinkBodySchema = z.object({ party_id: z.string().uuid() }).strict();

/** PUT …/signing/provider — the external e-signature address (https only; null clears it). */
export const OrgContractProviderBodySchema = z.object({ url: z.string().max(500).nullable() }).strict();

/** POST …/supersede — void a sent or signed contract and start its replacement draft. */
export const OrgContractSupersedeBodySchema = z.object({ reason: z.string().trim().max(500).optional() }).strict();

/** PATCH /api/org/[orgId]/contracts/[contractId]: edit a draft, or void the contract. */
export const OrgContractPatchBodySchema = z
  .object({
    clauses: contractClauses.optional(),
    /** The version the editor loaded; a different one on the server means someone else saved first (409). */
    base_version: z.number().int().min(1).optional(),
    title: ContractFields.title.optional(),
    artist_contact_id: ContractFields.artist_contact_id.optional(),
    track_id: ContractFields.track_id.optional(),
    release_id: ContractFields.release_id.optional(),
    effective_date: ContractFields.effective_date.optional(),
    term_months: ContractFields.term_months.optional(),
    territories: ContractFields.territories.optional(),
    fields: ContractFields.fields.optional(),
    parties: ContractFields.parties.optional(),
    internal_note: ContractFields.internal_note.optional(),
    status: z.literal('void').optional(),
    void_reason: z.string().trim().max(500).optional(),
  })
  .strict()
  .refine((b) => Object.keys(b).length > 0, { message: 'Nothing to update' })
  .refine((b) => !b.void_reason || b.status === 'void', { message: 'A reason goes with voiding' })
  .refine((b) => b.status !== 'void' || Object.keys(b).every((k) => k === 'status' || k === 'void_reason'), { message: 'Void a contract on its own' })
  .refine((b) => Object.keys(b).some((k) => k !== 'base_version'), { message: 'Nothing to update' });
export type OrgContractPatchBody = z.infer<typeof OrgContractPatchBodySchema>;

// ── Finance (LABEL-61) ──────────────────────────────────────────────────

/** A payee: a rights holder (`parties`) who is paid. The currency is an ISO-4217 code the money helpers know. */
export const OrgPayeeCreateBodySchema = z
  .object({
    party_id: z.string().uuid(),
    // The artist the writer expects the party to stand for (null = none). The database refuses the insert if the party says otherwise.
    artist_contact_id: z.string().uuid().nullable(),
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .refine((c) => isFinanceCurrency(c), 'Unknown currency')
      .default('USD'),
    // Free text for finance ("wire details on file"), never an account number: the route and the database refuse one.
    payment_reference: z.string().trim().min(1).max(200).optional(),
  })
  .strict();
export type OrgPayeeCreateBody = z.infer<typeof OrgPayeeCreateBodySchema>;

// ── Earnings import (LABEL-62) ──────────────────────────────────────────

const EarningsMappingSchema = z
  .object({
    amount: z.string().trim().min(1).max(120),
    isrc: z.string().trim().min(1).max(120).optional(),
    upc: z.string().trim().min(1).max(120).optional(),
    title: z.string().trim().min(1).max(120).optional(),
    store: z.string().trim().min(1).max(120).optional(),
    territory: z.string().trim().min(1).max(120).optional(),
    units: z.string().trim().min(1).max(120).optional(),
    currency: z.string().trim().min(1).max(120).optional(),
    period: z.string().trim().min(1).max(120).optional(),
  })
  .strict();

/**
 * The text fields that travel with the file in a multipart upload (the file itself is the exact bytes the
 * SHA-256 is taken over). Every value arrives as a string.
 */
export const OrgEarningsImportFieldsSchema = z
  .object({
    preset: z.enum(['auto', 'distrokid', 'tunecore', 'cdbaby', 'generic']).default('auto'),
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .refine((c) => isFinanceCurrency(c), 'Unknown currency')
      .optional(),
    income_class: z.enum(['master', 'publishing']).default('master'),
    period_id: z.string().uuid().optional(),
    round_fractional: z
      .enum(['true', 'false'])
      .default('false')
      .transform((v) => v === 'true'),
    // Generic mapper only: JSON of { amount, isrc?, upc?, … } naming header texts.
    mapping: z
      .string()
      .max(2000)
      .optional()
      .transform((v, ctx) => {
        if (v === undefined || v === '') return undefined;
        try {
          const parsed = EarningsMappingSchema.safeParse(JSON.parse(v));
          if (parsed.success) return parsed.data;
        } catch {
          /* fall through */
        }
        ctx.addIssue({ code: 'custom', message: 'The column mapping is not valid' });
        return z.NEVER;
      }),
  })
  .strict();
export type OrgEarningsImportFields = z.infer<typeof OrgEarningsImportFieldsSchema>;

/**
 * An amount sent by a client, in minor units: a whole number JSON can carry exactly (a number past 2^53 has
 * already been rounded by the parser, so it is refused — a 400, never silently a different amount) or a digit
 * string inside the signed 64-bit range of the database column.
 */
export const OrgMinorAmountSchema = z.union([
  z.number().int().safe(),
  z
    .string()
    .regex(/^-?\d{1,19}$/)
    .refine((v) => {
      if (!/^-?\d{1,19}$/.test(v)) return false;
      const n = BigInt(v);
      return n <= BigInt('9223372036854775807') && n >= -BigInt('9223372036854775807') - BigInt(1);
    }, 'Amount is outside the range of a 64-bit integer'),
]);


// ── Marketing plans (LABEL-65) ────────────────────────────────────────────

const MARKETING_DAY = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((v) => parseDay(v) !== null, 'Not a real calendar day');
const MARKETING_TITLE = z.string().trim().min(1).max(MARKETING_LIMITS.title);

/** POST …/marketing/items: one timeline milestone. */
export const MarketingItemCreateBodySchema = z.object({ phase: z.enum(MARKETING_PHASES), title: MARKETING_TITLE, due_on: MARKETING_DAY }).strict();
/** PATCH …/marketing/items/[itemId]: any of title, day, phase, done. */
export const MarketingItemPatchBodySchema = z
  .object({ phase: z.enum(MARKETING_PHASES), title: MARKETING_TITLE, due_on: MARKETING_DAY, done: z.boolean() })
  .partial()
  .strict()
  .refine((b) => Object.keys(b).length > 0, 'Name something to change');
/** PUT …/marketing/platform: tick or untick one step of the fixed checklist. */
export const MarketingStepBodySchema = z.object({ platform: z.enum(MARKETING_PLATFORMS), step: z.enum(MARKETING_PLATFORM_STEPS), done: z.boolean() }).strict();

/** Money is whole minor units in a known ISO currency, as a digit string so a double never touches it. */
const MARKETING_AMOUNT = z.string().regex(/^\d{1,15}$/, 'Whole minor units');
const MARKETING_CURRENCY = z.string().refine((v) => isFinanceCurrency(v), 'Unknown currency');
export const MarketingBudgetCreateBodySchema = z
  .object({
    label: z.string().trim().min(1).max(MARKETING_LIMITS.label),
    amount_minor: MARKETING_AMOUNT,
    currency: MARKETING_CURRENCY,
    status: z.enum(MARKETING_BUDGET_STATUSES).optional(),
    note: z.string().trim().min(1).max(MARKETING_LIMITS.budgetNote).nullable().optional(),
  })
  .strict();
export const MarketingBudgetPatchBodySchema = z
  .object({
    label: z.string().trim().min(1).max(MARKETING_LIMITS.label),
    amount_minor: MARKETING_AMOUNT,
    currency: MARKETING_CURRENCY,
    status: z.enum(MARKETING_BUDGET_STATUSES),
    note: z.string().trim().min(1).max(MARKETING_LIMITS.budgetNote).nullable(),
  })
  .partial()
  .strict()
  .refine((b) => Object.keys(b).length > 0, 'Name something to change');

/** POST …/marketing/assets: ask the artist for something. */
export const MarketingAssetCreateBodySchema = z
  .object({ kind: z.enum(MARKETING_ASSET_KINDS), note: z.string().trim().min(1).max(MARKETING_LIMITS.assetNote).nullable().optional() })
  .strict();
export const MarketingAssetPatchBodySchema = z.object({ status: z.enum(MARKETING_ASSET_STATUSES) }).strict();

/** PUT …/settings/marketing-plan (owner only). */
export const MarketingPlanRequiredBodySchema = z.object({ required: z.boolean() }).strict();

/** PUT …/settings/creative-gate (owner only, LABEL-68): switch the optional creative approval gate on or off. */
export const CreativeGateBodySchema = z.object({ enabled: z.boolean() }).strict();

// ── Statements and payment tracking (LABEL-63) ──────────────────────────

const FinanceDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date like 2026-09-30')
  .refine((d) => {
    const t = Date.parse(`${d}T00:00:00Z`);
    return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === d;
  }, 'That date does not exist');

/** A reporting period statements are made for. Open when made; closing is LABEL-64's. */
export const OrgFinancePeriodCreateBodySchema = z
  .object({ label: z.string().trim().min(1).max(80), starts_on: FinanceDateSchema, ends_on: FinanceDateSchema })
  .strict()
  .refine((b) => b.ends_on >= b.starts_on, { message: 'The period cannot end before it starts', path: ['ends_on'] });
export type OrgFinancePeriodCreateBody = z.infer<typeof OrgFinancePeriodCreateBodySchema>;

/** Make (or replace the draft of) the statement for one payee and one period. */
export const OrgStatementGenerateBodySchema = z.object({ payee_id: z.string().uuid(), period_id: z.string().uuid() }).strict();
export type OrgStatementGenerateBody = z.infer<typeof OrgStatementGenerateBodySchema>;

export const OrgStatementVoidBodySchema = z.object({ reason: z.string().trim().min(1).max(500).optional() }).strict();
export type OrgStatementVoidBody = z.infer<typeof OrgStatementVoidBodySchema>;

/** An advance paid to a payee (LABEL-64). Minor units as digits; the currency is the payee's. */
export const OrgAdvanceCreateBodySchema = z
  .object({
    payee_id: z.string().uuid(),
    kind: z.enum(['recoupable', 'non_recoupable']),
    amount_minor: z.string().regex(/^[1-9]\d{0,17}$/, 'Enter an amount above zero'),
    paid_on: FinanceDateSchema.optional(),
    note: z.string().trim().min(1).max(500).optional(),
  })
  .strict();
export type OrgAdvanceCreateBody = z.infer<typeof OrgAdvanceCreateBodySchema>;

/** Change an advance: any of kind / amount / date (only while nothing references it) and the note. null clears the date or the note. */
export const OrgAdvancePatchBodySchema = z
  .object({
    kind: z.enum(['recoupable', 'non_recoupable']).optional(),
    amount_minor: z.string().regex(/^[1-9]\d{0,17}$/, 'Enter an amount above zero').optional(),
    paid_on: FinanceDateSchema.nullable().optional(),
    note: z.string().trim().min(1).max(500).nullable().optional(),
  })
  .strict()
  .refine((b) => Object.keys(b).length > 0, { message: 'Nothing to change' });
export type OrgAdvancePatchBody = z.infer<typeof OrgAdvancePatchBodySchema>;

/** A payment somebody made elsewhere. The amount is minor units as digits (no float on the wire). A reference is never an account number. */
export const OrgPaymentCreateBodySchema = z
  .object({
    amount_minor: z.string().regex(/^[1-9]\d{0,17}$/, 'Enter an amount above zero'),
    paid_on: FinanceDateSchema,
    reference: z.string().trim().min(1).max(200).optional(),
  })
  .strict();
export type OrgPaymentCreateBody = z.infer<typeof OrgPaymentCreateBodySchema>;


// ── PR and press (LABEL-66) ───────────────────────────────────────────────

const PRESS_OPT_TEXT = (max: number) => z.string().trim().min(1).max(max).nullable();
const PRESS_HTTPS = z.string().trim().min(1).max(500).refine((v) => cleanHttpsUrl(v) !== null, 'Use a full https:// address');

/** PUT …/press: any of the kit's own fields; null clears one. The embargo is an ISO moment. */
export const PressKitPutBodySchema = z
  .object({
    headline: PRESS_OPT_TEXT(PRESS_LIMITS.headline),
    bio: PRESS_OPT_TEXT(PRESS_LIMITS.bio),
    pre_embargo_note: PRESS_OPT_TEXT(PRESS_LIMITS.note),
    embargo_at: z.string().datetime({ offset: true }).nullable(),
  })
  .partial()
  .strict()
  .refine((b) => Object.keys(b).length > 0, 'Name something to change');
export const PressLinkCreateBodySchema = z.object({ label: z.string().trim().min(1).max(PRESS_LIMITS.label), url: PRESS_HTTPS }).strict();
export const PressPhotoCreateBodySchema = z
  .object({ asset_id: z.string().uuid(), caption: PRESS_OPT_TEXT(PRESS_LIMITS.caption).optional(), pre_embargo: z.boolean().optional() })
  .strict();
export const PressPhotoPatchBodySchema = z
  .object({ caption: PRESS_OPT_TEXT(PRESS_LIMITS.caption), pre_embargo: z.boolean() })
  .partial()
  .strict()
  .refine((b) => Object.keys(b).length > 0, 'Name something to change');
/** POST …/press/shares: a labelled link, optionally expiring. */
export const PressShareCreateBodySchema = z
  .object({ label: z.string().trim().min(1).max(PRESS_LIMITS.label), expires_at: z.string().datetime({ offset: true }).nullable().optional() })
  .strict();
export const PressOutreachCreateBodySchema = z.object({ contact_id: z.string().uuid(), sent: z.boolean().optional() }).strict();
export const PressOutreachPatchBodySchema = z
  .object({ sent: z.boolean(), opened: z.boolean(), replied: z.boolean(), coverage_url: PRESS_HTTPS.nullable() })
  .partial()
  .strict()
  .refine((b) => Object.keys(b).length > 0, 'Name something to change');

// ── Track visualizers (U2C Studio x Beatstore, mig 206) ───────────────────

/** POST /api/tracks/[id]/visualizer/presign — a presigned PUT for the rendered MP4. */
export const VisualizerPresignBodySchema = z.object({
  size_bytes: z.number().int().positive().max(MAX_VISUALIZER_BYTES),
}).strict();
export type VisualizerPresignBody = z.infer<typeof VisualizerPresignBodySchema>;

/**
 * POST /api/tracks/[id]/visualizer (JSON) — register an upload this track's
 * presign issued. `upload_id` is the opaque nonce the presign returned; the
 * server rebuilds the storage key from it, so a client never names a key.
 */
export const VisualizerRegisterBodySchema = z.object({
  upload_id: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/),
  aspect: z.enum(VISUALIZER_ASPECTS),
  length_s: z.number().positive().max(MAX_VISUALIZER_SECONDS),
  stage: z.enum(VISUALIZER_STAGES).nullish(),
  look: z.enum(VISUALIZER_LOOKS).nullish(),
  source: z.enum(VISUALIZER_SOURCES).optional().default('studio-web'),
  cue_sheet: z.record(z.string(), z.unknown())
    .refine((v) => jsonByteSize(v) <= MAX_CUE_SHEET_BYTES, 'cue_sheet is too large')
    .nullish(),
}).strict();
export type VisualizerRegisterBody = z.infer<typeof VisualizerRegisterBodySchema>;

/** POST /api/settings/tokens — make a personal access token (shown once). */
export const ApiTokenCreateBodySchema = z.object({
  name: z.string().trim().min(1).max(80),
  scopes: z.array(z.enum(TOKEN_SCOPES)).min(1).max(TOKEN_SCOPES.length).optional(),
  /** Days until it stops working; omitted = never. */
  expires_in_days: z.number().int().min(1).max(365).nullish(),
}).strict();
export type ApiTokenCreateBody = z.infer<typeof ApiTokenCreateBodySchema>;

// ── DAW plugin (mig 209) ──────────────────────────────────────────────────
/** POST /api/plugin/link — start "Sign in with the store" from the plugin. */
export const PluginLinkStartBodySchema = z.object({
  client_name: z.string().max(200).optional(),
}).strict();
/** POST /api/plugin/link/poll — the plugin's secret device code. */
export const PluginLinkPollBodySchema = z.object({
  device_code: z.string().regex(/^u2cdev_[A-Za-z0-9_-]{43}$/),
}).strict();
/** POST /api/plugin/link/decide — the producer approves or denies a code (cookie only). */
export const PluginLinkDecideBodySchema = z.object({
  code: z.string().min(8).max(20),
  approve: z.boolean(),
}).strict();
/** POST /api/plugin/beats/presign — a beat bounce the plugin is about to upload. */
export const PluginBeatPresignBodySchema = z.object({
  file_name: z.string().min(3).max(200),
  size_bytes: z.number().int().positive(),
}).strict();
/**
 * POST /api/plugin/beats — register an uploaded bounce. `analysis` is what the
 * DAW knows (project tempo, key); validated per field like a browser's claim.
 */
export const PluginBeatRegisterBodySchema = z.object({
  upload_id: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/),
  file_name: z.string().min(3).max(200),
  title: z.string().max(200).nullish(),
  analysis: z.record(z.string(), z.unknown()).nullish(),
  replace_track_id: z.string().uuid().nullish(),
}).strict();

/** PATCH /api/tracks/[id]/visualizer/[vizId] — show or hide a video on the public store. */
export const VisualizerPatchBodySchema = z.object({
  is_public: z.boolean(),
}).strict();
export type VisualizerPatchBody = z.infer<typeof VisualizerPatchBodySchema>;

// ── Cloud render jobs (mig 208) ───────────────────────────────────────────
/** POST /api/tracks/[id]/visualizer/render — queue a cloud render of this beat. */
export const RenderJobCreateBodySchema = z.object({
  aspect: z.enum(VISUALIZER_ASPECTS),
  length_s: z.union([z.literal(15), z.literal(30), z.literal(60)]),
  look: z.enum(VISUALIZER_LOOKS).optional().default('exe'),
  stage: z.enum(VISUALIZER_STAGES).optional().default('nigredo'),
  title: z.string().trim().min(1).max(80).nullish(),
  /** Re-render the same edit: copy the cue sheet of one of THIS track's videos. */
  from_visualizer_id: z.string().uuid().nullish(),
}).strict();
export type RenderJobCreateBody = z.infer<typeof RenderJobCreateBodySchema>;

/** POST /api/addons/batch-render — one preset on many beats, one render job per beat (cookie only). */
export const BatchRenderBodySchema = z.object({
  track_ids: z.array(z.string().uuid()).min(1).max(50),
  aspect: z.enum(VISUALIZER_ASPECTS),
  length_s: z.union([z.literal(15), z.literal(30), z.literal(60)]),
  look: z.enum(VISUALIZER_LOOKS),
  stage: z.enum(VISUALIZER_STAGES),
}).strict();
export type BatchRenderBody = z.infer<typeof BatchRenderBodySchema>;

export { AddonPresetBodySchema, type AddonPresetBody } from '@/lib/addons/presets';

/** POST /api/render/jobs/[id]/complete — the worker's uploaded video. */
export const RenderJobCompleteBodySchema = z.object({ visualizer_id: z.string().uuid() }).strict();
/** POST /api/render/jobs/[id]/fail — why a render could not be made. */
export const RenderJobFailBodySchema = z.object({ error: z.string().trim().min(1).max(500) }).strict();


// ── CRM taxonomy (mig 213) ──────────────────────────────────────────────────
// Per-owner stages and roles. Value rules (key shape, colour palette, group)
// live in lib/crm/taxonomy.ts `normalizeRowInput`, the one copy the route and
// the tests share; these schemas only check the wire shape.
export const TaxonomyKindSchema = z.enum(['stage', 'role']);
/** PUT: create a custom value (no `key`, a `label`), or change one (a `key`). */
export const TaxonomyPutBodySchema = z.object({
  kind: TaxonomyKindSchema,
  key: z.string().trim().min(1).max(40).optional(),
  label: z.string().trim().min(1).max(40).optional(),
  color: z.string().max(12).nullable().optional(),
  hidden: z.boolean().optional(),
  role_group: z.string().max(12).nullable().optional(),
}).strict();
export type TaxonomyPutBody = z.infer<typeof TaxonomyPutBodySchema>;
/** PATCH: write a whole order down. */
export const TaxonomyOrderBodySchema = z.object({
  kind: TaxonomyKindSchema,
  order: z.array(z.string().trim().min(1).max(40)).min(1).max(80),
}).strict();
