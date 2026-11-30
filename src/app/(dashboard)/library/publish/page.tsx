import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { PublishPage } from '@/components/addons/PublishPage';
import { isUUID } from '@/lib/uuid';

export const dynamic = 'force-dynamic';

export default async function Page({ searchParams }: { searchParams: Promise<{ track?: string }> }) {
  const { track } = await searchParams;
  if (track && !isUUID(track)) notFound();
  return (
    <DashboardLayout>
      {track ? <PublishPage trackId={track.toLowerCase()} /> : (
        <div className="mx-auto max-w-3xl space-y-6 px-6 py-8">
          <PageHeader title="Publish to YouTube" description="Publishing starts from a beat." />
          <p className="text-sm leading-relaxed text-white/60">
            In the <Link href="/library" className="underline">Library</Link>, open a beat&apos;s ⋯ menu and choose
            <span className="text-white/80"> Publish to YouTube</span>. Connect your channel first in
            {' '}<Link href="/settings#connected-accounts" className="underline">Settings → Connected accounts</Link>.
          </p>
        </div>
      )}
    </DashboardLayout>
  );
}
