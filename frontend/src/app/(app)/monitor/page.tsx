"use client";

export const dynamic = 'force-dynamic';

import { useCallback, useState } from "react";
import { api, type Paginated } from "@/lib/api/client";
import { useApi, useDebounced } from "@/lib/hooks";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/components/ui/Toast";
import { formatDate, titleCase } from "@/lib/format";
import {
  Badge,
  Button,
  Card,
  DetailRow,
  EmptyState,
  Field,
  Icon,
  IconButton,
  Input,
  Modal,
  PageHeader,
  PageLoading,
  Select,
  Tabs,
} from "@/components/ui/Primitives";
import { DataTable } from "@/components/ui/DataTable";

interface EnrollmentRow {
  id: number;
  enrollment_number: string;
  trainee: { id: number | null; name: string | null; trainee_number: string | null; email: string | null };
  programme: { id: number; code: string; name: string } | null;
  trainer: { id: number; name: string } | null;
  supervisor: { id: number; name: string } | null;
  status: string;
  started_at: string | null;
  expected_completion_date: string | null;
  current_day: number;
  days_total: number;
  progress_percent: number;
  activities_completed: number;
  activities_total: number;
  journals_submitted: number;
  journals_total: number;
  is_overdue: boolean;
  current_phase: string | null;
}

interface ScheduleActivity {
  id: number;
  code: string;
  title: string;
  description?: string | null;
  duration_hours?: number | string | null;
  activity_type: string;
  location?: string | null;
  resource_link?: string | null;
  status: string;
  completion_percent: number;
  is_required: boolean;
  is_locked: boolean;
  is_overdue: boolean;
  completed_at?: string | null;
  materials: Array<{ id: number; title: string; document_type: string; status: string }>;
  phase?: string | null;
}

interface ScheduleDay {
  day: number;
  date: string;
  day_name: string;
  is_training_day: boolean;
  activities: ScheduleActivity[];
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
    submitted_at?: string | null;
  };
}

interface DetailProgress {
  progress?: number;
  modules_total?: number;
  modules_completed?: number;
  attendance_total?: number;
  attendance_present?: number;
  attendance_rate?: number;
  assessments_total?: number;
  assessments_passed?: number;
  assessments_pending?: number;
  competencies_total?: number;
  competencies_competent?: number;
  competencies_validated?: number;
  current_phase?: string | null;
  trainer?: string | null;
  supervisor?: string | null;
  outstanding?: string[];
}

interface DetailActivityProgress {
  id: number;
  status: string;
  activity?: {
    id: number;
    code?: string;
    title?: string;
    name?: string;
  } | null;
}

interface DetailPhaseProgress {
  id: number;
  status: string;
  phase?: { id: number; name?: string; display_name?: string } | null;
}

interface DetailAssessmentAttempt {
  id: number;
  score?: number | null;
  status?: string | null;
  assessment?: { id: number; title?: string } | null;
}

interface DetailCompetencyEvaluation {
  id: number;
  rating?: number | null;
  status?: string | null;
  competency?: { id: number; name?: string } | null;
}

interface DetailResponse {
  enrollment: {
    id: number;
    enrollment_number: string;
    status: string;
    started_at: string | null;
    completed_at?: string | null;
    remarks?: string | null;
    trainee?: {
      id?: number;
      trainee_number?: string | null;
      first_name?: string | null;
      last_name?: string | null;
      user?: { name?: string | null; email?: string | null } | null;
    } | null;
    programme?: { id: number; code: string; name: string; total_training_days?: number } | null;
    trainer?: { id: number; name: string } | null;
    supervisor?: { id: number; name: string } | null;
    activity_progress?: DetailActivityProgress[];
    phase_progress?: DetailPhaseProgress[];
    daily_journals?: Array<{ id: number; training_day: number; status: string }>;
    assessment_attempts?: DetailAssessmentAttempt[];
    competency_evaluations?: DetailCompetencyEvaluation[];
    // Tolerate camelCase payloads as well.
    activityProgress?: DetailActivityProgress[];
    phaseProgress?: DetailPhaseProgress[];
    dailyJournals?: Array<{ id: number; training_day: number; status: string }>;
    assessmentAttempts?: DetailAssessmentAttempt[];
    competencyEvaluations?: DetailCompetencyEvaluation[];
  };
  schedule: {
    programme: { id: number; name: string; code: string; total_training_days: number };
    enrollment: {
      id: number;
      enrollment_number: string;
      status: string;
      started_at: string | null;
      expected_completion_date: string;
      original_expected_completion_date?: string | null;
    };
    current_day: number;
    current_phase: { id: number; phase_number: number; name: string; progress_status: string } | null;
    schedule: ScheduleDay[];
    summary: { total_days: number; days_completed: number; days_overdue: number; overall_progress: number };
  };
  progress: DetailProgress;
}

