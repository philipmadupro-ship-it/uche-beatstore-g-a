import { notFound } from 'next/navigation';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { PromoPackPage } from '@/components/addons/PromoPackPage';
import { isUUID } from '@/lib/uuid';

export const dynamic = 'force-dynamic';

export default async function Page({ searchParams }: { searchParams: Promise<{ track?: string }> }) {
  const { track } = await searchParams;
  if (!track || !isUUID(track)) notFound();
  return (
    <DashboardLayout>
      <PromoPackPage trackId={track.toLowerCase()} />
    </DashboardLayout>
  );
}
