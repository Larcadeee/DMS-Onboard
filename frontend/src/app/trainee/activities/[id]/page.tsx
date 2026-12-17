"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { api } from "@/lib/api/client";
import { useApi } from "@/lib/hooks";
import { useToast } from "@/components/ui/Toast";
import { formatDate, titleCase } from "@/lib/format";
import { Badge, Card, ErrorState, PageLoading, ProgressBar, cn } from "@/components/ui/Primitives";

interface Step {
  index: number;
  title: string;
  description?: string | null;
  completed: boolean;
}

interface Material {
  id: number;
  title: string;
  original_filename?: string | null;
  mime_type?: string | null;
  document_type?: string | null;
}

interface Assessment {
  id: number;
  title: string;
  assessment_type: string;
  passing_score?: number | null;
  total_points?: number | null;
}

interface ActivityData {
  activity: {
    id: number;
    code: string;
    title: string;
    description?: string | null;
    learning_objectives?: string[] | null;
    activity_type?: string | null;
    location?: string | null;
    verification_method?: string | null;
    due_date?: string | null;
    estimated_minutes?: number | null;
    remarks?: string | null;
    materials?: Material[];
    competencies?: Array<{ id: number; code: string; name: string }>;
    assessments?: Assessment[];
  };
  assignment: { id: number; status: string; checklist?: boolean[] | null; started_at?: string | null; completed_at?: string | null; remarks?: string | null };
  steps: Step[];
  attempts: Array<{ id: number; assessment_id: number; status: string; score?: number | null; attempt_number: number }>;
  programme: { day: number; days_total: number; phase_number?: number | null; phase_name?: string | null; process_owner?: string | null };
  next_activity_id: number | null;
  previous_activity_id: number | null;
}

