"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useApi } from "@/lib/hooks";
import { titleCase } from "@/lib/format";
import {
  Badge,
  buttonClassName,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  IconLink,
  PageHeader,
  PageLoading,
  ProgressBar,
  cn,
} from "@/components/ui/Primitives";

interface Module {
  id: number;
  code: string;
  title: string;
  description?: string | null;
  training_day?: number | null;
  activity_type?: string | null;
  activity_status: string;
  is_completed: boolean;
  steps_total?: number;
  steps_completed?: number;
  due_date?: string | null;
  process_owner?: { id: number; name: string } | null;
}

interface Phase {
  id: number;
  phase_number: number;
  programme_phase_number?: number | null;
  name: string;
  description?: string | null;
  start_day?: number | null;
  end_day?: number | null;
  completed_modules: number;
  is_completed: boolean;
  modules: Module[];
}

interface DaySummary {
  day: number;
  activities_total: number;
  activities_completed: number;
  is_complete: boolean;
  is_current: boolean;
  activity_ids: number[];
}

interface ProgramData {
  enrollment: {
    enrollment_number: string;
    status: string;
    programme?: {
      id: number;
      code: string;
      name: string;
      description?: string | null;
      total_training_days: number;
    } | null;
    curriculum_version?: { version_number: string; program?: { name: string; description?: string } };
    trainer?: { name: string } | null;
    supervisor?: { name: string } | null;
  };
  cohort: { day: number; days_total: number; programme?: string | null; phase?: string | null; mentor?: string | null; week: number; weeks_total: number };
  phases: Phase[];
  days: DaySummary[];
  current_day: number;
  progress: { progress: number; modules_completed: number; modules_total: number; current_phase?: string | null };
  summary: { activities_total: number; activities_completed: number; days_total: number; days_completed: number; phases_total: number };
}

type ModuleFilter = "all" | "active" | "completed" | "upcoming";

