import { notFound } from 'next/navigation';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { VisualizerWorkspace } from '@/components/visualizer/VisualizerWorkspace';
import { isUUID } from '@/lib/uuid';

export const dynamic = 'force-dynamic';

export default async function VisualizerPage({ params }: { params: Promise<{ trackId: string }> }) {
  const { trackId } = await params;
  if (!isUUID(trackId)) notFound();
  return (
    <DashboardLayout>
      <VisualizerWorkspace trackId={trackId} />
    </DashboardLayout>
  );
}
