import Link from "next/link";
import { Badge, buttonClassName, Card } from "@/components/ui/Primitives";
import { formatDate } from "@/lib/format";
import type { TraineeDashboardData } from "./types";

export function EvaluationCard({ data }: { data: TraineeDashboardData }) {
  const rows = [
    {
      label: "Activities",
      detail: `${data.counts.activities_completed} / ${data.counts.activities_total}`,
      done: data.counts.activities_total > 0 && data.counts.activities_completed >= data.counts.activities_total,
    },
    {
      label: "Daily Journals",
      detail: `${data.counts.journals_submitted} / ${data.counts.journals_total}`,
      done: data.counts.journals_total > 0 && data.counts.journals_submitted >= data.counts.journals_total,
    },
    {
      label: "Assessments Passed",
      detail: `${data.counts.assessments_passed} / ${data.counts.assessments_total}`,
      done: data.counts.assessments_total > 0 && data.counts.assessments_passed >= data.counts.assessments_total,
    },
    {
      label: "Competencies Self-Rated",
      detail: `${data.evaluation.self_rated} / ${data.evaluation.total}`,
      done: data.evaluation.total > 0 && data.evaluation.self_rated >= data.evaluation.total,
    },
  ];

  const session = data.evaluation.review_session;

  return (
    <Card
      title="Mid-Point Evaluation"
      description={
        session
          ? `${session.evaluator ?? "Reviewer"}${session.starts_at ? ` · ${formatDate(session.starts_at)}` : ""}`
          : "Review schedule to be confirmed"
      }
    >
      <div className="flex flex-col gap-4">
        <ul className="divide-y divide-line">
          {rows.map((row) => (
            <li key={row.label} className="flex items-center justify-between gap-3 py-2.5">
              <span className="text-sm text-ink-soft">{row.label}</span>
              <span className="flex items-center gap-2">
                <span className="text-sm tabular-nums text-muted">{row.detail}</span>
                <Badge status={row.done ? "completed" : "pending"}>{row.done ? "Done" : "Pending"}</Badge>
              </span>
            </li>
          ))}
        </ul>
        <div className="border-t border-line pt-4">
          <Link href="/trainee/evaluation" className={buttonClassName("secondary", "md", "w-full")}>
            View Evaluation
          </Link>
        </div>
      </div>
    </Card>
  );
}
