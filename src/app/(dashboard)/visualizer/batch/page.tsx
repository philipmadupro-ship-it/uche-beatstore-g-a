import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { BatchVideoPage } from '@/components/addons/BatchVideoPage';

export const dynamic = 'force-dynamic';

export default function Page() {
  return (
    <DashboardLayout>
      <BatchVideoPage />
    </DashboardLayout>
  );
}
