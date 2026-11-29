import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { AddonsPage } from '@/components/addons/AddonsPage';

export const dynamic = 'force-dynamic';

export default function Page() {
  return (
    <DashboardLayout>
      <AddonsPage />
    </DashboardLayout>
  );
}
