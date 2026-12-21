"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useApi } from "@/lib/hooks";
import { buttonClassName, EmptyState, ErrorState, PageLoading } from "@/components/ui/Primitives";

interface SidebarInfo {
  current_activity_id: number | null;
}

export default function CurrentActivityPage() {
  const router = useRouter();
  const { data, loading, error, refetch } = useApi<SidebarInfo>("/api/v1/my/sidebar");

  useEffect(() => {
    if (data?.current_activity_id) {
      router.replace(`/trainee/activities/${data.current_activity_id}`);
    }
  }, [data, router]);

  if (error) {
    return <ErrorState message={error} onRetry={refetch} />;
  }

  if (loading || !data) {
    return <PageLoading label="Loading your current activity" />;
  }

  // No silent redirect to the Training Programme page: without an active
  // activity there is nothing to open, so say so and offer the programme.
  if (!data.current_activity_id) {
    return (
      <EmptyState
        icon="activity"
        title="No current activity"
        description="There is no pending activity to open right now. All assigned activities may already be complete."
        action={
          <Link href="/trainee/program" className={buttonClassName("secondary", "md")}>
            Open Training Programme
          </Link>
        }
      />
    );
  }

  return <PageLoading label="Opening activity details" />;
}
