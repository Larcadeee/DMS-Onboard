import { LoadingSkeleton, PageHeader, PageShell } from "@/components/ui/Primitives";

export default function OnboardingLoading() {
  return (
    <PageShell>
      <PageHeader
        title="My Onboarding Programme"
        description="Loading your 13-day schedule..."
        breadcrumb="Onboarding"
      />
      <div className="mt-4">
        <LoadingSkeleton rows={8} />
      </div>
    </PageShell>
  );
}