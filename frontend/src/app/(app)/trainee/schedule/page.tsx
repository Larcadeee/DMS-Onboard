"use client";

import Link from "next/link";
import { useApi } from "@/lib/hooks";
import { formatDate, titleCase } from "@/lib/format";
import {
  Badge,
  buttonClassName,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  PageLoading,
  ProgressBar,
  StatCard,
} from "@/components/ui/Primitives";

interface ScheduleActivity {
  id: number;
  code: string;
  title: string;
  description?: string | null;
  duration_hours?: number | string | null;
  activity_type?: string | null;
  location?: string | null;
  resource_link?: string | null;
  status: string;
  completion_percent: number;
  is_required: boolean;
  is_locked: boolean;
  is_overdue: boolean;
  completed_at?: string | null;
  materials: Array<{ id: number; title: string; document_type: string; status: string }>;
  phase?: string | null;
}

interface ScheduleDay {
  day: number;
  date: string;
  day_name: string;
  is_training_day: boolean;
  activities: ScheduleActivity[];
  activities_total: number;
  activities_completed: number;
  required_completed: number;
  required_total: number;
  is_complete: boolean;
  is_current: boolean;
  is_locked: boolean;
  is_overdue: boolean;
  journal: {
    status: string;
    is_required: boolean;
    is_complete: boolean;
    is_overdue: boolean;
    submitted_at?: string | null;
  };
}

interface ScheduleResponse {
  enrollment: {
    id: number;
    enrollment_number: string;
    status: string;
    enrolled_at?: string | null;
    started_at?: string | null;
    completed_at?: string | null;
  };
  schedule: {
    programme: { id: number; name: string; code: string; total_training_days: number };
    enrollment: {
      id: number;
      enrollment_number: string;
      status: string;
      started_at?: string | null;
      expected_completion_date?: string | null;
      original_expected_completion_date?: string | null;
    };
    current_day: number;
    current_phase: { id: number; phase_number: number; name: string; progress_status: string } | null;
    schedule: ScheduleDay[];
    summary: {
      total_days: number;
      days_completed: number;
      days_overdue: number;
      overall_progress: number;
    };
  };
}

