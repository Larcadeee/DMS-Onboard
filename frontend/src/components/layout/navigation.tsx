import type { IconName } from "@/components/ui/Icon";

export interface NavItem {
  name: string;
  href: string;
  icon: IconName;
  permission?: string;
  /** Additional hrefs that should mark this item active. */
  match?: string[];
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export const traineeNavGroups: NavGroup[] = [
  {
    title: "My Onboarding",
    items: [
      { name: "Onboarding", href: "/trainee/onboarding", icon: "flag" },
      { name: "Dashboard", href: "/trainee/dashboard", icon: "dashboard" },
      { name: "Training Programme", href: "/trainee/program", icon: "program" },
      { name: "Available Programmes", href: "/programmes", icon: "layers", permission: "programs.view" },
      { name: "Activity Details", href: "/trainee/activity", icon: "activity", match: ["/trainee/activities"] },
      { name: "Daily Journals", href: "/trainee/journals", icon: "journal" },
      { name: "Assessments", href: "/trainee/assessments", icon: "quiz" },
      { name: "Competencies", href: "/trainee/competencies", icon: "competencies" },
      { name: "Evaluation", href: "/trainee/evaluation", icon: "evaluation" },
    ],
  },
  {
    title: "Resources",
    items: [
      { name: "Learning Materials", href: "/trainee/materials", icon: "materials" },
      { name: "Training Schedule", href: "/trainee/schedule", icon: "schedule" },
      { name: "Attendance", href: "/trainee/attendance", icon: "attendance" },
      { name: "Training History", href: "/trainee/history", icon: "history" },
    ],
  },
  {
    title: "Personal",
    items: [
      { name: "Notifications", href: "/notifications", icon: "notifications" },
      { name: "Profile", href: "/profile", icon: "profile" },
    ],
  },
];

export const staffNavGroups: NavGroup[] = [
  {
    title: "Overview",
    items: [
      { name: "Dashboard", href: "/dashboard", icon: "dashboard", permission: "dashboard.view" },
      { name: "Onboarding Monitor", href: "/monitor", icon: "flag", permission: "trainees.view" },
      { name: "Onboarding Progress", href: "/onboarding-progress", icon: "history", permission: "progress.view" },
    ],
  },
  {
    title: "Training",
    items: [
      { name: "Programmes", href: "/programmes", icon: "program", permission: "programs.view" },
      { name: "Learning Materials", href: "/training-materials", icon: "materials", permission: "materials.view" },
      { name: "Schedule", href: "/schedule", icon: "schedule", permission: "sessions.view" },
    ],
  },
  {
    title: "Trainees & Records",
    items: [
      { name: "Trainees", href: "/trainees", icon: "trainees", permission: "trainees.view" },
      { name: "Attendance", href: "/attendance", icon: "attendance", permission: "attendance.view" },
      { name: "Daily Journals", href: "/journals", icon: "journal", permission: "journals.review" },
    ],
  },
  {
    title: "Assessment",
    items: [
      { name: "Assessments", href: "/assessments", icon: "quiz", permission: "assessments.view" },
      { name: "Assessment Results", href: "/assessment-results", icon: "evaluation", permission: "assessments.view" },
      { name: "Competencies", href: "/competencies", icon: "competencies", permission: "competencies.view" },
      { name: "Competency Evaluations", href: "/competency-evaluations", icon: "award", permission: "competencies.view" },
    ],
  },
  {
    title: "Insights",
    items: [
      { name: "Reports", href: "/reports", icon: "chart", permission: "reports.view" },
    ],
  },
  {
    title: "Administration",
    items: [
      { name: "Users", href: "/users", icon: "users", permission: "users.view" },
      { name: "Roles & Permissions", href: "/roles-permissions", icon: "shield", permission: "roles.manage" },
      { name: "Audit Logs", href: "/audit-logs", icon: "audit", permission: "audit_logs.view" },
      { name: "Notifications", href: "/notifications", icon: "notifications" },
      { name: "Settings", href: "/settings", icon: "settings", permission: "settings.manage" },
      { name: "Profile", href: "/profile", icon: "profile" },
    ],
  },
];

const allItems = [...staffNavGroups, ...traineeNavGroups].flatMap((group) => group.items);

/** Human title for a pathname, used by Header. Falls back to the parent segment for detail routes. */
export function pageTitleForPath(pathname: string): string {
  const exact = allItems.find((item) => item.href === pathname);
  if (exact) return exact.name;

  const segments = pathname.split("/").filter(Boolean);
  if (segments.length === 0) return "Dashboard";
  const last = /^\d+$/.test(segments[segments.length - 1]) ? segments[segments.length - 2] : segments[segments.length - 1];
  const parent = allItems.find((item) => item.href === `/${segments[0]}` || item.match?.includes(`/${segments.slice(0, -1).join("/")}`));
  if (parent && /^\d+$/.test(segments[segments.length - 1])) return parent.name;
  return last.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function isNavItemActive(pathname: string, item: NavItem): boolean {
  if (pathname === item.href) return true;
  if (item.match?.some((path) => pathname === path || pathname.startsWith(`${path}/`))) return true;
  return item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`);
}
