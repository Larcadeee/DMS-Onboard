"use client";

export const dynamic = 'force-dynamic';

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api/client";
import { useApi } from "@/lib/hooks";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/components/ui/Toast";
import { formatDate } from "@/lib/format";
import {
  Badge,
  Button,
  Card,
  ErrorState,
  Icon,
  IconButton,
  Modal,
  PageHeader,
  PageLoading,
  PageShell,
  SplitLayout,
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

export default function OnboardingPage() {
  const router = useRouter();
  const { user } = useAuth();
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<"timeline" | "details">("timeline");
  const [selectedDay, setSelectedDay] = useState<DaySchedule | null>(null);
  const [showStartModal, setShowStartModal] = useState(false);
  const [startDate, setStartDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [starting, setStarting] = useState(false);

  const schedule = useApi<ScheduleEnvelope>("/api/v1/my/schedule");
  const scheduleData = schedule.data?.schedule ?? null;

  // If no enrollment yet, show start onboarding screen
  const noEnrollment = schedule.error?.includes("No enrolment found") || schedule.error?.includes("No active enrolment");

  const handleStartOnboarding = async () => {
    setStarting(true);
    try {
      await api.post("/api/v1/my/start-onboarding", { start_date: startDate });
      toast.notify("Onboarding started successfully!");
      setShowStartModal(false);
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
    return (
      <PageShell>
        <PageHeader
          title="Start Onboarding"
          description="Click below to begin your 13-day Emergency Telecommunicator onboarding programme."
          actions={
            <Button variant="primary" onClick={() => setShowStartModal(true)}>
              <Icon name="flag" className="h-4 w-4" />
              Start Onboarding
            </Button>
          }
        />

        <Card className="max-w-2xl">
          <div className="space-y-4">
            <div className="rounded-lg border border-brand/20 bg-brand-soft p-4">
              <h3 className="font-semibold text-brand">Onboarding Programme Overview</h3>
              <p className="mt-1 text-sm text-ink-soft">
                This is a structured 13-day programme with 8 phases covering administrative orientation,
                organizational familiarization, systems training, emergency communications, practical exercises,
                supervised deployment, and competency assessment.
              </p>
            </div>

            <dl className="divide-y divide-line">
              <div className="flex justify-between py-3">
                <dt className="text-sm text-muted">Total Training Days</dt>
                <dd className="font-medium text-ink">13</dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-sm text-muted">Phases</dt>
                <dd className="font-medium text-ink">8</dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-sm text-muted">Programme</dt>
                <dd className="font-medium text-ink">ETC Onboarding 2026</dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-sm text-muted">Mode</dt>
                <dd className="font-medium text-ink">Sequential (Day 1 → Day 13)</dd>
              </div>
            </dl>

            <div className="rounded-md border border-warning-border bg-warning-soft p-4 text-sm text-warning">
              <strong>Important:</strong> You must complete all required activities for each day before
              the next day becomes accessible. Daily journal completion is required for each training day.
            </div>
          </div>
        </Card>

        <Modal open={showStartModal} title="Confirm Onboarding Start" onClose={() => setShowStartModal(false)}
          footer={
            <>
              <Button variant="secondary" onClick={() => setShowStartModal(false)}>Cancel</Button>
              <Button type="submit" form="start-form" loading={starting} disabled={starting}>
                {starting ? "Starting..." : "Start Onboarding"}
              </Button>
            </>
          }
        >
          <form id="start-form" onSubmit={(e) => { e.preventDefault(); handleStartOnboarding(); }} className="space-y-4">
            <p className="text-sm text-muted">
              This will initialize your individual 13-day schedule starting from the date below.
              Your supervisor will be notified.
            </p>
            <label className="flex flex-col gap-2 text-sm">
              <span className="font-medium text-ink">Onboarding Start Date</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
                className="h-10 rounded-md border border-line bg-canvas px-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                min={new Date().toISOString().split("T")[0]}
              />
            </label>
          </form>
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
                        {day.activities.map((activity) => (
                          <div
                            key={activity.id}
                            className={`rounded-lg border p-3 transition-colors ${
                              activity.status === "completed" ? "bg-success-soft/30 border-success-border" :
                              activity.is_overdue ? "bg-danger-soft/30 border-danger-border" :
                              activity.is_locked ? "opacity-60" : ""
                            }`}
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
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
                                {activity.materials.length > 0 && (
                                  <IconButton
                                    label={`Open activity ${activity.code}`}
                                    variant="secondary"
                                    onClick={() => router.push(`/trainee/activities/${activity.id}`)}
                                  >
                                    <Icon name="view" className="h-4 w-4" />
                                  </IconButton>
                                )}
                                <span className={`text-sm font-medium ${
                                  activity.status === "completed" ? "text-success" :
                                  activity.is_overdue ? "text-danger" :
                                  "text-muted"
                                }`}>
                                  {activity.status === "completed" ? "Completed" :
                                  activity.is_locked ? "Locked" :
                                  activity.is_overdue ? "Overdue" :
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
                        ))}
                      </div>
                    )}

                    {/* Journal */}
                    <div className={`rounded-lg border p-3 ${day.journal.is_overdue ? "bg-danger-soft/30 border-danger-border" : day.journal.is_complete ? "bg-success-soft/30 border-success-border" : ""}`}>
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
                          day.journal.status === "in_progress" ? "In Progress" :
                          "Not Started"}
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
                        <Badge key={a.id} status={a.status === "completed" ? "active" : a.is_overdue ? "danger" : a.is_locked ? "pending" : "info"} className="text-[10px]">
                          {a.title.length > 25 ? a.title.slice(0, 25) + "…" : a.title}
                        </Badge>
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