export default function TraineeActivityPage() {
  const params = useParams<{ id: string }>();
  const toast = useToast();
  const { data, loading, error, refetch, setData } = useApi<ActivityData>(params?.id ? `/api/v1/my/activities/${params.id}` : null);
  const [steps, setSteps] = useState<Step[]>([]);
  const [savingStep, setSavingStep] = useState<number | null>(null);
  const [completing, setCompleting] = useState(false);

  useEffect(() => {
    setSteps(data?.steps ?? []);
  }, [data?.steps]);

  const completedSteps = steps.filter((step) => step.completed).length;
  const allStepsDone = steps.length === 0 || completedSteps === steps.length;
  const isCompleted = data?.assignment.status === "completed";

  async function toggleStep(step: Step, checked: boolean) {
    if (!data || isCompleted) return;

    const next = steps.map((item) => (item.index === step.index ? { ...item, completed: checked } : item));
    setSteps(next);
    setSavingStep(step.index);

    try {
      const result = await api.put<{ assignment: ActivityData["assignment"] }>(`/api/v1/my/activities/${data.activity.id}`, {
        checklist: next.map((item) => item.completed),
      });
      setData({ ...data, assignment: result.assignment });
    } catch (err) {
      setSteps(steps);
      toast.notify(err instanceof Error ? err.message : "Unable to save step progress.", "error");
    } finally {
      setSavingStep(null);
    }
  }

  async function completeActivity() {
    if (!data) return;

    if (!allStepsDone) {
      toast.notify("Verify every step before requesting mentor sign-off.", "error");
      return;
    }

    setCompleting(true);

    try {
      await api.put(`/api/v1/my/activities/${data.activity.id}`, {
        complete: true,
        checklist: steps.map(() => true),
      });
      toast.notify("Activity submitted for mentor sign-off.", "success");
      await refetch();
    } catch (err) {
      toast.notify(err instanceof Error ? err.message : "Unable to complete this activity.", "error");
    } finally {
      setCompleting(false);
    }
  }

  if (loading && !data) {
    return (
      <DashboardLayout>
        <PageLoading label="Loading activity details" />
      </DashboardLayout>
    );
  }

  if (error && !data) {
    return (
      <DashboardLayout>
        <ErrorState message={error} onRetry={refetch} />
      </DashboardLayout>
    );
  }

  if (!data) return null;

  const { activity, assignment, programme } = data;

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <nav className="flex flex-wrap items-center gap-1.5 text-xs text-muted" aria-label="Breadcrumb">
          <Link href="/trainee/program" className="hover:text-ink">Training Programme</Link>
          <span aria-hidden="true">/</span>
          <span className="font-mono">{activity.code}</span>
          <span aria-hidden="true">/</span>
          <span className="text-ink">Day {programme.day}</span>
        </nav>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-[1.75rem]">{activity.title}</h1>
              <Badge status={isCompleted ? "completed" : assignment.status}>{isCompleted ? "Completed" : assignment.status === "in_progress" ? "In Progress" : "Due Soon"}</Badge>
            </div>
            <p className="mt-1 text-sm text-muted">
              {activity.code} · {programme.phase_name} · {titleCase(activity.activity_type ?? "training")}
              {activity.estimated_minutes ? ` · Est. ${activity.estimated_minutes} mins` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={completeActivity}
            disabled={isCompleted || completing}
            className={cn(
              "inline-flex h-11 items-center justify-center gap-2 rounded-md border px-4 text-sm font-medium transition-colors",
              isCompleted
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-brand bg-brand text-white hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
            )}
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 6 9 17l-5-5" />
            </svg>
            {isCompleted ? "Activity Completed" : completing ? "Submitting..." : "Request Mentor Sign-Off"}
          </button>
        </div>

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_330px]">
          <div className="space-y-5">
            <Card title="Activity Brief & Objectives">
              <p className="text-sm leading-6 text-ink-soft">
                {activity.description || "No activity brief has been provided for this module."}
              </p>

              {activity.learning_objectives && activity.learning_objectives.length > 0 ? (
                <div className="mt-4">
                  <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted">By the end of this activity you should be able to</p>
                  <ul className="mt-2 space-y-1.5">
                    {activity.learning_objectives.map((objective) => (
                      <li key={objective} className="flex gap-2 text-sm leading-6 text-ink-soft">
                        <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-brand" aria-hidden="true" />
                        {objective}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </Card>

            <Card
              title="Field Verification Steps"
              description="Check off each procedure step as completed on site."
              actions={
                <span className="text-xs font-semibold tabular-nums text-muted">
                  {completedSteps} / {steps.length} verified
                </span>
              }
            >
              {steps.length === 0 ? (
                <p className="text-sm text-muted">No verification steps are configured for this activity. Mark the activity complete when done.</p>
              ) : (
                <>
                  <div className="mb-4">
                    <ProgressBar value={steps.length ? (completedSteps / steps.length) * 100 : 0} />
                  </div>
                  <ol className="space-y-2.5">
                    {steps.map((step, index) => (
                      <li
                        key={step.index}
                        className={cn(
                          "flex gap-3 rounded-md border p-3 transition-colors",
                          step.completed ? "border-emerald-200 bg-emerald-50/50" : "border-line bg-surface"
                        )}
                      >
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={step.completed}
                          aria-label={`Verify step ${index + 1}: ${step.title}`}
                          disabled={isCompleted || savingStep === step.index}
                          onClick={() => void toggleStep(step, !step.completed)}
                          className={cn(
                            "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors",
                            step.completed ? "border-emerald-600 bg-emerald-600 text-white" : "border-line-strong bg-surface text-transparent hover:border-brand",
                            (isCompleted || savingStep === step.index) && "opacity-60"
                          )}
                        >
                          <svg viewBox="0 0 12 12" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="m2.5 6 2.2 2.2L9.5 3.5" />
                          </svg>
                        </button>
                        <div className="min-w-0">
                          <p className={cn("text-sm font-medium", step.completed ? "text-emerald-900" : "text-ink")}>
                            {index + 1}. {step.title}
                          </p>
                          {step.description ? <p className="mt-0.5 text-xs leading-5 text-muted">{step.description}</p> : null}
                        </div>
                      </li>
                    ))}
                  </ol>
                </>
              )}
            </Card>

            {activity.assessments && activity.assessments.length > 0 ? (
              <Card title="Linked Assessments">
                <ul className="divide-y divide-line">
                  {activity.assessments.map((assessment) => {
                    const attempt = data.attempts.find((item) => item.assessment_id === assessment.id);
                    return (
                      <li key={assessment.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                        <div>
                          <p className="text-sm font-medium text-ink">{assessment.title}</p>
                          <p className="text-xs text-muted">
                            {titleCase(assessment.assessment_type)} · Passing {assessment.passing_score ?? "—"} / {assessment.total_points ?? "—"}
                          </p>
                        </div>
                        <Link href="/trainee/assessments" className="text-xs font-semibold text-brand-dark hover:underline">
                          {attempt ? (attempt.status === "in_progress" ? "Resume Assessment" : "View Result") : "Open Assessment"}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            ) : null}
          </div>

          <div className="space-y-5">
            <Card title="Activity Summary">
              <dl className="divide-y divide-line text-sm">
                <SummaryRow label="Due Date" value={activity.due_date ? formatDate(activity.due_date) : "—"} />
                <SummaryRow label="Process Owner" value={programme.process_owner ?? "Unassigned"} />
                <SummaryRow label="Location" value={activity.location ?? "—"} />
                <SummaryRow label="Verification" value={activity.verification_method ?? "Mentor sign-off"} />
                <SummaryRow label="Day" value={`${programme.day} of ${programme.days_total}`} />
              </dl>
            </Card>

            <Card title="Reference Documents">
              {activity.materials && activity.materials.length > 0 ? (
                <ul className="space-y-2">
                  {activity.materials.map((material) => (
                    <li key={material.id}>
                      <a
                        href={`/api/v1/materials/${material.id}/view`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-start justify-between gap-2 rounded-md border border-line px-3 py-2 text-sm transition-colors hover:border-brand/40 hover:bg-surface-low"
                      >
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-ink">{material.title}</span>
                          <span className="block truncate text-xs text-muted">{material.original_filename ?? titleCase(material.document_type ?? "document")}</span>
                        </span>
                        <svg viewBox="0 0 24 24" className="mt-0.5 h-4 w-4 shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M14 4h6v6M20 4l-9 9" />
                          <path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
                        </svg>
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted">No reference documents are attached.</p>
              )}
            </Card>

            {activity.competencies && activity.competencies.length > 0 ? (
              <Card title="Competencies">
                <ul className="space-y-2">
                  {activity.competencies.map((competency) => (
                    <li key={competency.id} className="rounded-md bg-surface-low px-3 py-2">
                      <p className="font-mono text-[10px] text-muted">{competency.code}</p>
                      <p className="text-sm font-medium text-ink">{competency.name}</p>
                    </li>
                  ))}
                </ul>
              </Card>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
          {data.previous_activity_id ? (
            <Link href={`/trainee/activities/${data.previous_activity_id}`} className="text-sm font-medium text-brand-dark hover:underline">
              ← Previous activity
            </Link>
          ) : <span />}
          {data.next_activity_id ? (
            <Link href={`/trainee/activities/${data.next_activity_id}`} className="text-sm font-medium text-brand-dark hover:underline">
              Next activity →
            </Link>
          ) : null}
        </div>
      </div>
    </DashboardLayout>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2.5">
      <dt className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">{label}</dt>
      <dd className="text-right text-sm text-ink-soft">{value}</dd>
    </div>
  );
}
