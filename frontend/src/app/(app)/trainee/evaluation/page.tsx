"use client";

import { useMemo, useState } from "react";
import { useApi } from "@/lib/hooks";
import { formatDateTime, titleCase } from "@/lib/format";
import { Badge, Card, EmptyState, ErrorState, Icon, PageHeader, PageLoading, cn } from "@/components/ui/Primitives";

interface Criterion {
  id: number;
  code: string;
  name: string;
  category?: string | null;
  description?: string | null;
  expected_performance?: string | null;
  module?: string | null;
  target: number;
  self_rating?: number | null;
  self_rated_at?: string | null;
  mentor_rating?: number | null;
  mentor_status?: string | null;
  mentor_feedback?: string | null;
  mentor_name?: string | null;
}

interface EvaluationData {
  cohort: { phase?: string | null; mentor?: string | null; day: number; days_total: number };
  criteria: Criterion[];
  readiness: {
    practical_completed: number;
    practical_total: number;
    assessments_passed: number;
    assessments_total: number;
    self_rated: number;
    criteria_total: number;
    mentor_rated: number;
  };
  review_session: { title: string; starts_at: string; location?: string | null; evaluator?: string | null } | null;
}

type Filter = "all" | "self_rated" | "pending";

export default function TraineeEvaluationPage() {
  const { data, loading, error, refetch } = useApi<EvaluationData>("/api/v1/my/evaluation");
  const [filter, setFilter] = useState<Filter>("all");

  const criteria = useMemo(() => data?.criteria ?? [], [data?.criteria]);
  const readiness = data?.readiness;

  const filtered = useMemo(() => {
    if (filter === "self_rated") return criteria.filter((criterion) => criterion.self_rating);
    if (filter === "pending") return criteria.filter((criterion) => !criterion.self_rating);
    return criteria;
  }, [criteria, filter]);

  const ratedCount = criteria.filter((criterion) => criterion.self_rating).length;

  if (loading && !data) {
    return (
        <PageLoading label="Loading competency evaluation" />
    );
  }

  if (error && !data) {
    return (
        <ErrorState message={error} onRetry={refetch} />
    );
  }

  if (!data || !readiness) return null;

  return (
      <div className="space-y-5">
        <PageHeader
          title="Mid-Point Competency Evaluation"
          badge={
            <Badge status={readiness.mentor_rated >= readiness.criteria_total && readiness.criteria_total > 0 ? "completed" : "pending"}>
              {readiness.mentor_rated >= readiness.criteria_total && readiness.criteria_total > 0 ? "Mentor Review Complete" : "Mentor Review Pending"}
            </Badge>
          }
          description={`EVL-01 · ${data.cohort.phase ?? "Onboarding"}${data.review_session ? ` · Review scheduled ${formatDateTime(data.review_session.starts_at)}` : " · Review schedule to be confirmed"}`}
        />

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_330px]">
          <Card
            title="Competency Rubric"
            description={`Review the competency rubric recorded for your onboarding before your review with ${data.review_session?.evaluator ?? data.cohort.mentor ?? "your mentor"}.`}
            actions={
              <div className="flex flex-wrap gap-1 rounded-md border border-line bg-surface-low p-0.5" role="tablist" aria-label="Rubric filter">
                {([
                  ["all", `All Criteria (${criteria.length})`],
                  ["self_rated", `Self-Rated (${ratedCount})`],
                  ["pending", `Pending (${criteria.length - ratedCount})`],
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
            {filtered.length === 0 ? (
              <EmptyState icon="evaluation" title="No criteria in this view" description="Your programme has not published competency criteria for this phase yet." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-line text-[10px] font-bold uppercase tracking-[0.08em] text-muted">
                      <th className="pb-2.5 pr-3 font-bold">Competency Area</th>
                      <th className="pb-2.5 pr-3 font-bold">Target</th>
                      <th className="pb-2.5 pr-3 font-bold">Self-Rating</th>
                      <th className="pb-2.5 pr-3 font-bold">Mentor</th>
                      <th className="pb-2.5 text-right font-bold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {filtered.map((criterion) => (
                      <tr key={criterion.id}>
                        <td className="py-3 pr-3">
                          <p className="font-medium text-ink">{criterion.name}</p>
                          <p className="mt-0.5 text-xs text-muted">
                            {criterion.code}
                            {criterion.category ? ` · ${criterion.category}` : ""}
                          </p>
                        </td>
                        <td className="py-3 pr-3 text-xs tabular-nums text-ink-soft">{criterion.target} / 5</td>
                        <td className="py-3 pr-3">
                          <span className="text-xs tabular-nums text-ink-soft">
                            {criterion.self_rating ? `${criterion.self_rating} / 5` : "Not rated"}
                          </span>
                        </td>
                        <td className="py-3 pr-3 text-xs tabular-nums text-ink-soft">
                          {criterion.mentor_rating ? `${criterion.mentor_rating} / 5` : "Pending"}
                          {criterion.mentor_name ? <span className="mt-0.5 block text-[10px] text-muted">{criterion.mentor_name}</span> : null}
                        </td>
                        <td className="py-3 text-right">
                          <Badge status={criterion.mentor_status === "validated" ? "validated" : criterion.mentor_rating ? "competent" : "pending"}>
                            {criterion.mentor_status === "validated" ? "Validated" : criterion.mentor_rating ? "Rated" : "Pending"}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <div className="space-y-5">
            <Card title="Evaluation Readiness">
              <p className="text-xs text-muted">
                {[
                  readiness.practical_total > 0 && readiness.practical_completed >= readiness.practical_total,
                  readiness.assessments_total > 0 && readiness.assessments_passed >= readiness.assessments_total,
                  readiness.criteria_total > 0 && readiness.self_rated >= readiness.criteria_total,
                ].filter(Boolean).length}{" "}
                / 3 gates met · {readiness.self_rated} / {readiness.criteria_total} criteria self-rated
              </p>
              <div className="mt-3 space-y-2.5">
                <ReadinessRow label="Practical activities" value={`${readiness.practical_completed} / ${readiness.practical_total}`} complete={readiness.practical_total > 0 && readiness.practical_completed >= readiness.practical_total} />
                <ReadinessRow label="Module assessments" value={`${readiness.assessments_passed} / ${readiness.assessments_total}`} complete={readiness.assessments_total > 0 && readiness.assessments_passed >= readiness.assessments_total} />
                <ReadinessRow label="Self-review rubric" value={`${readiness.self_rated} / ${readiness.criteria_total}`} complete={readiness.criteria_total > 0 && readiness.self_rated >= readiness.criteria_total} />
              </div>
            </Card>

            <Card title="Review Session">
              <dl className="space-y-3 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">Evaluator</dt>
                  <dd className="text-right text-ink-soft">{data.review_session?.evaluator ?? data.cohort.mentor ?? "Unassigned"}</dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">Date &amp; Time</dt>
                  <dd className="text-right text-ink-soft">{data.review_session ? formatDateTime(data.review_session.starts_at) : "To be scheduled"}</dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">Location</dt>
                  <dd className="text-right text-ink-soft">{data.review_session?.location ?? "—"}</dd>
                </div>
              </dl>
            </Card>

            {criteria.some((criterion) => criterion.mentor_feedback) ? (
              <Card title="Mentor Feedback">
                <ul className="space-y-3">
                  {criteria.filter((criterion) => criterion.mentor_feedback).slice(0, 3).map((criterion) => (
                    <li key={criterion.id}>
                      <p className="text-[10px] font-bold uppercase tracking-wide text-muted">{titleCase(criterion.name)}</p>
                      <p className="mt-0.5 text-sm leading-6 text-ink-soft">{criterion.mentor_feedback}</p>
                    </li>
                  ))}
                </ul>
              </Card>
            ) : null}
          </div>
        </div>
      </div>
  );
}

function ReadinessRow({ label, value, complete }: { label: string; value: string; complete: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="flex items-center gap-2 text-ink-soft">
        <span
          className={cn(
            "flex h-4 w-4 items-center justify-center rounded-full border",
            complete ? "border-success bg-success text-white" : "border-line-strong bg-surface text-transparent"
          )}
          aria-hidden="true"
        >
          <Icon name="check" className="h-2.5 w-2.5" />
        </span>
        {label}
      </span>
      <span className="text-xs font-medium tabular-nums text-muted">{value}</span>
    </div>
  );
}
