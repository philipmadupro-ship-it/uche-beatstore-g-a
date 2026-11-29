import { notFound } from 'next/navigation';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { StemsPackPage } from '@/components/addons/StemsPackPage';
import { isUUID } from '@/lib/uuid';

export const dynamic = 'force-dynamic';

export default async function Page({ searchParams }: { searchParams: Promise<{ track?: string }> }) {
  const { track } = await searchParams;
  if (!track || !isUUID(track)) notFound();
  return (
    <DashboardLayout>
      <StemsPackPage trackId={track.toLowerCase()} />
    </DashboardLayout>
  );
}
