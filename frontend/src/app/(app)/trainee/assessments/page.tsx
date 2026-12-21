"use client";

import { useEffect, useMemo, useState } from "react";
import { api, ApiError } from "@/lib/api/client";
import { useApi } from "@/lib/hooks";
import { useToast } from "@/components/ui/Toast";
import { formatDate, titleCase } from "@/lib/format";
import { Badge, Button, Card, EmptyState, ErrorState, Modal, PageHeader, PageLoading, cn } from "@/components/ui/Primitives";

interface Attempt {
  id: number;
  assessment_id: number;
  attempt_number: number;
  status: string;
  score?: number | null;
  feedback?: string | null;
  started_at?: string | null;
  submitted_at?: string | null;
}

interface Assessment {
  id: number;
  title: string;
  instructions?: string | null;
  assessment_type: string;
  total_points?: number | null;
  passing_score?: number | null;
  time_limit_minutes?: number | null;
  attempts_allowed: number;
  release_results: boolean;
  due_date?: string | null;
  available_from?: string | null;
  available_to?: string | null;
  is_available?: boolean;
  status: string;
  attempts_used: number;
  best_score?: number | null;
  can_start: boolean;
  active_attempt?: Attempt | null;
  training_module?: { id: number; title: string; training_day?: number | null } | null;
  attempts: Attempt[];
}

interface AssessmentsData {
  assessments: Assessment[];
  summary: {
    total: number;
    passed: number;
    pending: number;
    average_score?: number | null;
    passing_threshold?: number | null;
    next_due?: string | null;
  };
}

interface Question {
  id: number;
  question_type: string;
  question_text: string;
  options?: string[] | null;
  points: number;
}

interface QuizState {
  assessment: Assessment;
  attemptId: number;
  questions: Question[];
  answers: Record<number, string>;
  startedAt?: string | null;
}

type Filter = "all" | "pending" | "passed";

