import { notFound, redirect } from 'next/navigation';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { AddonHost } from '@/components/addons/AddonHost';
import { addonHref } from '@/lib/addons/manifest';
import { getAddon } from '@/lib/addons/registry';
import { isUUID } from '@/lib/uuid';

export const dynamic = 'force-dynamic';

/** Short names people (and the first version of this page) use. */
const ALIASES: Record<string, string> = { studio: 'u2c-studio', covers: 'cover-art' };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ track?: string }> }) {
  const { id } = await params;
  const { track } = await searchParams;
  const trackId = isUUID(track) ? track.toLowerCase() : null;
  const canonical = ALIASES[id];
  if (canonical) redirect(addonHref(getAddon(canonical)!, trackId));
  const manifest = getAddon(id);
  if (!manifest) notFound();
  // A native add-on is a dashboard page of its own: this route only hands over.
  if (manifest.kind === 'native') redirect(addonHref(manifest, trackId));
  return (
    <DashboardLayout>
      <AddonHost manifest={manifest} trackId={trackId} />
    </DashboardLayout>
  );
}