export default function TraineeProgramPage() {
  const { data, loading, error, refetch } = useApi<ProgramData>("/api/v1/my/program");
  const searchParams = useSearchParams();
  const search = (searchParams.get("search") ?? "").trim().toLowerCase();
  const [filter, setFilter] = useState<ModuleFilter>("all");
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [selectedPhase, setSelectedPhase] = useState<number | null>(null);

  const modules = useMemo(
    () =>
      (data?.phases ?? []).flatMap((phase) =>
        (Array.isArray(phase.modules) ? phase.modules : []).map((module) => ({ phase, module }))
      ),
    [data?.phases]
  );

  const filtered = useMemo(() => {
    return modules.filter(({ phase, module }) => {
      if (search) {
        const haystack = `${module.code} ${module.title} ${module.description ?? ""} ${phase.name}`.toLowerCase();
        if (!haystack.includes(search)) return false;
      }

      if (selectedDay !== null && module.training_day !== selectedDay) return false;
      if (selectedPhase !== null && phase.id !== selectedPhase) return false;

      if (filter === "active") return module.activity_status === "in_progress";
      if (filter === "completed") return module.is_completed;
      if (filter === "upcoming") return !module.is_completed && module.activity_status !== "in_progress";

      return true;
    });
  }, [modules, search, selectedDay, selectedPhase, filter]);

  const currentModule = modules.find(({ module }) => !module.is_completed)?.module;

  if (loading && !data) {
    return (
        <PageLoading label="Loading your training programme" />
    );
  }

  if (error && !data) {
    if (/no (active )?enrol?ment/i.test(error)) {
      return (
        <div className="space-y-5">
          <PageHeader
            title="Training Programme"
            description="Browse available onboarding programmes and apply to begin your onboarding."
          />
          <Card>
            <EmptyState icon="program"
              title="No active onboarding enrolment"
              description="You are not enrolled in an onboarding programme yet. Browse the available programmes and submit an application for review."
              action={
                <Link href="/programmes" className={buttonClassName()}>
                  Browse Programmes
                </Link>
              }
            />
          </Card>
        </div>
      );
    }

    return (
        <ErrorState message={error} onRetry={refetch} />
    );
  }

  if (!data) return null;

  return (
      <div className="space-y-5">
        <PageHeader
          title="Training Programme"
          description={`${data.enrollment.programme?.name ?? data.cohort.programme ?? data.enrollment.curriculum_version?.program?.name ?? "Onboarding"} · ${data.summary.activities_completed} of ${data.summary.activities_total} activities completed · Day ${data.cohort.day} of ${data.cohort.days_total}`}
          actions={
            currentModule ? (
              <Link href={`/trainee/activities/${currentModule.id}`} className={buttonClassName()}>
                Resume {currentModule.code}
              </Link>
            ) : undefined
          }
        />

        <section className="grid gap-4 rounded-lg border border-line bg-surface p-5 lg:grid-cols-[260px_minmax(0,1fr)]">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted">Overall Programme Progress</p>
            <p className="mt-2 font-display text-4xl font-semibold tabular-nums tracking-tight text-ink">{Math.round(data.progress.progress)}%</p>
            <p className="mt-1 text-xs text-muted">
              {data.summary.activities_completed} of {data.summary.activities_total} curriculum activities completed across {data.summary.phases_total} phases
            </p>
            <div className="mt-3">
              <ProgressBar value={data.progress.progress} />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-md bg-surface-low p-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Days complete</p>
                <p className="mt-0.5 font-semibold text-ink">{data.summary.days_completed} / {data.summary.days_total}</p>
              </div>
              <div className="rounded-md bg-surface-low p-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Weeks</p>
                <p className="mt-0.5 font-semibold text-ink">{data.cohort.week} / {data.cohort.weeks_total}</p>
              </div>
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {data.phases.map((phase) => {
              const startDay = phase.start_day ?? null;
              const endDay = phase.end_day ?? null;
              const isCurrentPhase = startDay !== null && endDay !== null && data.current_day >= startDay && data.current_day <= endDay;
              const status = phase.is_completed ? "completed" : isCurrentPhase || phase.completed_modules > 0 ? "in_progress" : "not_started";
              return (
                <button
                  key={phase.id}
                  type="button"
                  onClick={() => setSelectedPhase(selectedPhase === phase.id ? null : phase.id)}
                  aria-pressed={selectedPhase === phase.id}
                  className={cn(
                    "rounded-md border p-3 text-left transition-colors",
                    selectedPhase === phase.id
                      ? "ring-2 ring-brand border-brand bg-brand-soft/60"
                      : phase.is_completed
                        ? "border-success-border bg-success-soft/60 hover:border-success"
                        : isCurrentPhase || phase.completed_modules > 0
                          ? "border-brand/25 bg-brand-soft/50 hover:border-brand/60"
                          : "border-line bg-surface-low hover:border-line-strong"
                  )}
                >
                  <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-muted">Phase {phase.programme_phase_number ?? phase.phase_number}</p>
                  <p className="mt-1 line-clamp-2 text-[12px] font-semibold leading-4 text-ink">{phase.name}</p>
                  <p className="mt-1 text-[10px] text-muted">
                    {phase.start_day == null || phase.end_day == null
                      ? "Schedule pending"
                      : phase.start_day === phase.end_day
                        ? `Day ${phase.start_day}`
                        : `Days ${phase.start_day}–${phase.end_day}`}{" "}
                    · {(phase.modules ?? []).length > 0 ? `${phase.completed_modules} / ${(phase.modules ?? []).length} done` : "No activities"}
                  </p>
                  <span className="mt-2 inline-flex">
                    <Badge status={status}>{status === "completed" ? "Done" : status === "in_progress" ? "Active" : "Upcoming"}</Badge>
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <Card title="Programme Days" description="Select a day to inspect its assigned activities.">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7 xl:grid-cols-[repeat(13,minmax(0,1fr))]">
            {data.days.map((day) => (
              <button
                key={day.day}
                type="button"
                onClick={() => setSelectedDay(selectedDay === day.day ? null : day.day)}
                aria-pressed={selectedDay === day.day}
                className={cn(
                  "rounded-md border px-2 py-2 text-left transition-colors",
                  selectedDay === day.day
                    ? "border-brand bg-brand text-white"
                    : day.is_complete
                      ? "border-success-border bg-success-soft text-success"
                      : day.is_current
                        ? "border-brand/40 bg-brand-soft text-brand-dark"
                        : "border-line bg-surface text-ink-soft hover:bg-surface-low"
                )}
              >
                <p className="text-[10px] font-bold uppercase tracking-wide opacity-80">Day {day.day}</p>
                <p className="mt-0.5 text-[11px] font-semibold tabular-nums">{day.activities_completed}/{day.activities_total} done</p>
              </button>
            ))}
          </div>
        </Card>

        <Card
          title="Programme Modules"
          description="Select a module to inspect its required field activities, briefings and mentor sign-offs."
          actions={
            <div className="flex flex-wrap gap-1 rounded-md border border-line bg-surface-low p-0.5" role="tablist" aria-label="Module filter">
              {([
                ["all", "All Modules"],
                ["active", "Active"],
                ["completed", "Completed"],
                ["upcoming", "Upcoming"],
              ] as const).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={filter === value}
                  onClick={() => setFilter(value)}
                  className={cn(
                    "rounded px-2.5 py-1 text-[11px] font-medium transition-colors",
                    filter === value ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          }
        >
          {selectedDay !== null || selectedPhase !== null ? (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md bg-surface-low px-3 py-2 text-xs text-muted">
              <span>
                Filtering by{" "}
                {[
                  selectedPhase !== null ? data.phases.find((p) => p.id === selectedPhase)?.name ?? `Phase` : null,
                  selectedDay !== null ? `Day ${selectedDay}` : null,
                ].filter(Boolean).join(" · ")}
              </span>
              <button
                type="button"
                onClick={() => { setSelectedDay(null); setSelectedPhase(null); }}
                className="font-semibold text-brand-dark hover:underline"
              >
                Clear filters
              </button>
            </div>
          ) : null}

          {filtered.length === 0 ? (
            <EmptyState icon="activity" title="No modules match this view" description="Try a different filter or clear the search." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-[10px] font-bold uppercase tracking-[0.08em] text-muted">
                    <th className="pb-2.5 pr-3 font-bold">Module</th>
                    <th className="pb-2.5 pr-3 font-bold">Schedule</th>
                    <th className="pb-2.5 pr-3 font-bold">Activities</th>
                    <th className="pb-2.5 pr-3 font-bold">Status</th>
                    <th className="pb-2.5 text-right font-bold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filtered.map(({ phase, module }) => {
                    const stepsTotal = module.steps_total ?? 0;
                    const stepsDone = module.steps_completed ?? (module.is_completed ? stepsTotal : 0);
                    const action = module.is_completed ? "Review" : module.activity_status === "in_progress" ? "Resume" : "Open";

                    return (
                      <tr key={module.id} className="transition-colors hover:bg-surface-low/60">
                        <td className="py-3 pr-3">
                          <Link
                            href={`/trainee/activities/${module.id}`}
                            className="group block focus:outline-none focus:underline"
                          >
                            <p className="font-medium text-ink group-hover:text-brand-dark">
                              <span className="font-mono text-[11px] text-muted">{module.code}</span> — {module.title}
                            </p>
                            <p className="mt-0.5 text-xs text-muted">{phase.name}</p>
                          </Link>
                        </td>
                        <td className="py-3 pr-3 text-xs text-ink-soft">
                          {module.training_day ? `Day ${module.training_day}` : "—"}
                          {module.process_owner?.name ? <span className="mt-0.5 block text-[11px] text-muted">{module.process_owner.name}</span> : null}
                        </td>
                        <td className="py-3 pr-3 text-xs tabular-nums text-ink-soft">
                          {stepsTotal > 0 ? `${stepsDone} / ${stepsTotal}` : module.is_completed ? "Complete" : "—"}
                        </td>
                        <td className="py-3 pr-3">
                          <Badge status={module.is_completed ? "completed" : module.activity_status === "in_progress" ? "in_progress" : "not_started"}>
                            {module.is_completed ? "Completed" : module.activity_status === "in_progress" ? "In Progress" : module.activity_status === "not_started" ? "Upcoming" : titleCase(module.activity_status)}
                          </Badge>
                        </td>
                        <td className="py-3 text-right">
                          <IconLink href={`/trainee/activities/${module.id}`} label={`${action} activity ${module.code}`} className="ml-auto">
                            <Icon name="view" className="h-4 w-4" />
                          </IconLink>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
  );
}
