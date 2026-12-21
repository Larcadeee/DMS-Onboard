import type { ReactNode } from "react";
import { cn } from "./cn";
import { Icon, type IconName } from "./Icon";

export function statusTone(status?: string | null): string {
  const value = (status ?? "").toLowerCase();
  if (["active", "completed", "validated", "present", "published", "approved", "passed", "competent", "released", "ongoing", "reviewed", "submitted", "logged"].includes(value)) {
    return "border-success-border bg-success-soft text-success";
  }
  if (["draft", "pending", "unmarked", "on_hold", "needs_improvement", "excused", "late", "pending_review", "in_progress", "self_review"].includes(value)) {
    return "border-warning-border bg-warning-soft text-warning";
  }
  if (["cancelled", "archived", "inactive", "failed", "absent", "rejected"].includes(value)) {
    return "border-danger-border bg-danger-soft text-danger";
  }
  return "border-line bg-canvas text-ink-soft";
}

export function Badge({
  children,
  status,
  icon,
  className,
}: {
  children: ReactNode;
  status?: string;
  icon?: IconName;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-medium capitalize",
        statusTone(status ?? String(children)),
        className
      )}
    >
      {icon && <Icon name={icon} className="h-3.5 w-3.5" />}
      {children}
    </span>
  );
}

export function ProgressBar({ value, tone = "bg-brand", showLabel = true }: { value: number; tone?: string; showLabel?: boolean }) {
  const safe = Math.min(100, Math.max(0, Number.isFinite(value) ? value : 0));

  return (
    <div className="flex items-center gap-3">
      <div
        className="h-1.5 w-full overflow-hidden rounded-full bg-surface-high"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(safe)}
        aria-label="Progress"
      >
        <div className={cn("h-full rounded-full transition-all duration-500", tone)} style={{ width: `${safe}%` }} />
      </div>
      {showLabel && <span className="w-9 text-right text-xs tabular-nums text-muted">{Math.round(safe)}%</span>}
    </div>
  );
}
