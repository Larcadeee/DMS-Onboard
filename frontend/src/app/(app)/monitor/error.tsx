"use client";

import { useEffect } from "react";
import { Button, Card, ErrorState, Icon, PageHeader, PageShell } from "@/components/ui/Primitives";
import { useRouter } from "next/navigation";

export default function MonitorError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();

  useEffect(() => {
    console.error("Monitor page error:", error);
  }, [error]);

  return (
    <PageShell>
      <PageHeader
        title="Unable to Load Monitor"
        description="Something went wrong while loading the onboarding progress monitor."
        breadcrumb="Training Management"
      />
      <Card className="mt-4 max-w-xl">
        <ErrorState
          message={error.message || "An unexpected error occurred."}
          onRetry={reset}
        />
        <div className="mt-4 flex gap-2">
          <Button variant="secondary" onClick={() => router.push("/dashboard")}>
            <Icon name="back" className="h-4 w-4" />
            Back to Dashboard
          </Button>
          <Button onClick={reset}>
            <Icon name="refresh" className="h-4 w-4" />
            Try Again
          </Button>
        </div>
      </Card>
    </PageShell>
  );
}