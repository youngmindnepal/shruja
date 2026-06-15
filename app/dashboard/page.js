// app/dashboard/page.js
'use client';

import { useGraphQL } from '@/hooks/useGraphQL';
import { GET_DASHBOARD } from '@/lib/graphql/operations';
import DashboardHome from '@/components/dashboard/DashboardHome';

export default function DashboardPage() {
  const { data, error, loading } = useGraphQL(GET_DASHBOARD);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <p className="text-red-500">Failed to load dashboard</p>
      </div>
    );
  }

  if (!data?.dashboard) return null;

  return <DashboardHome dashboard={data.dashboard} />;
}
