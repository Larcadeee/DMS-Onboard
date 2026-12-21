import Link from "next/link";
import { Badge, buttonClassName, Card, ProgressBar } from "@/components/ui/Primitives";
import type { TraineeDashboardData } from "./types";

export function CurrentModuleCard({ data }: { data: TraineeDashboardData }) {
  const mod = data.current_module;

  return (
    <Card
      title={mod ? mod.title : "No active module"}
      description={mod?.phase ?? data.cohort.phase ?? undefined}
      actions={
        mod ? (
          <Link href={`/trainee/activities/${mod.id}`} className={buttonClassName("secondary", "sm")}>
            Resume Activity
          </Link>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {mod && <span className="rounded bg-brand-soft px-2 py-0.5 font-mono text-xs font-medium text-brand-dark">{mod.code}</span>}
          {mod && <Badge status={mod.status}>{mod.status.replace(/_/g, " ")}</Badge>}
          {mod?.due_date && <span className="text-xs text-muted">Due {mod.due_date}</span>}
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-ink-soft">Module completion</span>
            <span className="text-xs tabular-nums text-muted">
              {data.counts.activities_completed} / {data.counts.activities_total} activities
            </span>
          </div>
          <ProgressBar value={data.progress.progress} />
        </div>

        <div className="grid grid-cols-3 gap-4 border-t border-line pt-4">
          {[
            { label: "Activities", value: `${data.counts.activities_completed} / ${data.counts.activities_total}` },
            { label: "Daily Journals", value: `${data.counts.journals_submitted} / ${data.counts.journals_total}` },
            { label: "Assessments", value: `${data.counts.assessments_passed} / ${data.counts.assessments_total}` },
          ].map((stat) => (
            <div key={stat.label} className="flex flex-col gap-0.5">
              <span className="text-xs text-muted">{stat.label}</span>
              <span className="font-display text-xl font-semibold tabular-nums text-ink">{stat.value}</span>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}