export default function TraineeSchedulePage() {
  const { data, loading, error, refetch } = useApi<ScheduleResponse>("/api/v1/my/schedule");

  const noEnrollment = Boolean(error) && /no (active )?enrol?ment/i.test(error);
  const schedule = data?.schedule ?? null;

  const phases = schedule
    ? Array.from(
        schedule.schedule
          .flatMap((day) => day.activities)
          .reduce((map, activity) => {
            const name = activity.phase ?? "Unassigned phase";
            const current = map.get(name) ?? { name, total: 0, completed: 0 };
            current.total += 1;
            if (activity.status === "completed") current.completed += 1;
            map.set(name, current);
            return map;
          }, new Map<string, { name: string; total: number; completed: number }>())
          .values()
      )
    : [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="My Training Schedule"
        description="Your assigned onboarding programme, phases and daily activities."
        breadcrumb="My Onboarding"
      />

      {loading && !data && <PageLoading label="Loading your schedule" />}

      {noEnrollment && (
        <Card>
          <EmptyState
            icon="schedule"
            title="No active onboarding enrolment"
            description="Once your programme application is approved, your schedule and activities will appear here."
            action={
              <Link href="/programmes" className={buttonClassName("secondary", "md")}>
                Browse Programmes
              </Link>
            }
          />
        </Card>
      )}

      {error && !noEnrollment && <ErrorState message={error} onRetry={refetch} />}

      {schedule && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard title="Overall Progress" value={`${schedule.summary.overall_progress}%`} tone="accent" />
            <StatCard title="Days Completed" value={`${schedule.summary.days_completed} / ${schedule.summary.total_days}`} />
            <StatCard title="Current Phase" value={schedule.current_phase?.name ?? "Not started"} />
            <StatCard title="Expected Completion" value={formatDate(schedule.enrollment.expected_completion_date)} tone="default" />
          </div>

          <Card title={schedule.programme.name} description={`${schedule.programme.code} · ${schedule.programme.total_training_days} training days · ${titleCase(schedule.enrollment.status)}`}>
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <p className="text-ink-soft">
                  Current day <span className="font-semibold text-ink">Day {schedule.current_day}</span>
                  {schedule.current_phase ? ` · Phase ${schedule.current_phase.phase_number}: ${schedule.current_phase.name}` : ""}
                </p>
                <Badge status={schedule.summary.days_overdue > 0 ? "danger" : "active"}>
                  {schedule.summary.days_overdue > 0
                    ? `${schedule.summary.days_overdue} overdue`
                    : "On schedule"}
                </Badge>
              </div>
              <ProgressBar value={schedule.summary.overall_progress} />
              <p className="text-xs text-muted">
                Enrolment {schedule.enrollment.enrollment_number} · started {formatDate(schedule.enrollment.started_at)}
              </p>
            </div>
          </Card>

          {phases.length > 0 && (
            <Card title="Programme Phases" description="Phases covered by your scheduled activities.">
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {phases.map((phase) => (
                  <div key={phase.name} className="rounded-lg border border-line bg-surface-low p-3">
                    <p className="text-sm font-medium text-ink">{phase.name}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      {phase.completed} / {phase.total} activities completed
                    </p>
                    <div className="mt-2">
                      <ProgressBar value={phase.total > 0 ? Math.round((phase.completed / phase.total) * 100) : 0} />
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          <div className="space-y-3">
            {schedule.schedule.length === 0 ? (
              <Card>
                <EmptyState
                  icon="schedule"
                  title="No scheduled activities yet"
                  description="Your programme schedule will appear here once activities are assigned to training days."
                />
              </Card>
            ) : (
              schedule.schedule.map((day) => (
                <Card
                  key={day.day}
                  className={day.is_current ? "ring-2 ring-brand" : undefined}
                  title={`Day ${day.day} · ${day.day_name}, ${formatDate(day.date)}`}
                  description={`${day.activities_completed} / ${day.activities_total} activities completed${day.required_total > 0 ? ` · ${day.required_completed} / ${day.required_total} required` : ""}`}
                  actions={
                    <div className="flex flex-wrap items-center gap-1.5">
                      {!day.is_training_day && <Badge status="pending">Non-training day</Badge>}
                      {day.is_current && <Badge status="info">Current</Badge>}
                      {day.is_complete && <Badge status="completed">Complete</Badge>}
                      {day.is_overdue && <Badge status="danger">Overdue</Badge>}
                      {day.is_locked && <Badge status="pending">Locked</Badge>}
                      <Badge status={day.journal.is_complete ? "active" : day.journal.is_overdue ? "danger" : "pending"}>
                        Journal: {day.journal.is_complete ? "Submitted" : titleCase(day.journal.status)}
                      </Badge>
                    </div>
                  }
                >
                  {day.activities.length === 0 ? (
                    <p className="text-sm text-muted">No activities scheduled for this day.</p>
                  ) : (
                    <ul className="space-y-2">
                      {day.activities.map((activity) => (
                        <li
                          key={activity.id}
                          className={`rounded-lg border p-3 ${activity.status === "completed" ? "border-success-border bg-success-soft/30" : activity.is_overdue ? "border-danger-border bg-danger-soft/30" : activity.is_locked ? "opacity-70" : "border-line"}`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-ink">
                                <span className="font-mono text-[11px] text-muted">{activity.code}</span> · {activity.title}
                              </p>
                              <p className="mt-0.5 text-xs text-muted">
                                {[
                                  activity.phase,
                                  titleCase(activity.activity_type ?? undefined),
                                  activity.duration_hours != null ? `${Number(activity.duration_hours)}h` : null,
                                  activity.location,
                                  activity.is_required ? "Required" : "Optional",
                                ].filter(Boolean).join(" · ")}
                              </p>
                              {activity.description && <p className="mt-1 text-xs text-ink-soft">{activity.description}</p>}
                              {(activity.materials?.length ?? 0) > 0 && (
                                <p className="mt-1 text-xs text-muted">
                                  Materials: {activity.materials.map((material) => material.title).join(", ")}
                                </p>
                              )}
                            </div>
                            <div className="flex shrink-0 flex-col items-end gap-1">
                              <Badge status={activity.status === "completed" ? "completed" : activity.status}>
                                {titleCase(activity.status)}
                              </Badge>
                              {activity.is_overdue && <Badge status="danger">Overdue</Badge>}
                              {activity.is_locked && <Badge status="pending">Locked</Badge>}
                            </div>
                          </div>
                          {activity.status !== "completed" && activity.completion_percent > 0 && (
                            <div className="mt-2">
                              <ProgressBar value={activity.completion_percent} />
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}
