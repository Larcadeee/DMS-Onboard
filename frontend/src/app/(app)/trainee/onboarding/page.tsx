"use client";

export const dynamic = 'force-dynamic';

import { useState, type MouseEvent as ReactMouseEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api, type Paginated } from "@/lib/api/client";
import { useApi } from "@/lib/hooks";
import { useToast } from "@/components/ui/Toast";
import { formatDate } from "@/lib/format";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  IconButton,
  Modal,
  PageHeader,
  PageLoading,
  PageShell,
  Tabs,
} from "@/components/ui/Primitives";

interface Activity {
  id: number;
  code: string;
  title: string;
  description?: string;
  duration_hours?: number;
  activity_type: string;
  location?: string;
  resource_link?: string;
  status: string;
  completion_percent: number;
  is_required: boolean;
  is_locked: boolean;
  is_overdue: boolean;
  completed_at?: string;
  materials: Array<{ id: number; title: string; document_type: string; status: string }>;
  phase: string;
}

interface DaySchedule {
  day: number;
  date: string;
  day_name: string;
  is_training_day: boolean;
  activities: Activity[];
  activities_total: number;
  activities_completed: number;
  required_completed: number;
  required_total: number;
  is_complete: boolean;
  is_current: boolean;
  is_locked: boolean;
  is_overdue: boolean;
  journal: {
    status: string;
    is_required: boolean;
    is_complete: boolean;
    is_overdue: boolean;
    submitted_at?: string;
  };
}

interface ScheduleResponse {
  programme: {
    id: number;
    name: string;
    code: string;
    total_training_days: number;
  };
  enrollment: {
    id: number;
    enrollment_number: string;
    status: string;
    started_at: string;
    expected_completion_date: string;
    original_expected_completion_date?: string;
  };
  current_day: number;
  current_phase: { id: number; phase_number: number; name: string; progress_status: string } | null;
  schedule: DaySchedule[];
  summary: {
    total_days: number;
    days_completed: number;
    days_overdue: number;
    overall_progress: number;
  };
}

interface ScheduleEnvelope {
  enrollment: {
    id: number;
    enrollment_number: string;
    status: string;
    enrolled_at?: string | null;
    started_at?: string | null;
    completed_at?: string | null;
  };
  schedule: ScheduleResponse;
}

interface AvailableProgramme {
  id: number;
  code: string;
  name: string;
  description?: string | null;
  objectives?: string | null;
  total_training_days: number;
  start_date?: string | null;
  end_date?: string | null;
  status: string;
  is_active: boolean;
  phases_count?: number;
  activities_count?: number;
  total_duration_hours?: number | null;
  my_admission?: { id: number; status: string; remarks?: string | null } | null;
}

interface ProgrammeDetail {
  programme: AvailableProgramme;
  phases: Array<{
    id: number;
    phase_number: number;
    display_name: string;
    description?: string | null;
    activities: Array<{
      id: number;
      code: string;
      title: string;
      activity_type?: string | null;
      duration_hours?: number | string | null;
      scheduled_days: number[];
      materials?: Array<{ id: number; title: string }>;
    }>;
    activities_count: number;
  }>;
}

