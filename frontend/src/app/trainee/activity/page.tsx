"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { useApi } from "@/lib/hooks";
import { ErrorState, PageLoading } from "@/components/ui/Primitives";

interface SidebarInfo {
  current_activity_id: number | null;
}

export default function CurrentActivityPage() {
  const router = useRouter();
  const { data, loading, error, refetch } = useApi<SidebarInfo>("/api/v1/my/sidebar");

  useEffect(() => {
    if (!data) return;
    router.replace(data.current_activity_id ? `/trainee/activities/${data.current_activity_id}` : "/trainee/program");
  }, [data, router]);

  return (
    <DashboardLayout>
      {error ? <ErrorState message={error} onRetry={refetch} /> : <PageLoading label="Opening your current activity" />}
      {loading ? null : (
        <p className="mt-3 text-center text-xs text-muted">
          {data?.current_activity_id ? "Opening activity details..." : "All activities are complete. Opening your programme..."}
        </p>
      )}
    </DashboardLayout>
  );
}