export default function TraineeAssessmentsPage() {
  const toast = useToast();
  const { data, loading, error, refetch } = useApi<AssessmentsData>("/api/v1/my/assessments");
  const [filter, setFilter] = useState<Filter>("all");
  const [quiz, setQuiz] = useState<QuizState | null>(null);
  const [detail, setDetail] = useState<Assessment | null>(null);
  const [opening, setOpening] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);

  const assessments = useMemo(() => data?.assessments ?? [], [data?.assessments]);
  const summary = data?.summary;

  const practicalTotal = assessments.filter((assessment) => assessment.assessment_type === "practical").length;
  const practicalPassed = assessments.filter((assessment) => assessment.assessment_type === "practical" && assessment.status === "passed").length;

  const filtered = useMemo(() => {
    if (filter === "pending") return assessments.filter((assessment) => assessment.status !== "passed");
    if (filter === "passed") return assessments.filter((assessment) => assessment.status === "passed");
    return assessments;
  }, [assessments, filter]);

  // Live countdown for a timed attempt; the API remains authoritative and
  // closes the attempt once the configured duration elapses.
  useEffect(() => {
    if (!quiz) {
      setRemainingSeconds(null);
      return;
    }

    const limit = quiz.assessment.time_limit_minutes;
    if (!limit) {
      setRemainingSeconds(null);
      return;
    }

    const start = quiz.startedAt ? new Date(quiz.startedAt).getTime() : Date.now();
    const deadline = start + limit * 60_000;
    const tick = () => setRemainingSeconds(Math.max(0, Math.floor((deadline - Date.now()) / 1000)));

    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quiz?.attemptId, quiz?.startedAt, quiz?.assessment.time_limit_minutes]);

  async function openAssessment(assessment: Assessment) {
    if (assessment.assessment_type !== "written") {
      setDetail(assessment);
      return;
    }

    if (!assessment.can_start && assessment.status !== "passed" && !assessment.active_attempt) {
      setDetail(assessment);
      return;
    }

    if (assessment.status === "passed") {
      setDetail(assessment);
      return;
    }

    setOpening(assessment.id);

    try {
      if (assessment.active_attempt) {
        const result = await api.get<{ attempt: Attempt; questions: Question[]; responses: Record<string, { answer?: { value?: string } }> }>(
          `/api/v1/my/assessment-attempts/${assessment.active_attempt.id}`
        );
        const answers: Record<number, string> = {};
        Object.entries(result.responses ?? {}).forEach(([questionId, response]) => {
          answers[Number(questionId)] = response?.answer?.value ?? "";
        });
        setQuiz({ assessment, attemptId: result.attempt.id, questions: result.questions, answers, startedAt: result.attempt.started_at });
      } else {
        const result = await api.post<{ attempt: Attempt; questions: Question[] }>(`/api/v1/my/assessments/${assessment.id}/attempts`);
        setQuiz({ assessment, attemptId: result.attempt.id, questions: result.questions, answers: {}, startedAt: result.attempt.started_at });
      }
    } catch (err) {
      toast.notify(err instanceof ApiError ? err.message : "Unable to open this assessment.", "error");
    } finally {
      setOpening(null);
    }
  }

  async function submitQuiz() {
    if (!quiz) return;

    if (quiz.questions.some((question) => !quiz.answers[question.id])) {
      toast.notify("Answer every question before submitting.", "error");
      return;
    }

    setSubmitting(true);

    try {
      await api.post(`/api/v1/my/assessment-attempts/${quiz.attemptId}/submit`, {
        answers: quiz.questions.map((question) => ({ question_id: question.id, answer: quiz.answers[question.id] })),
      });
      toast.notify("Assessment submitted successfully.", "success");
      setQuiz(null);
      await refetch();
    } catch (err) {
      toast.notify(err instanceof Error ? err.message : "Unable to submit this assessment.", "error");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading && !data) {
    return (
        <PageLoading label="Loading your assessments" />
    );
  }

  if (error && !data) {
    return (
        <ErrorState message={error} onRetry={refetch} />
    );
  }

  if (!data || !summary) return null;

  return (
    <>
      <div className="space-y-5">
        <PageHeader
          title="Competency Assessments"
          description={`${summary.passed} of ${summary.total} assessments passed · Passing threshold ${summary.passing_threshold ?? 80}%`}
        />

        <div className="grid gap-3 sm:grid-cols-3">
          <Metric title="Completed & Passed" value={`${summary.passed} / ${summary.total}`} description={summary.average_score !== null && summary.average_score !== undefined ? `${summary.average_score}% average score` : "No released scores yet"} />
          <Metric title="Pending Assessments" value={summary.pending} description={summary.next_due ? `Next due ${formatDate(summary.next_due)}` : "Nothing due"} tone="amber" />
          <Metric title="Practical Sign-Offs" value={`${practicalPassed} / ${practicalTotal}`} description="Verified by your evaluator" tone="brand" />
        </div>

        <Card
          title="Assessment Schedule & Results"
          description="Includes timed knowledge checks, peer reviews and supervised practical sign-offs."
          actions={
            <div className="flex flex-wrap gap-1 rounded-md border border-line bg-surface-low p-0.5" role="tablist" aria-label="Assessment filter">
              {([
                ["all", `All Assessments (${assessments.length})`],
                ["pending", `Pending (${assessments.length - summary.passed})`],
                ["passed", `Passed (${summary.passed})`],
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
            <EmptyState icon="quiz" title="No assessments in this view" description="Try another filter or check back after your next briefing." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-[10px] font-bold uppercase tracking-[0.08em] text-muted">
                    <th className="pb-2.5 pr-3 font-bold">Assessment</th>
                    <th className="pb-2.5 pr-3 font-bold">Format</th>
                    <th className="pb-2.5 pr-3 font-bold">Due / Completed</th>
                    <th className="pb-2.5 pr-3 font-bold">Score</th>
                    <th className="pb-2.5 pr-3 font-bold">Status</th>
                    <th className="pb-2.5 text-right font-bold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filtered.map((assessment) => {
                    const latest = assessment.attempts[0];
                    const completedDate = latest?.submitted_at ?? assessment.due_date;
                    const actionLabel =
                      assessment.status === "passed"
                        ? "View Result"
                        : assessment.status === "in_progress"
                          ? "Resume"
                          : assessment.assessment_type === "written" && assessment.can_start
                            ? "Start"
                            : "View";

                    return (
                      <tr key={assessment.id}>
                        <td className="py-3 pr-3">
                          <p className="font-medium text-ink">{assessment.title}</p>
                          <p className="mt-0.5 text-xs text-muted">
                            {assessment.training_module?.title ?? "Programme assessment"}
                            {assessment.training_module?.training_day ? ` · Day ${assessment.training_module.training_day}` : ""}
                          </p>
                        </td>
                        <td className="py-3 pr-3 text-xs capitalize text-ink-soft">
                          {assessment.assessment_type === "written"
                            ? `Timed Quiz${assessment.time_limit_minutes ? ` (${assessment.time_limit_minutes}m)` : ""}`
                            : titleCase(assessment.assessment_type)}
                        </td>
                        <td className="py-3 pr-3 text-xs text-ink-soft">
                          {completedDate ? formatDate(completedDate) : "—"}
                          {assessment.is_available === false && (
                            <span className="mt-0.5 block text-[11px] text-warning">
                              {assessment.available_from && new Date(assessment.available_from) > new Date()
                                ? `Opens ${formatDate(assessment.available_from)}`
                                : "Availability window closed"}
                            </span>
                          )}
                        </td>
                        <td className="py-3 pr-3 text-xs font-medium tabular-nums text-ink-soft">
                          {assessment.best_score !== null && assessment.best_score !== undefined
                            ? `${formatScore(assessment.best_score)}${assessment.total_points ? ` / ${formatScore(assessment.total_points)}` : ""}`
                            : "—"}
                        </td>
                        <td className="py-3 pr-3">
                          <Badge status={assessment.status === "passed" ? "completed" : assessment.status === "in_progress" ? "pending" : assessment.status}>
                            {assessment.status === "passed" ? "Passed" : assessment.status === "in_progress" ? "In Progress" : assessment.status === "failed" ? "Failed" : assessment.status === "pending" ? "Pending Review" : "Not Started"}
                          </Badge>
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => void openAssessment(assessment)}
                            disabled={opening === assessment.id}
                            className="text-xs font-semibold text-brand-dark hover:underline disabled:opacity-50"
                          >
                            {opening === assessment.id ? "Opening..." : actionLabel}
                          </button>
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

      <Modal
        open={Boolean(detail)}
        title={detail?.title ?? "Assessment"}
        description={detail ? `${detail.training_module?.title ?? "Programme assessment"} · ${titleCase(detail.assessment_type)}` : undefined}
        onClose={() => setDetail(null)}
        footer={<Button variant="secondary" onClick={() => setDetail(null)}>Close</Button>}
      >
        {detail ? (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <MiniStat label="Questions" value={detail.attempts.length > 0 ? String(detail.attempts.length) : detail.assessment_type === "written" ? "Timed" : "Practical"} />
              <MiniStat label="Passing Score" value={`${formatScore(detail.passing_score)} / ${formatScore(detail.total_points)}`} />
              <MiniStat label="Attempts" value={`${detail.attempts_used} / ${detail.attempts_allowed}`} />
            </div>
            {detail.instructions ? <p className="text-sm leading-6 text-ink-soft">{detail.instructions}</p> : null}
            {detail.attempts.length > 0 ? (
              <div className="rounded-md border border-line">
                <table className="w-full text-left text-sm">
                  <thead className="bg-surface-low text-[10px] font-bold uppercase tracking-wide text-muted">
                    <tr>
                      <th className="px-3 py-2">Attempt</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2">Score</th>
                      <th className="px-3 py-2">Submitted</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {detail.attempts.map((attempt) => (
                      <tr key={attempt.id}>
                        <td className="px-3 py-2">#{attempt.attempt_number}</td>
                        <td className="px-3 py-2 capitalize">{titleCase(attempt.status)}</td>
                        <td className="px-3 py-2 tabular-nums">{attempt.score !== null && attempt.score !== undefined ? formatScore(attempt.score) : "—"}</td>
                        <td className="px-3 py-2 text-xs text-muted">{attempt.submitted_at ? formatDate(attempt.submitted_at) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
            {detail.attempts[0]?.feedback ? (
              <div className="rounded-md bg-surface-low p-3 text-sm leading-6 text-ink-soft">
                <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-muted">Evaluator feedback</p>
                {detail.attempts[0].feedback}
              </div>
            ) : null}
            {detail.assessment_type !== "written" ? (
              <p className="text-sm text-muted">
                Practical assessments are scored directly by your evaluator during the supervised session. Results appear here once released.
              </p>
            ) : null}
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(quiz)}
        title={quiz?.assessment.title ?? "Assessment"}
            description={
              quiz
                ? `${quiz.questions.length} questions · ${quiz.assessment.time_limit_minutes ?? "—"} minutes${remainingSeconds !== null ? ` · ${formatCountdown(remainingSeconds)} remaining` : ""} · Passing ${quiz.assessment.passing_score ?? "—"} / ${quiz.assessment.total_points ?? "—"}`
                : undefined
            }
        onClose={() => setQuiz(null)}
        wide
        footer={
          <>
            <Button variant="secondary" onClick={() => setQuiz(null)}>Cancel</Button>
            <Button loading={submitting} onClick={() => void submitQuiz()}>Submit Assessment</Button>
          </>
        }
      >
        {quiz ? (
          <div className="space-y-5">
            {quiz.questions.map((question, index) => (
              <fieldset key={question.id} className="rounded-md border border-line p-4">
                <legend className="px-1 text-xs font-semibold text-muted">Question {index + 1} · {question.points} pts</legend>
                <p className="text-sm font-medium leading-6 text-ink">{question.question_text}</p>
                <div className="mt-3 space-y-2">
                  {(question.options ?? []).map((option) => (
                    <label key={option} className="flex cursor-pointer items-start gap-2 rounded-md border border-line px-3 py-2 text-sm text-ink-soft transition-colors hover:border-brand/40 hover:bg-surface-low">
                      <input
                        type="radio"
                        name={`question-${question.id}`}
                        value={option}
                        checked={quiz.answers[question.id] === option}
                        onChange={() => setQuiz((current) => (current ? { ...current, answers: { ...current.answers, [question.id]: option } } : current))}
                        disabled={remainingSeconds === 0}
                        className="mt-1 accent-brand"
                      />
                      <span>{option}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
        ) : null}
      </Modal>
    </>
  );
}

function formatScore(value?: number | null): string {
  if (value === null || value === undefined) return "—";

  return Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 });
}

function formatCountdown(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;

  return `${minutes}:${String(remainder).padStart(2, "0")}`;
}

function Metric({ title, value, description, tone }: { title: string; value: string | number; description: string; tone?: "amber" | "brand" }) {
  return (
    <div className="rounded-lg border border-line bg-surface p-4">
      <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-muted">{title}</p>
      <p className={cn("mt-1.5 text-2xl font-semibold tabular-nums tracking-tight", tone === "amber" ? "text-warning" : tone === "brand" ? "text-brand" : "text-ink")}>{value}</p>
      <p className="mt-0.5 text-xs text-muted">{description}</p>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-surface-low p-2.5">
      <p className="text-[10px] font-bold uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-0.5 text-sm font-semibold text-ink">{value}</p>
    </div>
  );
}
