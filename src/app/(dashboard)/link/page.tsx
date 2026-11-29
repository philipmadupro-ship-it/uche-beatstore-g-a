import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { PluginLinkApproval } from '@/components/plugin/PluginLinkApproval';

export const dynamic = 'force-dynamic';

/** /link?code=ABCD-EFGH — approve "Sign in with the store" from the DAW plugin. */
export default async function LinkPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code } = await searchParams;
  return (
    <DashboardLayout>
      <PluginLinkApproval initialCode={typeof code === 'string' ? code : ''} />
    </DashboardLayout>
  );
}
