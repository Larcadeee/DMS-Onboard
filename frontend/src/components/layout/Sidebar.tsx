"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/hooks";
import { cn } from "@/components/ui/cn";
import { Icon } from "@/components/ui/Icon";
import { isNavItemActive, staffNavGroups, traineeNavGroups } from "./navigation";

interface SidebarInfo {
  day: number;
  days_total: number;
  current_activity_id: number | null;
  journal_due: boolean;
  assessments_pending: number;
  cohort: {
    programme?: string | null;
    mentor?: string | null;
    phase?: string | null;
  };
}

export default function Sidebar({
  mobileOpen,
  onClose,
  collapsed,
}: {
  mobileOpen: boolean;
  onClose: () => void;
  collapsed: boolean;
}) {
  const pathname = usePathname();
  const { user, can } = useAuth();
  const isTrainee = user?.role?.slug === "etc_trainee";
  const { data: traineeInfo } = useApi<SidebarInfo>(isTrainee && user ? "/api/v1/my/sidebar" : null);

  const sourceGroups = isTrainee ? traineeNavGroups : staffNavGroups;
  const groups = sourceGroups.map((group) => ({
    ...group,
    items: group.items
      .filter((item) => !item.permission || can(item.permission))
      .map((item) => {
        if (item.href === "/trainee/journals" && traineeInfo?.journal_due) {
          return { ...item, badge: 1 };
        }
        if (item.href === "/trainee/assessments" && traineeInfo?.assessments_pending) {
          return { ...item, badge: traineeInfo.assessments_pending };
        }
        return { ...item, badge: 0 };
      }),
  }));

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={onClose}
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
        />
      )}

      <aside
        id="sidebar"
        aria-label="Primary sidebar"
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-60 shrink-0 flex-col justify-between overflow-y-auto border-r border-line bg-surface transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
          collapsed ? "lg:w-[72px]" : "lg:w-60"
        )}
      >
        <div className="flex flex-col">
          <div className="flex h-16 items-center gap-3 border-b border-line px-5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-brand text-white">
              <Icon name="shield" className="h-5 w-5" />
            </div>
            {!collapsed && (
              <div className="flex min-w-0 flex-col">
                <span className="font-display text-base font-semibold leading-tight text-ink">DMS Onboard</span>
                <span className="text-xs leading-tight text-muted">CDRRMD Dispatch</span>
              </div>
            )}
          </div>

          <nav aria-label="Main navigation" className="flex flex-col gap-5 p-3">
            {groups.map((group) => {
              if (group.items.length === 0) return null;
              return (
                <div key={group.title} className="flex flex-col gap-1">
                  {!collapsed && (
                    <h2 className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">
                      {group.title}
                    </h2>
                  )}
                  <div className="flex flex-col gap-0.5">
                    {group.items.map((item) => {
                      const active = isNavItemActive(pathname, item);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={onClose}
                          aria-current={active ? "page" : undefined}
                          title={collapsed ? item.name : undefined}
                          className={cn(
                            "flex items-center justify-between gap-2 rounded-md px-3 py-2 text-sm transition-colors",
                            collapsed && "lg:justify-center lg:px-2",
                            active
                              ? "bg-brand font-medium text-white"
                              : "text-ink-soft hover:bg-canvas hover:text-ink"
                          )}
                        >
                          <span className="flex min-w-0 items-center gap-3">
                            <Icon name={item.icon} className="h-5 w-5" />
                            {!collapsed && <span className="truncate">{item.name}</span>}
                          </span>
                          {item.badge > 0 && !collapsed && (
                            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-warning-soft px-1.5 text-[11px] font-semibold tabular-nums text-warning">
                              {item.badge}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </nav>
        </div>

        {isTrainee && traineeInfo?.cohort && (
          <div className="border-t border-line p-3">
            <div className="flex flex-col gap-1 rounded-md bg-canvas p-3">
              {!collapsed && (
                <>
                  <span className="text-xs font-semibold text-ink">
                    {traineeInfo.cohort.programme ?? "Training programme"}
                  </span>
                  {traineeInfo.cohort.mentor && (
                    <span className="text-xs text-muted">Mentor: {traineeInfo.cohort.mentor}</span>
                  )}
                  {traineeInfo.cohort.phase && (
                    <span className="truncate text-xs text-muted">{traineeInfo.cohort.phase}</span>
                  )}
                </>
              )}
              {collapsed && <Icon name="flag" className="mx-auto h-5 w-5 text-brand" />}
            </div>
          </div>
        )}
      </aside>
    </>
  );
}
