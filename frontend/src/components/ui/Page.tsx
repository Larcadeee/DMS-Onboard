import type { ReactNode } from "react";
import { cn } from "./cn";

/**
 * Standard page structure used by every module:
 * PageShell (vertical rhythm) > PageHeader (title + actions) >
 * StatGrid / Toolbar / Card sections. Page-specific wrappers with their
 * own max-widths/padding must not bypass this.
 */
export function PageShell({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("flex w-full min-w-0 flex-col gap-5", className)}>{children}</div>;
}

export function PageHeader({
  title,
  description,
  actions,
  badge,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  badge?: ReactNode;
  breadcrumb?: string;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-[1.75rem]">{title}</h1>
          {badge}
        </div>
        {description && <p className="mt-1.5 max-w-3xl text-sm leading-6 text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:justify-end">{actions}</div>}
    </div>
  );
}

/** Responsive stat-card grid: 1 → 2 → 4 columns. */
export function StatGrid({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("grid gap-3 sm:grid-cols-2 xl:grid-cols-4", className)}>{children}</div>;
}

/** Search + filters row that sits inside a Card above DataTable. */
export function Toolbar({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mb-4 flex flex-wrap items-end gap-2", className)}>{children}</div>;
}

/** Form field grid: single column on mobile, two columns from sm. */
export function FormGrid({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("grid gap-4 sm:grid-cols-2", className)}>{children}</div>;
}

/** Footer action row for cards (consistent alignment/spacing). */
export function CardFooter({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4", className)}>
      {children}
    </div>
  );
}

/** Two-column content split that stacks on small screens. */
export function SplitLayout({
  children,
  sidebar,
  className,
}: {
  children: ReactNode;
  sidebar: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("grid items-start gap-5 lg:grid-cols-12", className)}>
      <div className="flex min-w-0 flex-col gap-5 lg:col-span-8">{children}</div>
      <div className="flex min-w-0 flex-col gap-5 lg:col-span-4">{sidebar}</div>
    </div>
  );
}
