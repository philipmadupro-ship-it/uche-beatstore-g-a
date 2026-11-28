import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { StudioAddon } from '@/components/addons/StudioAddon';
import { isUUID } from '@/lib/uuid';

export const dynamic = 'force-dynamic';

export default async function Page({ searchParams }: { searchParams: Promise<{ track?: string }> }) {
  const { track } = await searchParams;
  return (
    <DashboardLayout>
      <StudioAddon trackId={isUUID(track) ? track.toLowerCase() : null} />
    </DashboardLayout>
  );
}
