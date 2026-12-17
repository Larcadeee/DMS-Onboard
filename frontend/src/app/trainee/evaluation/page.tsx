"use client";

import { useEffect, useMemo, useState } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { api } from "@/lib/api/client";
import { useApi } from "@/lib/hooks";
import { useToast } from "@/components/ui/Toast";
import { formatDateTime, titleCase } from "@/lib/format";
import { Badge, Button, Card, EmptyState, ErrorState, PageLoading, cn } from "@/components/ui/Primitives";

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
  const toast = useToast();
  const { data, loading, error, refetch } = useApi<EvaluationData>("/api/v1/my/evaluation");
  const [filter, setFilter] = useState<Filter>("all");
  const [ratings, setRatings] = useState<Record<number, number>>({});
  const [saved, setSaved] = useState<Record<number, boolean>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!data) return;
    setRatings(Object.fromEntries(data.criteria.filter((criterion) => criterion.self_rating).map((criterion) => [criterion.id, criterion.self_rating as number])));
  }, [data]);

  const criteria = useMemo(() => data?.criteria ?? [], [data?.criteria]);
  const readiness = data?.readiness;

  const filtered = useMemo(() => {
    if (filter === "self_rated") return criteria.filter((criterion) => ratings[criterion.id]);
    if (filter === "pending") return criteria.filter((criterion) => !ratings[criterion.id]);
    return criteria;
  }, [criteria, filter, ratings]);

  const ratedCount = Object.keys(ratings).length;

  async function saveSelfReview() {
    if (!data) return;

    const changed = data.criteria.filter((criterion) => ratings[criterion.id] && ratings[criterion.id] !== criterion.self_rating);

    if (changed.length === 0 && ratedCount === 0) {
      toast.notify("Select a self-rating for at least one competency area.", "error");
      return;
    }

    setSaving(true);

    try {
      await Promise.all(
        changed.map((criterion) => api.put(`/api/v1/my/evaluation/${criterion.id}`, { rating: ratings[criterion.id] }))
      );
      setSaved(Object.fromEntries(changed.map((criterion) => [criterion.id, true])));
      toast.notify("Self-review saved. Your evaluator will review it during the session.", "success");
      await refetch();
    } catch (err) {
      toast.notify(err instanceof Error ? err.message : "Unable to save your self-review.", "error");
    } finally {
      setSaving(false);
    }
  }

  if (loading && !data) {
    return (
      <DashboardLayout>
        <PageLoading label="Loading competency evaluation" />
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

  if (!data || !readiness) return null;

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-[1.75rem]">Mid-Point Competency Evaluation</h1>
              <Badge status={readiness.self_rated >= readiness.criteria_total && readiness.criteria_total > 0 ? "completed" : "pending"}>
                {readiness.self_rated >= readiness.criteria_total && readiness.criteria_total > 0 ? "Self-Review Complete" : "Self-Review Open"}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-muted">
              EVL-01 · {data.cohort.phase ?? "Onboarding"}
              {data.review_session ? ` · Review scheduled ${formatDateTime(data.review_session.starts_at)}` : " · Review schedule to be confirmed"}
            </p>
          </div>
          <Button onClick={() => void saveSelfReview()} loading={saving}>
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 6 9 17l-5-5" />
            </svg>
            Submit Self-Review
          </Button>
        </div>

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_330px]">
          <Card
            title="Competency Rubric"
            description={`Complete your self-rating for each core area prior to your review with ${data.review_session?.evaluator ?? data.cohort.mentor ?? "your mentor"}.`}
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
              <EmptyState title="No criteria in this view" description="Your programme has not published competency criteria for this phase yet." />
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
                          <select
                            aria-label={`Self-rating for ${criterion.name}`}
                            value={ratings[criterion.id] ?? ""}
                            onChange={(event) => {
                              const value = Number(event.target.value);
                              setRatings((current) => ({ ...current, [criterion.id]: value }));
                              setSaved((current) => ({ ...current, [criterion.id]: false }));
                            }}
                            className="h-9 w-24 rounded-md border border-line-strong bg-surface px-2 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/10"
                          >
                            <option value="">Select</option>
                            {[1, 2, 3, 4, 5].map((value) => (
                              <option key={value} value={value}>{value} / 5</option>
                            ))}
                          </select>
                          {saved[criterion.id] ? <span className="mt-1 block text-[10px] text-emerald-700">Saved</span> : null}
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
    </DashboardLayout>
  );
}

function ReadinessRow({ label, value, complete }: { label: string; value: string; complete: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="flex items-center gap-2 text-ink-soft">
        <span
          className={cn(
            "flex h-4 w-4 items-center justify-center rounded-full border",
            complete ? "border-emerald-600 bg-emerald-600 text-white" : "border-line-strong bg-surface text-transparent"
          )}
          aria-hidden="true"
        >
          <svg viewBox="0 0 12 12" className="h-2.5 w-2.5" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="m2.5 6 2.2 2.2L9.5 3.5" />
          </svg>
        </span>
        {label}
      </span>
      <span className="text-xs font-medium tabular-nums text-muted">{value}</span>
    </div>
  );
}