export default function OnboardingPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedProgrammeId = Number(searchParams.get("programme") ?? 0) || null;
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<"timeline" | "details">("timeline");
  const [selectedDay, setSelectedDay] = useState<DaySchedule | null>(null);
  const [showProgrammeModal, setShowProgrammeModal] = useState(false);
  const [startDate, setStartDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [starting, setStarting] = useState(false);

  const schedule = useApi<ScheduleEnvelope>("/api/v1/my/schedule");
  const scheduleData = schedule.data?.schedule ?? null;

  // If no enrollment yet, show the programme review screen.
  const noEnrollment = schedule.error?.includes("No enrolment found") || schedule.error?.includes("No active enrolment");

  const catalogue = useApi<Paginated<AvailableProgramme>>(noEnrollment ? "/api/v1/programmes?per_page=100" : null);
  const admittedProgrammes = (catalogue.data?.data ?? []).filter((item) => item.my_admission?.status === "admitted");
  const approvedProgramme = (requestedProgrammeId ? admittedProgrammes.find((item) => item.id === requestedProgrammeId) : null)
    ?? admittedProgrammes[0]
    ?? null;
  const programmeDetail = useApi<ProgrammeDetail>(
    showProgrammeModal && approvedProgramme ? `/api/v1/programmes/${approvedProgramme.id}` : null
  );

  const handleStartOnboarding = async () => {
    if (!approvedProgramme) {
      toast.notify("You can only onboard a programme that has been approved for you.", "error");
      return;
    }

    setStarting(true);
    try {
      await api.post("/api/v1/my/start-onboarding", { start_date: startDate, programme_id: approvedProgramme.id });
      toast.notify("Onboarding started successfully!");
      setShowProgrammeModal(false);
      await schedule.refetch();
    } catch (err) {
      toast.notify(err instanceof Error ? err.message : "Failed to start onboarding.", "error");
    } finally {
      setStarting(false);
    }
  };

  const getDayStatus = (day: DaySchedule) => {
    if (day.is_complete) return "completed";
    if (day.is_current) return "current";
    if (day.is_overdue) return "overdue";
    if (day.is_locked) return "locked";
    return "upcoming";
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "completed": return <Badge status="active">Completed</Badge>;
      case "current": return <Badge status="info">Current</Badge>;
      case "overdue": return <Badge status="danger">Overdue</Badge>;
      case "locked": return <Badge status="pending">Locked</Badge>;
      default: return <Badge status="pending">Upcoming</Badge>;
    }
  };

  if (noEnrollment) {
    const detail = programmeDetail.data;

    return (
      <PageShell>
        <PageHeader
          title="Onboarding Programme"
          description="Review your approved programme, then onboard when you are ready."
          actions={
            <Button variant="secondary" onClick={() => setShowProgrammeModal(true)}>
              <Icon name="view" className="h-4 w-4" />
              View Programme
            </Button>
          }
        />

        <Card className="max-w-2xl">
          {catalogue.loading && !catalogue.data ? (
            <PageLoading label="Loading available programmes" />
          ) : catalogue.error ? (
            <ErrorState message={catalogue.error} onRetry={catalogue.refetch} />
          ) : approvedProgramme ? (
            <div className="space-y-4">
              <div className="rounded-lg border border-brand/20 bg-brand-soft p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold text-brand">{approvedProgramme.name}</h3>
                  <Badge status="admitted">Approved</Badge>
                </div>
                <p className="mt-1 text-sm text-ink-soft">
                  {approvedProgramme.description || "Your programme has been approved. Review the structure before onboarding."}
                </p>
              </div>

              <dl className="divide-y divide-line">
                <div className="flex justify-between py-3">
                  <dt className="text-sm text-muted">Programme Code</dt>
                  <dd className="font-medium text-ink">{approvedProgramme.code}</dd>
                </div>
                <div className="flex justify-between py-3">
                  <dt className="text-sm text-muted">Total Training Days</dt>
                  <dd className="font-medium text-ink">{approvedProgramme.total_training_days}</dd>
                </div>
                <div className="flex justify-between py-3">
                  <dt className="text-sm text-muted">Phases</dt>
                  <dd className="font-medium text-ink">{approvedProgramme.phases_count ?? "—"}</dd>
                </div>
                <div className="flex justify-between py-3">
                  <dt className="text-sm text-muted">Activities</dt>
                  <dd className="font-medium text-ink">{approvedProgramme.activities_count ?? "—"}</dd>
                </div>
                <div className="flex justify-between py-3">
                  <dt className="text-sm text-muted">Mode</dt>
                  <dd className="font-medium text-ink">Sequential</dd>
                </div>
              </dl>

              <div className="rounded-md border border-warning-border bg-warning-soft p-4 text-sm text-warning">
                <strong>Important:</strong> You must complete all required activities for each day before
                the next day becomes accessible. Daily journal completion is required for each training day.
              </div>
            </div>
          ) : (
            <EmptyState
              icon="program"
              title="No approved programme yet"
              description="Your application must be approved by an administrator or supervisor before you can onboard."
              action={<Button size="sm" onClick={() => router.push("/programmes")}>Browse Programmes</Button>}
            />
          )}
        </Card>

        <Modal
          open={showProgrammeModal}
          title="Programme"
          description={approvedProgramme ? `${approvedProgramme.code} · ${approvedProgramme.name}` : "Programme details"}
          onClose={() => setShowProgrammeModal(false)}
          wide
          footer={
            <>
              <Button variant="secondary" onClick={() => setShowProgrammeModal(false)}>Cancel</Button>
              <Button
                onClick={handleStartOnboarding}
                loading={starting}
                disabled={!approvedProgramme || starting}
                title={!approvedProgramme ? "Only approved programmes can be onboarded" : undefined}
              >
                {starting ? "Starting..." : "Onboard"}
              </Button>
            </>
          }
        >
          {!approvedProgramme ? (
            <EmptyState
              icon="program"
              title="No approved programme"
              description="Browse available programmes and submit an application first."
            />
          ) : programmeDetail.loading && !detail ? (
            <PageLoading label="Loading programme structure" />
          ) : programmeDetail.error ? (
            <ErrorState message={programmeDetail.error} onRetry={programmeDetail.refetch} />
          ) : detail ? (
            <div className="space-y-5">
              <section className="rounded-lg border border-line bg-surface-low p-4">
                <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-muted">Programme</p>
                <h3 className="mt-1 font-display text-lg font-semibold text-ink">{detail.programme.name}</h3>
                <p className="mt-1 text-sm text-ink-soft">
                  {detail.programme.description || "No description provided."}
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Badge status="active">{detail.programme.total_training_days} training days</Badge>
                  {detail.programme.total_duration_hours != null && (
                    <Badge status="info">{Number(detail.programme.total_duration_hours)}h total</Badge>
                  )}
                  <Badge status={detail.programme.status}>{detail.programme.status}</Badge>
                </div>
              </section>

              {detail.phases.length === 0 ? (
                <EmptyState icon="layers" title="No phases published" description="This programme has no phases yet." />
              ) : (
                <div className="space-y-3">
                  {detail.phases.map((phase) => (
                    <section key={phase.id} className="rounded-lg border border-line p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="font-medium text-ink">
                          Phase {phase.phase_number} · {phase.display_name}
                        </h4>
                        <Badge status="pending">{phase.activities_count} activities</Badge>
                      </div>
                      {phase.description && <p className="mt-1 text-xs text-muted">{phase.description}</p>}
                      {phase.activities.length === 0 ? (
                        <p className="mt-2 text-xs text-muted">No activities in this phase.</p>
                      ) : (
                        <ul className="mt-3 space-y-2">
                          {phase.activities.map((activity) => (
                            <li key={activity.id} className="rounded-md border border-line bg-surface px-3 py-2">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="text-sm font-medium text-ink">
                                  <span className="font-mono text-[11px] text-muted">{activity.code}</span> · {activity.title}
                                </p>
                                <div className="flex flex-wrap items-center gap-1">
                                  {activity.scheduled_days.length > 0 && (
                                    <Badge status="info">Days {activity.scheduled_days.join(", ")}</Badge>
                                  )}
                                  {activity.duration_hours != null && (
                                    <Badge status="pending">{Number(activity.duration_hours)}h</Badge>
                                  )}
                                </div>
                              </div>
                              {(activity.materials?.length ?? 0) > 0 && (
                                <p className="mt-1 text-xs text-muted">
                                  Materials: {(activity.materials ?? []).map((material) => material.title).join(", ")}
                                </p>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>
                  ))}
                </div>
              )}

              <label className="flex flex-col gap-2 text-sm">
                <span className="font-medium text-ink">Onboarding Start Date</span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(event) => setStartDate(event.target.value)}
                  required
                  className="h-10 rounded-md border border-line bg-canvas px-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                  min={new Date().toISOString().split("T")[0]}
                />
              </label>
            </div>
          ) : null}
        </Modal>
      </PageShell>
    );
  }

  if (schedule.loading && !schedule.data) {
    return (
      <PageShell>
        <PageLoading label="Loading onboarding schedule" />
      </PageShell>
    );
  }

  if (schedule.error && !schedule.data) {
    return (
      <PageShell>
        <ErrorState message={schedule.error} onRetry={schedule.refetch} />
      </PageShell>
    );
  }

  if (!scheduleData) return null;

  const { current_day, current_phase, schedule: daySchedule, summary, enrollment, programme } = scheduleData;

  return (
    <PageShell>
      <PageHeader
        title="My Onboarding Programme"
        description={[
          programme?.name,
          `Day ${current_day} of ${summary.total_days}`,
          current_phase && `Phase ${current_phase.phase_number}: ${current_phase.name}`,
        ].filter(Boolean).join(" · ")}
        breadcrumb="Onboarding"
        actions={
          <>
            <Badge status={summary.overall_progress === 100 ? "active" : "info"}>
              {summary.overall_progress}% Complete
            </Badge>
          </>
        }
      />

      <Tabs
        tabs={[
          { value: "timeline", label: "Timeline" },
          { value: "details", label: "Day Details" },
        ]}
        value={activeTab}
        onChange={(value) => setActiveTab(value as "timeline" | "details")}
      />

      {activeTab === "timeline" && (
        <div className="mt-4 space-y-3">
          {daySchedule?.map((day) => {
            const status = getDayStatus(day);
            const isExpanded = selectedDay?.day === day.day;
            const handleToggle = () => setSelectedDay(isExpanded ? null : day);

            return (
              <Card
                key={day.day}
                className={`transition-all ${day.is_current ? "ring-2 ring-brand" : ""} ${day.is_overdue ? "border-danger-border" : ""}`}
              >
                <button
                  type="button"
                  onClick={handleToggle}
                  className="w-full flex flex-wrap items-center justify-between gap-3 p-3 text-left"
                  aria-expanded={isExpanded}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                      status === "completed" ? "bg-success-soft text-success" :
                      status === "current" ? "bg-brand-soft text-brand" :
                      status === "overdue" ? "bg-danger-soft text-danger" :
                      "bg-canvas text-muted"
                    }`}>
                      Day {day.day}
                    </div>
                    <div>
                      <p className="font-medium text-ink truncate">
                        {day.is_training_day ? "Training Day" : "Non-Training Day"}
                        <span className="mx-2 text-muted">·</span>
                        {formatDate(day.date)}
                        <span className="mx-2 text-muted">·</span>
                        {day.day_name}
                      </p>
                      <p className="text-xs text-muted">
                        {day.activities_completed}/{day.activities_total} activities
                        {day.required_total > 0 && ` · ${day.required_completed}/${day.required_total} required`}
                        {day.journal.is_required && ` · Journal: ${day.journal.is_complete ? "Done" : "Pending"}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {getStatusBadge(status)}
                    {day.is_overdue && <Icon name="alert" className="h-4 w-4 text-danger" title="Overdue" />}
                    {day.is_locked && <Icon name="lock" className="h-4 w-4 text-muted" title="Locked" />}
                    <Icon name={isExpanded ? "chevronUp" : "chevronDown"} className="h-4 w-4 text-muted transition-transform" />
                  </div>
                </button>

                {isExpanded && (
                  <div className="mt-4 space-y-3 pt-4 border-t border-line">
                    {day.activities.length === 0 ? (
                      <p className="text-sm text-muted">No scheduled activities for this day.</p>
                    ) : (
                      <div className="space-y-2">
                        {day.activities.map((activity) => {
                          const canOpen = !activity.is_locked;
                          const openActivity = () => {
                            if (canOpen) {
                              router.push(`/trainee/activities/${activity.id}`);
                            }
                          };
                          const handleActivityClick = (event: ReactMouseEvent) => {
                            event.stopPropagation();
                            openActivity();
                          };

                          return (
                            <div
                              key={activity.id}
                              role={canOpen ? "button" : undefined}
                              tabIndex={canOpen ? 0 : undefined}
                              onClick={handleActivityClick}
                              onKeyDown={(event) => {
                                if (canOpen && (event.key === "Enter" || event.key === " ")) {
                                  event.preventDefault();
                                  event.stopPropagation();
                                  openActivity();
                                }
                              }}
                              className={`rounded-lg border p-3 transition-colors ${
                                activity.status === "completed" ? "bg-success-soft/30 border-success-border" :
                                activity.is_overdue ? "bg-danger-soft/30 border-danger-border" :
                                activity.is_locked ? "opacity-60 cursor-not-allowed" :
                                "hover:border-brand/50 hover:bg-surface-low"
                              } ${canOpen ? "cursor-pointer focus:outline-none focus:ring-2 focus:ring-brand/30" : ""}`}
                            >
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <Badge status={activity.activity_type === "assessment" ? "info" : activity.activity_type === "deployment" ? "warning" : "pending"}>
                                      {activity.activity_type}
                                    </Badge>
                                    {activity.is_required && <Badge status="danger" className="text-[10px]">Required</Badge>}
                                    {activity.is_overdue && <Badge status="danger" className="text-[10px]">Overdue</Badge>}
                                    {activity.is_locked && <Badge status="pending" className="text-[10px]">Locked</Badge>}
                                  </div>
                                  <p className="mt-1 font-medium text-ink">{activity.title}</p>
                                  {activity.duration_hours && (
                                    <p className="text-xs text-muted">{activity.duration_hours} hours</p>
                                  )}
                                  {activity.description && (
                                    <p className="mt-1 text-sm text-muted">{activity.description}</p>
                                  )}
                                  {activity.resource_link && (
                                    <p className="mt-1 text-xs text-brand">
                                      Reference: {activity.resource_link}
                                    </p>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  {canOpen ? (
                                    <IconButton
                                      label={`${activity.status === "completed" ? "Review" : activity.status === "in_progress" ? "Resume" : "Open"} activity ${activity.code}`}
                                      variant="secondary"
                                      onClick={(event) => {
                                        event.stopPropagation();
                                        openActivity();
                                      }}
                                    >
                                      <Icon name={activity.status === "completed" ? "view" : "chevronRight"} className="h-4 w-4" />
                                    </IconButton>
                                  ) : (
                                    <Icon name="lock" className="h-4 w-4 text-muted" title="Locked until previous day is complete" />
                                  )}
                                  <span className={`text-sm font-medium ${
                                    activity.status === "completed" ? "text-success" :
                                    activity.is_overdue ? "text-danger" :
                                    activity.status === "in_progress" ? "text-brand-dark" :
                                    "text-muted"
                                  }`}>
                                    {activity.status === "completed" ? "Completed" :
                                    activity.is_locked ? "Locked" :
                                    activity.is_overdue ? "Overdue" :
                                    activity.status === "in_progress" ? "In Progress" :
                                    "Pending"}
                                  </span>
                                </div>
                              </div>
                              {activity.status !== "completed" && activity.completion_percent > 0 && (
                                <div className="mt-2 h-1.5 bg-canvas rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-brand transition-all"
                                    style={{ width: `${activity.completion_percent}%` }}
                                  />
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Journal */}
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={(event) => {
                        event.stopPropagation();
                        router.push(`/trainee/journals?day=${day.day}&open=1`);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          event.stopPropagation();
                          router.push(`/trainee/journals?day=${day.day}&open=1`);
                        }
                      }}
                      className={`cursor-pointer rounded-lg border p-3 transition-colors hover:border-brand/50 ${day.journal.is_overdue ? "bg-danger-soft/30 border-danger-border" : day.journal.is_complete ? "bg-success-soft/30 border-success-border" : ""}`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Icon name="journal" className="h-5 w-5 text-muted" />
                          <span className="font-medium text-ink">Daily Journal</span>
                          <Badge status={day.journal.is_required ? "danger" : "pending"}>
                            {day.journal.is_required ? "Required" : "Optional"}
                          </Badge>
                        </div>
                        <span className={`text-sm font-medium ${
                          day.journal.is_complete ? "text-success" :
                          day.journal.is_overdue ? "text-danger" :
                          "text-muted"
                        }`}>
                          {day.journal.is_complete ? "Submitted" :
                          day.journal.status === "draft" ? "Draft" :
                          day.journal.status === "in_progress" ? "In Progress" :
                          "Write Journal"}
                        </span>
                      </div>
                      {day.journal.submitted_at && (
                        <p className="mt-1 text-xs text-muted">Submitted: {formatDate(day.journal.submitted_at)}</p>
                      )}
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {activeTab === "details" && (
        <div className="mt-4">
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2" title="Training Schedule">
              <div className="space-y-2">
                {daySchedule?.map((day) => (
                  <div
                    key={day.day}
                    className={`rounded-lg border p-3 cursor-pointer transition-colors ${
                      day.is_current ? "ring-2 ring-brand bg-brand-soft/30" :
                      day.is_complete ? "bg-success-soft/30" :
                      day.is_overdue ? "bg-danger-soft/30 border-danger-border" :
                      "hover:bg-canvas"
                    }`}
                    onClick={() => { setActiveTab("timeline"); setSelectedDay(day); }}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                          day.is_complete ? "bg-success text-white" :
                          day.is_current ? "bg-brand text-white" :
                          day.is_overdue ? "bg-danger text-white" :
                          day.is_locked ? "bg-muted/20 text-muted" :
                          "bg-canvas text-muted"
                        }`}>
                          {day.day}
                        </div>
                        <div>
                          <p className="font-medium text-ink">Day {day.day}</p>
                          <p className="text-xs text-muted">{formatDate(day.date)} · {day.day_name}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge status={day.is_complete ? "active" : day.is_overdue ? "danger" : day.is_locked ? "pending" : "info"}>
                          {day.is_complete ? "Complete" : day.is_overdue ? "Overdue" : day.is_locked ? "Locked" : "Pending"}
                        </Badge>
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {day.activities.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          disabled={a.is_locked}
                          onClick={(event) => {
                            event.stopPropagation();
                            if (!a.is_locked) router.push(`/trainee/activities/${a.id}`);
                          }}
                          className={a.is_locked ? "cursor-not-allowed" : "hover:opacity-80"}
                          title={a.is_locked ? "Locked" : `Open ${a.title}`}
                        >
                          <Badge status={a.status === "completed" ? "active" : a.is_overdue ? "danger" : a.is_locked ? "pending" : "info"} className="text-[10px]">
                            {a.title.length > 25 ? a.title.slice(0, 25) + "…" : a.title}
                          </Badge>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card title="Progress Summary">
              <dl className="divide-y divide-line">
                <div className="flex justify-between py-3">
                  <dt className="text-sm text-muted">Overall Progress</dt>
                  <dd className="font-bold text-brand text-lg">{summary.overall_progress}%</dd>
                </div>
                <div className="flex justify-between py-3">
                  <dt className="text-sm text-muted">Days Completed</dt>
                  <dd className="font-medium text-ink">{summary.days_completed} / {summary.total_days}</dd>
                </div>
                <div className="flex justify-between py-3">
                  <dt className="text-sm text-muted">Days Overdue</dt>
                  <dd className="font-medium text-danger">{summary.days_overdue}</dd>
                </div>
                <div className="flex justify-between py-3">
                  <dt className="text-sm text-muted">Current Day</dt>
                  <dd className="font-medium text-ink">Day {current_day}</dd>
                </div>
                <div className="flex justify-between py-3">
                  <dt className="text-sm text-muted">Current Phase</dt>
                  <dd className="font-medium text-ink">{current_phase?.name ?? "—"}</dd>
                </div>
                <div className="flex justify-between py-3">
                  <dt className="text-sm text-muted">Started</dt>
                  <dd className="font-medium text-ink">{formatDate(enrollment.started_at)}</dd>
                </div>
                <div className="flex justify-between py-3">
                  <dt className="text-sm text-muted">Expected Completion</dt>
                  <dd className="font-medium text-ink">{formatDate(enrollment.expected_completion_date)}</dd>
                </div>
                {enrollment.original_expected_completion_date && enrollment.original_expected_completion_date !== enrollment.expected_completion_date && (
                  <div className="flex justify-between py-3">
                    <dt className="text-sm text-muted">Original Target</dt>
                    <dd className="font-medium text-muted">{formatDate(enrollment.original_expected_completion_date)}</dd>
                  </div>
                )}
              </dl>
            </Card>
          </div>
        </div>
      )}
    </PageShell>
  );
}