import Link from "next/link";
import { Badge, buttonClassName, Card } from "@/components/ui/Primitives";
import { formatDate } from "@/lib/format";
import type { TraineeDashboardData } from "./types";

export function TodayJournalCard({ data }: { data: TraineeDashboardData }) {
  const submitted = data.today_journal.status === "submitted" || data.today_journal.status === "reviewed";

  return (
    <Card
      title="Today's Daily Journal"
      description={`${formatDate(new Date().toISOString())} · Due today before 17:00`}
      actions={
        <Badge status={submitted ? "completed" : "pending"} icon={submitted ? "check" : "clock"}>
          {submitted ? "Logged Today" : "Pending"}
        </Badge>
      }
    >
      <div className="flex flex-col gap-4">
        <span className="w-fit rounded bg-brand-soft px-2 py-0.5 font-mono text-xs font-medium text-brand-dark">
          DAY {data.today_journal.day}
        </span>
        <div className="rounded-md border border-line bg-canvas p-3">
          <p className="text-xs font-semibold text-ink">Reflection prompt</p>
          <p className="mt-1 text-sm leading-6 text-ink-soft">{data.today_journal.prompt}</p>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted">Current streak</span>
          <span className="tabular-nums text-ink">{data.counts.journal_streak} consecutive days</span>
        </div>
        <div className="border-t border-line pt-4">
          <Link href="/trainee/journals" className={buttonClassName("primary", "md", "w-full")}>
            {submitted ? "View Journal" : "Log Daily Journal"}
          </Link>
        </div>
      </div>
    </Card>
  );
}
