import type { ReactNode } from "react";
import { cn } from "./cn";
import { Skeleton } from "./Feedback";

export function Card({
  title,
  description,
  actions,
  children,
  className,
  pad = true,
}: {
  title?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Set false when children manage their own padding (e.g. flush tables). */
  pad?: boolean;
}) {
  return (
    <section className={cn("content-enter min-w-0 overflow-hidden rounded-lg border border-line bg-surface shadow-card", className)}>
      {(title || actions) && (
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            {title && <h2 className="text-[15px] font-semibold tracking-tight text-ink">{title}</h2>}
            {description && <p className="mt-0.5 text-xs leading-5 text-muted">{description}</p>}
          </div>
          {actions}
        </header>
      )}
      <div className={cn("min-w-0", pad && "p-4 sm:p-5")}>{children}</div>
    </section>
  );
}

const statTones = {
  default: "",
  slate: "",
  sky: "",
  violet: "",
  accent: "bg-brand",
  emerald: "bg-success",
  warning: "bg-accent",
  amber: "bg-accent",
  danger: "bg-danger",
  red: "bg-danger",
} as const;

/** Canonical summary/stat tile. (Replaces the former duplicate SummaryCard.) */
export function StatCard({
  title,
  value,
  description,
  tone = "default",
  loading = false,
}: {
  title: string;
  value: string | number;
  description?: string;
  tone?: keyof typeof statTones;
  loading?: boolean;
}) {
  return (
    <div className="content-enter rounded-lg border border-line bg-surface px-4 py-4 shadow-card" aria-busy={loading || undefined}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">{title}</p>
        {statTones[tone] && <span className={cn("h-1.5 w-1.5 rounded-full", statTones[tone])} aria-hidden="true" />}
      </div>
      {loading ? (
        <div className="mt-3 space-y-2" role="status" aria-label={`Loading ${title}`}>
          <Skeleton className="h-6 w-16" />
          {description && <Skeleton className="h-2.5 w-28" />}
        </div>
      ) : (
        <>
          <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight text-ink">{value}</p>
          {description && <p className="mt-1 text-xs leading-5 text-muted">{description}</p>}
        </>
      )}
    </div>
  );
}
