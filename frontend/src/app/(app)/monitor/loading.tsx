import { LoadingSkeleton, PageHeader, PageShell } from "@/components/ui/Primitives";

export default function MonitorLoading() {
  return (
    <PageShell>
      <PageHeader
        title="Onboarding Progress Monitor"
        description="Loading trainee progress..."
        breadcrumb="Training Management"
      />
      <div className="mt-4">
        <LoadingSkeleton rows={6} />
      </div>
    </PageShell>
  );
}