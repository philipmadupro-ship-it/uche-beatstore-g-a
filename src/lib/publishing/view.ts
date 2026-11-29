/**
 * The JSON a browser gets for a connected account and a publication. Built
 * field by field: the refresh token and the resumable upload URL are bearer
 * credentials and never leave the server.
 */
import type { Privacy, PublicationStatus, SocialPlatform } from './platforms';

export const ACCOUNT_VIEW_COLUMNS = 'id, platform, external_id, display_name, avatar_url, status, connected_at';

export interface AccountRow {
  id: string;
  platform: SocialPlatform;
  external_id: string;
  display_name: string;
  avatar_url: string | null;
  status: 'active' | 'needs_reconnect';
  connected_at: string;
}

export interface AccountView {
  id: string;
  platform: SocialPlatform;
  channelId: string;
  name: string;
  avatarUrl: string | null;
  needsReconnect: boolean;
  connectedAt: string;
}

export function toAccountView(r: AccountRow): AccountView {
  return {
    id: r.id,
    platform: r.platform,
    channelId: r.external_id,
    name: r.display_name,
    avatarUrl: r.avatar_url,
    needsReconnect: r.status === 'needs_reconnect',
    connectedAt: r.connected_at,
  };
}

export const PUBLICATION_VIEW_COLUMNS =
  'id, track_id, visualizer_id, platform, status, title, privacy, publish_at, bytes_total, bytes_sent, external_id, external_url, error, attempts, published_at, created_at, updated_at';

export interface PublicationViewRow {
  id: string;
  track_id: string;
  visualizer_id: string | null;
  platform: SocialPlatform;
  status: PublicationStatus;
  title: string;
  privacy: Privacy;
  publish_at: string | null;
  bytes_total: number | string | null;
  bytes_sent: number | string;
  external_id: string | null;
  external_url: string | null;
  error: string | null;
  attempts: number;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PublicationView {
  id: string;
  trackId: string;
  visualizerId: string | null;
  platform: SocialPlatform;
  status: PublicationStatus;
  title: string;
  privacy: Privacy;
  publishAt: string | null;
  /** 0–100, null before the upload started. */
  progress: number | null;
  url: string | null;
  error: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export function toPublicationView(r: PublicationViewRow): PublicationView {
  const total = r.bytes_total == null ? null : Number(r.bytes_total);
  const sent = Number(r.bytes_sent) || 0;
  return {
    id: r.id,
    trackId: r.track_id,
    visualizerId: r.visualizer_id,
    platform: r.platform,
    status: r.status,
    title: r.title,
    privacy: r.privacy,
    publishAt: r.publish_at,
    progress: total && total > 0 ? Math.min(100, Math.floor((sent / total) * 100)) : null,
    url: r.status === 'published' && r.external_url?.startsWith('https://') ? r.external_url : null,
    error: r.status === 'published' ? null : r.error,
    publishedAt: r.published_at,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}