type DetailTab = "overview" | "schedule" | "progress";

export default function MonitorPage() {
  const { can } = useAuth();
  const toast = useToast();
  const [filters, setFilters] = useState({ programme_id: "", supervisor_id: "", status: "", search: "" });
  const debouncedSearch = useDebounced(filters.search);
  const [detailModal, setDetailModal] = useState<{ enrollment: EnrollmentRow; detail: DetailResponse | null; loading: boolean } | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>("overview");
  const [adjustModal, setAdjustModal] = useState<{ enrollmentId: number; day: number; action: string; reason: string; newDate: string } | null>(null);
  const [adjusting, setAdjusting] = useState(false);

  const enrolments = useApi<Paginated<EnrollmentRow>>(
    "/api/v1/monitor/progress",
    {
      query: {
        programme_id: filters.programme_id || undefined,
        supervisor_id: filters.supervisor_id || undefined,
        status: filters.status || undefined,
        search: debouncedSearch.trim() || undefined,
      },
    }
  );

  const programmes = useApi<Paginated<{ id: number; code: string; name: string }>>("/api/v1/programmes");
  const supervisors = useApi<Array<{ id: number; name: string }>>("/api/v1/lookups/users?role=training_supervisor");

  const openDetail = useCallback(async (enrollment: EnrollmentRow) => {
    setDetailTab("overview");
    setDetailModal({ enrollment, detail: null, loading: true });
    try {
      const detailRes = await api.get<DetailResponse>(`/api/v1/monitor/enrollments/${enrollment.id}`);
      setDetailModal({ enrollment, detail: detailRes, loading: false });
    } catch (err) {
      toast.notify(err instanceof Error ? err.message : "Failed to load details.", "error");
      setDetailModal({ enrollment, detail: null, loading: false });
    }
  }, [toast]);

  const openAdjustModal = (enrollmentId: number, day: number, action: string) => {
    setAdjustModal({ enrollmentId, day, action, reason: "", newDate: new Date().toISOString().split("T")[0] });
  };

  const handleAdjust = async () => {
    if (!adjustModal) return;
    setAdjusting(true);
    try {
      await api.put(`/api/v1/monitor/enrollments/${adjustModal.enrollmentId}/schedule`, {
        day: adjustModal.day,
        action: adjustModal.action,
        new_date: adjustModal.action === "shift" ? adjustModal.newDate : undefined,
        reason: adjustModal.reason,
      });
      toast.notify("Schedule adjustment recorded.");
      const adjustedEnrollment = detailModal?.enrollment ?? null;
      setAdjustModal(null);
      await enrolments.refetch();
      if (detailModal && adjustedEnrollment) await openDetail(adjustedEnrollment);
    } catch (err) {
      toast.notify(err instanceof Error ? err.message : "Failed to adjust schedule.", "error");
    } finally {
      setAdjusting(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "ongoing": return "info";
      case "enrolled": return "pending";
      case "completed": return "active";
      case "pending_review": return "warning";
      case "transferred": return "info";
      case "suspended":
      case "on_hold": return "on_hold";
      case "withdrawn": return "danger";
      default: return "pending";
    }
  };

  const statusLabel = (status: string) => {
    if (status === "enrolled") return "Pending / Enrolled";
    return titleCase(status.replace(/_/g, " "));
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Onboarding Progress Monitor"
        description="Track all admitted trainees through their 13-day onboarding programme."
        breadcrumb="Training Management"
      />

      {/* Filters */}
      <Card>
        <form onSubmit={(e) => e.preventDefault()} className="flex flex-wrap items-end gap-3">
          <Field label="Search" className="min-w-64">
            <Input
              placeholder="Search trainee name, email, or number..."
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
            />
          </Field>
          <Field label="Programme" className="min-w-56">
            <Select value={filters.programme_id} onChange={(e) => setFilters({ ...filters, programme_id: e.target.value })}>
              <option value="">All Programmes</option>
              {(programmes.data?.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.code} — {p.name}</option>)}
            </Select>
          </Field>
          <Field label="Supervisor" className="min-w-56">
            <Select value={filters.supervisor_id} onChange={(e) => setFilters({ ...filters, supervisor_id: e.target.value })}>
              <option value="">All Supervisors</option>
              {(Array.isArray(supervisors.data) ? supervisors.data : []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </Field>
          <Field label="Status" className="min-w-40">
            <Select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
              <option value="">All</option>
              <option value="enrolled">Enrolled</option>
              <option value="ongoing">Ongoing</option>
              <option value="pending_review">Pending Review</option>
              <option value="completed">Completed</option>
              <option value="transferred">Transferred</option>
              <option value="withdrawn">Withdrawn</option>
              <option value="suspended">Suspended</option>
            </Select>
          </Field>
        </form>
      </Card>

      {/* Table */}
      <Card>
        <DataTable
          rows={enrolments.data?.data ?? []}
          loading={enrolments.loading}
          error={enrolments.error}
          onRetry={enrolments.refetch}
          columns={[
            { key: "enrollment_number", label: "Enrollment", render: (row) => <span className="font-mono text-xs">{row.enrollment_number}</span> },
            {
              key: "trainee",
              label: "Trainee",
              render: (row) => (
                <div>
                  <p className="font-medium text-ink">{row.trainee.name ?? "—"}</p>
                  <p className="text-xs text-muted">
                    {row.trainee.trainee_number ?? "—"} · {row.trainee.email ?? "—"}
                  </p>
                </div>
              ),
            },
            {
              key: "programme",
              label: "Programme",
              render: (row) => row.programme ? (
                <span className="text-sm font-medium text-ink">{row.programme.code} — {row.programme.name}</span>
              ) : "—",
            },
            { key: "current_phase", label: "Current Phase", render: (row) => row.current_phase ?? "—" },
            { key: "current_day", label: "Day", render: (row) => `Day ${row.current_day} / ${row.days_total}` },
            {
              key: "progress_percent",
              label: "Progress",
              render: (row) => (
                <div className="flex items-center gap-2 w-40">
                  <div className="flex-1 h-2 bg-canvas rounded-full overflow-hidden">
                    <div className="h-full bg-brand transition-all" style={{ width: `${Math.min(100, Math.max(0, row.progress_percent))}%` }} />
                  </div>
                  <span className="text-sm font-medium tabular-nums text-ink">{Math.round(row.progress_percent)}%</span>
                </div>
              ),
            },
            { key: "activities_completed", label: "Activities", render: (row) => `${row.activities_completed}/${row.activities_total}` },
            { key: "journals_submitted", label: "Journals", render: (row) => `${row.journals_submitted}/${row.journals_total}` },
            {
              key: "status",
              label: "Status",
              render: (row) => (
                <Badge status={getStatusBadge(row.status)}>
                  {statusLabel(row.status)}
                </Badge>
              ),
            },
            {
              key: "is_overdue",
              label: "Overdue",
              render: (row) => row.is_overdue ? <Badge status="danger">Yes</Badge> : <Badge status="active">No</Badge>,
            },
            { key: "expected_completion_date", label: "Expected Completion", render: (row) => formatDate(row.expected_completion_date) },
            {
              key: "actions",
              label: "Actions",
              render: (row) => (
                <div className="flex flex-wrap items-center gap-1">
                  <IconButton label="View enrollment details" onClick={() => openDetail(row)}>
                    <Icon name="view" className="h-4 w-4" />
                  </IconButton>
                  {can("trainees.update") && ["ongoing", "enrolled"].includes(row.status) && (
                    <IconButton label="Adjust training schedule" onClick={() => openAdjustModal(row.id, row.current_day, "add_off_day")}>
                      <Icon name="schedule" className="h-4 w-4" />
                    </IconButton>
                  )}
                </div>
              ),
            },
          ]}
          emptyTitle="No enrolments found"
          emptyIcon="flag"
          emptyDescription="Admitted trainees will appear here once they start onboarding."
        />
      </Card>

      {/* Detail Modal */}
      <Modal
        open={Boolean(detailModal)}
        title={detailModal ? `Trainee Detail: ${detailModal.enrollment.trainee.name ?? detailModal.enrollment.enrollment_number}` : ""}
        onClose={() => setDetailModal(null)}
        wide
      >
        {detailModal?.loading ? (
          <PageLoading label="Loading trainee detail" />
        ) : detailModal?.detail ? (
          <div className="space-y-4">
            <Tabs
              tabs={[
                { value: "overview", label: "Overview" },
                { value: "schedule", label: "Schedule", count: detailModal.detail.schedule?.schedule?.length },
                { value: "progress", label: "Progress" },
              ]}
              value={detailTab}
              onChange={(value) => setDetailTab(value as DetailTab)}
            />

            {detailTab === "overview" && (() => {
              const detail = detailModal.detail;
              const row = detailModal.enrollment;
              const raw = detail.enrollment;
              const rawTrainee = raw?.trainee;
              const traineeName = rawTrainee?.user?.name
                || [rawTrainee?.first_name, rawTrainee?.last_name].filter(Boolean).join(" ")
                || row.trainee.name
                || "—";
              const traineeNumber = rawTrainee?.trainee_number ?? row.trainee.trainee_number ?? "";
              const traineeEmail = rawTrainee?.user?.email ?? row.trainee.email ?? "—";
              const programme = raw?.programme ?? row.programme;
              const scheduleSummary = detail.schedule?.summary;
              const progress = detail.progress ?? {};
              const status = raw?.status ?? row.status;
              const startedAt = raw?.started_at ?? row.started_at;
              return (
                <dl className="divide-y divide-line">
                  <DetailRow label="Enrollment" value={raw?.enrollment_number ?? row.enrollment_number} />
                  <DetailRow label="Trainee" value={`${traineeName}${traineeNumber ? ` (${traineeNumber})` : ""}`} />
                  <DetailRow label="Email" value={traineeEmail} />
                  <DetailRow label="Programme" value={programme ? `${programme.code} — ${programme.name}` : "—"} />
                  <DetailRow label="Status" value={<Badge status={getStatusBadge(status)}>{statusLabel(status)}</Badge>} />
                  <DetailRow label="Current Phase" value={detail.schedule?.current_phase ? `Phase ${detail.schedule.current_phase.phase_number}: ${detail.schedule.current_phase.name}` : row.current_phase ?? "—"} />
                  <DetailRow label="Current Day" value={`Day ${detail.schedule?.current_day ?? row.current_day} of ${row.days_total}`} />
                  <DetailRow label="Started" value={formatDate(startedAt)} />
                  <DetailRow label="Expected Completion" value={formatDate(detail.schedule?.enrollment?.expected_completion_date ?? row.expected_completion_date)} />
                  <DetailRow label="Activity Completion" value={`${Math.round(row.progress_percent)}%`} />
                  <DetailRow label="Weighted Progress" value={`${Math.round(progress.progress ?? row.progress_percent)}%`} />
                  <DetailRow label="Activities" value={`${row.activities_completed} / ${row.activities_total} required activities completed`} />
                  <DetailRow label="Journals" value={`${row.journals_submitted} / ${row.journals_total} submitted`} />
                  <DetailRow label="Schedule Summary" value={scheduleSummary ? `${scheduleSummary.days_completed} of ${scheduleSummary.total_days} days complete · ${scheduleSummary.days_overdue} overdue` : "—"} />
                  <DetailRow label="Trainer" value={raw?.trainer?.name ?? row.trainer?.name ?? progress.trainer ?? "—"} />
                  <DetailRow label="Supervisor" value={raw?.supervisor?.name ?? row.supervisor?.name ?? progress.supervisor ?? "—"} />
                  <DetailRow label="Overdue" value={row.is_overdue ? <Badge status="danger">Yes</Badge> : <Badge status="active">No</Badge>} />
                </dl>
              );
            })()}

            {detailTab === "schedule" && (() => {
              const days = detailModal.detail.schedule?.schedule ?? [];
              if (days.length === 0) {
                return <EmptyState icon="schedule" title="No schedule available" description="This enrolment does not have a generated schedule yet." />;
              }
              return (
                <div className="space-y-3">
                  {days.map((day) => (
                    <div
                      key={day.day}
                      className={`rounded-lg border p-3 ${day.is_current ? "border-brand bg-brand-soft/30" : day.is_overdue ? "border-danger-border bg-danger-soft/20" : "border-line"}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-medium text-ink">Day {day.day} · {formatDate(day.date)} · {day.day_name}</p>
                          <p className="text-xs text-muted">
                            {day.activities_completed}/{day.activities_total} activities completed
                            {day.required_total > 0 && ` · ${day.required_completed}/${day.required_total} required`}
                            {!day.is_training_day && " · Non-training day"}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {day.is_current && <Badge status="info">Current</Badge>}
                          {day.is_complete && <Badge status="active">Complete</Badge>}
                          {day.is_overdue && <Badge status="danger">Overdue</Badge>}
                          {day.is_locked && <Badge status="pending">Locked</Badge>}
                        </div>
                      </div>
                      {day.activities.length > 0 && (
                        <ul className="mt-2 space-y-1.5">
                          {day.activities.map((activity) => (
                            <li key={activity.id} className="rounded-md border border-line bg-surface px-2.5 py-2 text-xs">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-medium text-ink">{activity.code} · {activity.title}</span>
                                <span className="flex flex-wrap items-center gap-1">
                                  {activity.duration_hours !== null && activity.duration_hours !== undefined && (
                                    <span className="text-muted">{Number(activity.duration_hours)}h</span>
                                  )}
                                  <Badge status={activity.status === "completed" ? "active" : activity.is_overdue ? "danger" : "pending"}>
                                    {titleCase(activity.status.replace(/_/g, " "))}
                                  </Badge>
                                </span>
                              </div>
                              {activity.description && <p className="mt-1 text-muted">{activity.description}</p>}
                              {activity.resource_link && <p className="mt-1 text-brand">Reference: {activity.resource_link}</p>}
                              {activity.materials.length > 0 && (
                                <p className="mt-1 text-muted">
                                  Materials: {activity.materials.map((material) => material.title).join(", ")}
                                </p>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                      <p className="mt-2 text-xs text-muted">
                        Daily journal: {day.journal.is_complete ? "Submitted" : titleCase(day.journal.status.replace(/_/g, " "))}
                      </p>
                    </div>
                  ))}
                </div>
              );
            })()}

            {detailTab === "progress" && (() => {
              const detail = detailModal.detail;
              const row = detailModal.enrollment;
              const raw = detail.enrollment;
              const progress = detail.progress ?? {};
              const outstanding = progress.outstanding ?? [];
              const phaseProgress = raw?.phase_progress ?? raw?.phaseProgress ?? [];
              const assessmentAttempts = raw?.assessment_attempts ?? raw?.assessmentAttempts ?? [];
              const competencyEvaluations = raw?.competency_evaluations ?? raw?.competencyEvaluations ?? [];
              const activityProgress = raw?.activity_progress ?? raw?.activityProgress ?? [];
              return (
                <div className="space-y-4">
                  <dl className="divide-y divide-line">
                    <DetailRow label="Overall Progress" value={`${Math.round(progress.progress ?? row.progress_percent)}%`} />
                    <DetailRow label="Activities" value={`${progress.modules_completed ?? row.activities_completed} / ${progress.modules_total ?? row.activities_total}`} />
                    <DetailRow label="Attendance" value={`${progress.attendance_present ?? 0} / ${progress.attendance_total ?? 0} (${progress.attendance_rate ?? 0}%)`} />
                    <DetailRow label="Assessments" value={`${progress.assessments_passed ?? 0} passed · ${progress.assessments_pending ?? 0} pending · ${progress.assessments_total ?? 0} total`} />
                    <DetailRow label="Competencies" value={`${progress.competencies_validated ?? 0} validated · ${progress.competencies_competent ?? 0} competent · ${progress.competencies_total ?? 0} required`} />
                  </dl>

                  {outstanding.length > 0 && (
                    <div>
                      <h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.08em] text-muted">Outstanding Requirements</h3>
                      <ul className="list-inside list-disc space-y-1 text-sm text-ink-soft">
                        {outstanding.map((item, index) => <li key={index}>{item}</li>)}
                      </ul>
                    </div>
                  )}

                  {phaseProgress.length > 0 && (
                    <div>
                      <h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.08em] text-muted">Phase Progress</h3>
                      <div className="space-y-1.5">
                        {phaseProgress.map((phase) => (
                          <div key={phase.id} className="flex items-center justify-between rounded-md border border-line px-3 py-2 text-sm">
                            <span className="text-ink">{phase.phase?.display_name ?? phase.phase?.name ?? `Phase #${phase.id}`}</span>
                            <Badge status={phase.status === "completed" || phase.status === "approved" ? "active" : "pending"}>
                              {titleCase(phase.status.replace(/_/g, " "))}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {assessmentAttempts.length > 0 && (
                    <div>
                      <h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.08em] text-muted">Assessment Attempts</h3>
                      <div className="space-y-1.5">
                        {assessmentAttempts.map((attempt) => (
                          <div key={attempt.id} className="flex items-center justify-between rounded-md border border-line px-3 py-2 text-sm">
                            <span className="text-ink">{attempt.assessment?.title ?? `Assessment #${attempt.id}`}</span>
                            <span className="text-muted">{attempt.score ?? "—"} · {titleCase((attempt.status ?? "").replace(/_/g, " "))}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {competencyEvaluations.length > 0 && (
                    <div>
                      <h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.08em] text-muted">Competency Evaluations</h3>
                      <div className="space-y-1.5">
                        {competencyEvaluations.map((evaluation) => (
                          <div key={evaluation.id} className="flex items-center justify-between rounded-md border border-line px-3 py-2 text-sm">
                            <span className="text-ink">{evaluation.competency?.name ?? `Competency #${evaluation.id}`}</span>
                            <span className="text-muted">Rating {evaluation.rating ?? "—"} · {titleCase((evaluation.status ?? "").replace(/_/g, " "))}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activityProgress.length > 0 && (
                    <div>
                      <h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.08em] text-muted">Activity Progress</h3>
                      <div className="space-y-1.5">
                        {activityProgress.slice(0, 20).map((item) => (
                          <div key={item.id} className="flex items-center justify-between gap-3 rounded-md border border-line px-3 py-2 text-sm">
                            <span className="min-w-0 truncate text-ink">{item.activity?.code ? `${item.activity.code} · ` : ""}{item.activity?.title ?? item.activity?.name ?? `Activity #${item.id}`}</span>
                            <Badge status={item.status === "completed" ? "active" : "pending"}>
                              {titleCase(item.status.replace(/_/g, " "))}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        ) : (
          <p className="text-center text-muted py-8">Failed to load details.</p>
        )}
      </Modal>

      {/* Adjust Schedule Modal */}
      <Modal
        open={Boolean(adjustModal)}
        title={adjustModal ? `Adjust Schedule — Day ${adjustModal.day}` : ""}
        onClose={() => setAdjustModal(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setAdjustModal(null)}>Cancel</Button>
            <Button type="submit" form="adjust-form" loading={adjusting} disabled={adjusting}>
              {adjusting ? "Saving..." : "Save Adjustment"}
            </Button>
          </>
        }
      >
        <form id="adjust-form" onSubmit={(e) => { e.preventDefault(); handleAdjust(); }} className="space-y-4">
          <Field label="Action">
            <Select value={adjustModal?.action ?? "add_off_day"} onChange={(e) => setAdjustModal({ ...adjustModal!, action: e.target.value })}>
              <option value="add_off_day">Add Off Day</option>
              <option value="remove_off_day">Remove Off Day</option>
              <option value="shift">Shift Schedule</option>
            </Select>
          </Field>
          {adjustModal?.action === "shift" && (
            <Field label="New Date">
              <Input type="date" value={adjustModal?.newDate ?? ""} onChange={(e) => setAdjustModal({ ...adjustModal!, newDate: e.target.value })} />
            </Field>
          )}
          <Field label="Reason" required>
            <Input
              required
              value={adjustModal?.reason ?? ""}
              onChange={(e) => setAdjustModal({ ...adjustModal!, reason: e.target.value })}
              placeholder="Enter reason for schedule adjustment"
            />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
