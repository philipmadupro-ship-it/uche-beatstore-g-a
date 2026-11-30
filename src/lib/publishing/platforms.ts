/**
 * The social platforms a beat can be published to. Pure and browser-safe: the
 * settings card, the publish form and the server routes all read this list.
 *
 * Adding a platform = one entry here (status `available`), an adapter beside
 * `youtube.ts` that implements `PlatformAdapter` (publish-run.ts), the
 * platform added to migration 211's `platform` CHECKs, and its connect /
 * callback routes. TikTok and Instagram Reels are listed as `planned` so the
 * product can say what is coming without offering a button that does nothing.
 */

export const SOCIAL_PLATFORMS = ['youtube'] as const;
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];

export type VideoShape = '16:9' | '9:16';

export interface PlatformInfo {
  id: string;
  name: string;
  status: 'available' | 'planned';
  /** Which rendered videos it takes, best first. */
  aspects: VideoShape[];
  /** One sentence for the settings card. */
  blurb: string;
}

export const PLATFORM_INFO: PlatformInfo[] = [
  {
    id: 'youtube',
    name: 'YouTube',
    status: 'available',
    aspects: ['16:9', '9:16'],
    blurb: 'Upload a beat video to your channel with the store title, description, tags and a link to buy.',
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    status: 'planned',
    aspects: ['9:16'],
    blurb: 'Vertical beat videos. Coming later.',
  },
  {
    id: 'instagram',
    name: 'Instagram Reels',
    status: 'planned',
    aspects: ['9:16'],
    blurb: 'Vertical beat videos as Reels. Coming later.',
  },
];

export const isSocialPlatform = (v: unknown): v is SocialPlatform =>
  typeof v === 'string' && (SOCIAL_PLATFORMS as readonly string[]).includes(v);

export const platformName = (p: SocialPlatform): string =>
  PLATFORM_INFO.find((x) => x.id === p)?.name ?? p;

export const PRIVACY_OPTIONS = ['private', 'unlisted', 'public'] as const;
export type Privacy = (typeof PRIVACY_OPTIONS)[number];

export const PRIVACY_LABELS: Record<Privacy, string> = {
  private: 'Private',
  unlisted: 'Unlisted',
  public: 'Public',
};

export const PUBLICATION_STATUSES = ['queued', 'uploading', 'published', 'failed', 'canceled'] as const;
export type PublicationStatus = (typeof PUBLICATION_STATUSES)[number];

/** A publication that a driver may still pick up. */
export const isOpenStatus = (s: PublicationStatus): boolean => s === 'queued' || s === 'uploading';
