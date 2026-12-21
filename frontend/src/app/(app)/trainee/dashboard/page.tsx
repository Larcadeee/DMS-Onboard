"use client";

import Link from "next/link";
import { useApi } from "@/lib/hooks";
import { formatDate } from "@/lib/format";
import {
  buttonClassName,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  PageHeader,
  PageLoading,
  PageShell,
  SplitLayout,
} from "@/components/ui/Primitives";
import { CurrentModuleCard } from "@/components/modules/trainee-dashboard/CurrentModuleCard";
import { TaskQueue } from "@/components/modules/trainee-dashboard/TaskQueue";
import { TodayJournalCard } from "@/components/modules/trainee-dashboard/TodayJournalCard";
import { EvaluationCard } from "@/components/modules/trainee-dashboard/EvaluationCard";
import type { TraineeDashboardData } from "@/components/modules/trainee-dashboard/types";

export default function TraineeDashboardPage() {
  const { data, loading, error, refetch } = useApi<TraineeDashboardData>("/api/v1/my/dashboard");

  if (loading && !data) {
    return (
      <PageShell>
        <PageLoading label="Loading dashboard" />
      </PageShell>
    );
  }

  if (error && !data) {
    if (/no (active )?enrol?ment/i.test(error)) {
      return (
        <PageShell>
          <PageHeader
            title="Welcome to Onboarding"
            description="Browse the available onboarding programmes and apply to get started."
          />
          <Card>
            <EmptyState icon="dashboard"
              title="No active onboarding enrolment"
              description="Once your application is approved by an administrator or supervisor, your onboarding programme and daily workflow will appear here."
              action={
                <Link href="/programmes" className={buttonClassName()}>
                  Browse Programmes
                </Link>
              }
            />
          </Card>
        </PageShell>
      );
    }

    return (
      <PageShell>
        <ErrorState message={error} onRetry={refetch} />
      </PageShell>
    );
  }

  if (!data) return null;

  const day = data.cohort.day ?? 1;
  const daysTotal = data.cohort.days_total ?? day;
  const week = Math.ceil(day / 5);
  const weeksTotal = Math.max(1, Math.ceil(daysTotal / 5));

  return (
    <PageShell>
      <PageHeader
        title={`Welcome back, ${data.trainee.name}`}
        description={[
          data.cohort.programme ?? "Training programme",
          `Week ${week} of ${weeksTotal}`,
          formatDate(new Date().toISOString()),
        ].join(" · ")}
        actions={
          <>
            <Link href="/trainee/program" className={buttonClassName("secondary")}>
              View Programme
            </Link>
            <Link href="/trainee/journals" className={buttonClassName("primary")}>
              <Icon name="journal" className="h-4 w-4" />
              Write Today&apos;s Entry
            </Link>
          </>
        }
      />

      <SplitLayout
        sidebar={
          <>
            <TodayJournalCard data={data} />
            <EvaluationCard data={data} />
          </>
        }
      >
        <CurrentModuleCard data={data} />
        <TaskQueue tasks={data.task_queue} />
      </SplitLayout>
    </PageShell>
  );
}
