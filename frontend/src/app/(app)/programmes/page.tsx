"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, type Paginated } from "@/lib/api/client";
import { useApi } from "@/lib/hooks";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/components/ui/Toast";
import { formatDate, titleCase } from "@/lib/format";
import { Badge, Button, Card, EmptyState, ErrorState, Field, Icon, IconButton, Input, Modal, PageHeader, PageLoading, ScheduleDayPicker, Select, Tabs, Textarea } from "@/components/ui";

interface ActivityMaterial {
  id: number;
  title: string;
  description?: string | null;
  document_type: string;
  file_path?: string | null;
  original_filename?: string | null;
  external_url?: string | null;
  status: string;
}

interface Activity {
  id: number;
  code: string;
  title: string;
  description?: string | null;
  remarks?: string | null;
  learning_objectives?: string[];
  activity_steps?: string[];
  activity_type: string;
  location?: string | null;
  verification_method?: string | null;
  resource_link?: string | null;
  duration_hours?: number | string | null;
  estimated_minutes?: number | null;
  process_owner?: { id: number; name: string } | null;
  scheduled_days: number[];
  is_required: boolean;
  is_active: boolean;
  sort_order: number;
  materials?: ActivityMaterial[];
}

interface Phase {
  id: number;
  phase_number: number;
  name: string;
  display_name: string;
  description?: string;
  custom_name?: string | null;
  sort_order: number;
  total_duration_hours?: number | null;
  training_days: number[];
  activities: Activity[];
  activities_count: number;
}

interface Programme {
  id: number;
  code: string;
  name: string;
  description?: string;
  total_training_days: number;
  start_date?: string;
  end_date?: string;
  status: string;
  is_active: boolean;
  phases_count: number;
  activities_count: number;
  total_duration_hours?: number | null;
  created_by?: string;
  created_at: string;
  my_admission?: {
    id: number;
    status: string;
    admission_date?: string | null;
    admitted_at?: string | null;
    remarks?: string | null;
  } | null;
}

interface ProgrammeResponse {
  programme: Programme;
  phases: Phase[];
  my_admission?: {
    id: number;
    status: string;
    admission_date?: string | null;
    admitted_at?: string | null;
    remarks?: string | null;
  } | null;
}

interface AdmissionRow {
  id: number;
  status: string;
  admission_date: string | null;
  trainee?: {
    id: number;
    trainee_number?: string;
    first_name?: string;
    last_name?: string;
    user?: { name?: string; email?: string };
  } | null;
  enrollment?: { id: number; enrollment_number: string; status: string } | null;
}

function parseLines(value: unknown): string[] {
  return String(value ?? "")
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export default function ProgrammesPage() {
  const { can } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const manage = can("programs.update");
  const canViewAdmissions = can("trainees.view");
  const canAdmit = can("trainees.create");
  // Trainees (and other roles without staff programme visibility) get a
  // read-only catalogue with a separate detail modal instead of the full
  // management structure rendered inline.
  const traineeCatalogue = !manage && !canViewAdmissions;
  const staffStructure = manage || canViewAdmissions;
  const [applying, setApplying] = useState(false);
  const [programmeId, setProgrammeId] = useState("");
  const [viewProgrammeId, setViewProgrammeId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<"structure" | "admissions">("structure");
  const [modal, setModal] = useState<{ type: "programme" | "phase" | "activity"; phaseId?: number; id?: number } | null>(null);
  const [form, setForm] = useState<Record<string, string | boolean | number | number[] | null>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [admissionDate, setAdmissionDate] = useState(() => new Date().toISOString().split("T")[0]);

  const programmes = useApi<Paginated<Programme>>("/api/v1/programmes?per_page=100");
  const programme = useApi<ProgrammeResponse>(staffStructure && programmeId ? `/api/v1/programmes/${programmeId}` : null);
  const viewedProgramme = useApi<ProgrammeResponse>(viewProgrammeId ? `/api/v1/programmes/${viewProgrammeId}` : null);
  const admissions = useApi<Paginated<AdmissionRow>>(
    canViewAdmissions && programme.data ? `/api/v1/programmes/${programme.data.programme.id}/admissions` : null
  );

  useEffect(() => {
    if (!staffStructure || programmeId || !programmes.data?.data.length) return;
    const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
    const requested = params?.get("programme") ?? null;
    setProgrammeId(requested ?? String(programmes.data.data[0].id));
    if (params?.get("tab") === "admissions") setActiveTab("admissions");
  }, [staffStructure, programmes.data, programmeId]);

  const reload = useCallback(async () => {
    await programme.refetch();
    await programmes.refetch();
  }, [programme, programmes]);

  function openProgramme(existing?: Programme) {
    setError("");
    setForm({
      code: existing?.code ?? "",
      name: existing?.name ?? "",
      description: existing?.description ?? "",
      objectives: "",
      target_participants: "",
      total_training_days: existing?.total_training_days ?? 13,
      start_date: existing?.start_date ?? "",
      end_date: existing?.end_date ?? "",
      status: existing?.status ?? "draft",
      is_active: existing?.is_active ?? true,
    });
    setModal({ type: "programme", id: existing?.id });
  }

  function openPhase(phaseId: number, existing?: Phase) {
    setError("");
    setForm({
      phase_number: existing?.phase_number ?? (programme.data?.phases.length ?? 0) + 1,
      name: existing?.name ?? "",
      description: existing?.description ?? "",
      custom_name: existing?.custom_name ?? "",
      sort_order: existing?.sort_order ?? 0,
    });
    setModal({ type: "phase", phaseId, id: existing?.id });
  }

  function openActivity(phaseId: number, existing?: Activity) {
    setError("");
    setForm({
      phase_id: String(phaseId),
      code: existing?.code ?? "",
      title: existing?.title ?? "",
      description: existing?.description ?? "",
      remarks: existing?.remarks ?? "",
      learning_objectives: (existing?.learning_objectives ?? []).join("\n"),
      activity_steps: (existing?.activity_steps ?? []).join("\n"),
      activity_type: existing?.activity_type ?? "training",
      location: existing?.location ?? "",
      verification_method: existing?.verification_method ?? "",
      resource_link: existing?.resource_link ?? "",
      duration_hours: existing?.duration_hours ?? "",
      process_owner_id: existing?.process_owner?.id ?? "",
      estimated_minutes: existing?.estimated_minutes ?? "",
      sort_order: existing?.sort_order ?? 0,
      is_required: existing?.is_required ?? true,
      is_active: existing?.is_active ?? true,
      training_days: existing?.scheduled_days ?? [],
    });
    setModal({ type: "activity", phaseId, id: existing?.id });
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!modal) return;
    setSaving(true);
    setError("");

    try {
      if (modal.type === "programme") {
        const payload = {
          code: form.code,
          name: form.name,
          description: form.description,
          total_training_days: Number(form.total_training_days),
          start_date: form.start_date || null,
          end_date: form.end_date || null,
          status: form.status,
          is_active: Boolean(form.is_active),
        };
        if (modal.id) await api.put(`/api/v1/programmes/${modal.id}`, payload);
        else await api.post("/api/v1/programmes", payload);
      }

      if (modal.type === "phase") {
        const payload = {
          phase_number: Number(form.phase_number),
          name: form.name,
          description: form.description,
          custom_name: form.custom_name || null,
          sort_order: Number(form.sort_order),
        };
        if (modal.id) await api.put(`/api/v1/programme-phases/${modal.id}`, payload);
        else await api.post(`/api/v1/programmes/${modal.phaseId}/phases`, payload);
      }

      if (modal.type === "activity") {
        const durationValue = form.duration_hours;
        const ownerValue = form.process_owner_id;
        const payload = {
          code: form.code,
          title: form.title,
          description: form.description,
          remarks: form.remarks,
          learning_objectives: parseLines(form.learning_objectives),
          activity_steps: parseLines(form.activity_steps),
          activity_type: form.activity_type,
          location: form.location,
          verification_method: form.verification_method,
          resource_link: form.resource_link,
          duration_hours: durationValue === "" || durationValue === null || durationValue === undefined ? null : Number(durationValue),
          process_owner_id: ownerValue === "" || ownerValue === null || ownerValue === undefined ? null : Number(ownerValue),
          estimated_minutes: form.estimated_minutes === "" || form.estimated_minutes === null || form.estimated_minutes === undefined ? null : Number(form.estimated_minutes),
          sort_order: Number(form.sort_order),
          is_required: Boolean(form.is_required),
          is_active: Boolean(form.is_active),
          training_days: Array.isArray(form.training_days) ? form.training_days : [],
        };
        if (modal.id) await api.put(`/api/v1/programme-activities/${modal.id}`, payload);
        else await api.post(`/api/v1/programme-phases/${modal.phaseId}/activities`, payload);
      }

      toast.notify("Saved successfully.");
      setModal(null);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(type: string, id: number) {
    if (!window.confirm("Archive or delete this item?")) return;

    try {
      const endpoint = type === "programme" ? "programmes" : type === "phase" ? "programme-phases" : "programme-activities";
      await api.delete(`/api/v1/${endpoint}/${id}`);
      toast.notify("Item archived.");
      if (type === "programme") {
        await programmes.refetch();
        const remaining = programmes.data?.data ?? [];
        const next = remaining.find((item) => item.id !== id);
        setProgrammeId(next ? String(next.id) : "");
      } else {
        await reload();
      }
    } catch (err) {
      toast.notify(err instanceof Error ? err.message : "Unable to delete item.", "error");
    }
  }

  async function applyToProgramme(target: Programme) {
    setApplying(true);

    try {
      await api.post(`/api/v1/programmes/${target.id}/apply`, {});
      toast.notify("Application submitted for review.");
      // Ensure the new admission status is persisted before leaving the page.
      await programmes.refetch();
      router.push("/trainee/onboarding");
    } catch (err) {
      toast.notify(err instanceof Error ? err.message : "Unable to submit application.", "error");
    } finally {
      setApplying(false);
    }
  }

  if (traineeCatalogue) {
    const list = programmes.data?.data ?? [];
    const viewed = viewedProgramme.data;

    return (
      <>
        <div className="space-y-5">
          <PageHeader
            title="Available Programmes"
            description="Browse the onboarding programmes published by your section. Inspect a programme before applying."
            breadcrumb="Training Management"
          />

          {programmes.loading && !programmes.data && <PageLoading label="Loading programmes" />}
          {programmes.error && <ErrorState message={programmes.error} onRetry={programmes.refetch} />}

          {!programmes.loading && programmes.data && list.length === 0 && (
            <Card>
              <EmptyState
                icon="program"
                title="No programmes available"
                description="Check back once an administrator publishes an onboarding programme."
              />
            </Card>
          )}

          <div className="space-y-3">
            {list.map((item) => {
              const admission = item.my_admission;
              const canApply = !admission || admission.status === "rejected";
              const admissionLabel = admission
                ? admission.status === "pending"
                  ? "Application Pending"
                  : admission.status === "admitted"
                    ? "Admitted"
                    : "Application Rejected"
                : null;

              return (
                <Card key={item.id}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-[11px] text-muted">{item.code}</p>
                      <h2 className="font-display text-base font-semibold text-ink">{item.name}</h2>
                      {item.description && <p className="mt-1 max-w-3xl text-sm text-muted">{item.description}</p>}
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <Badge status={item.status}>{titleCase(item.status)}</Badge>
                        <Badge status="info">{item.total_training_days} training days</Badge>
                        {item.phases_count != null && <Badge status="pending">{item.phases_count} phases</Badge>}
                        {item.total_duration_hours != null && <Badge status="pending">{Number(item.total_duration_hours)}h</Badge>}
                        {admission && <Badge status={admission.status}>{admissionLabel}</Badge>}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <Button size="sm" variant="secondary" onClick={() => setViewProgrammeId(item.id)}>
                        <Icon name="view" className="h-4 w-4" />
                        View
                      </Button>
                      {admission?.status === "admitted" ? (
                        <Button size="sm" onClick={() => router.push(`/trainee/onboarding?programme=${item.id}`)}>
                          <Icon name="flag" className="h-4 w-4" />
                          Continue Onboarding
                        </Button>
                      ) : canApply && (
                        <Button size="sm" loading={applying} onClick={() => applyToProgramme(item)}>
                          {admission?.status === "rejected" ? "Re-apply" : "Apply"}
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>

        <Modal
          open={viewProgrammeId !== null}
          title="Programme Details"
          description={viewed ? `${viewed.programme.code} · ${viewed.programme.name}` : undefined}
          onClose={() => setViewProgrammeId(null)}
          wide
          footer={<Button variant="secondary" onClick={() => setViewProgrammeId(null)}>Close</Button>}
        >
          {viewedProgramme.loading && !viewed ? (
            <PageLoading label="Loading programme structure" />
          ) : viewedProgramme.error ? (
            <ErrorState message={viewedProgramme.error} onRetry={viewedProgramme.refetch} />
          ) : viewed ? (
            <div className="space-y-5">
              <section className="rounded-lg border border-line bg-surface-low p-4">
                <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-muted">Programme</p>
                <h3 className="mt-1 font-display text-lg font-semibold text-ink">{viewed.programme.name}</h3>
                <p className="mt-1 text-sm text-ink-soft">{viewed.programme.description || "No description provided."}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Badge status="active">{viewed.programme.total_training_days} training days</Badge>
                  {viewed.programme.total_duration_hours != null && (
                    <Badge status="info">{Number(viewed.programme.total_duration_hours)}h total</Badge>
                  )}
                  {viewed.programme.start_date && (
                    <Badge status="pending">Starts {formatDate(viewed.programme.start_date)}</Badge>
                  )}
                  {viewed.programme.end_date && (
                    <Badge status="pending">Ends {formatDate(viewed.programme.end_date)}</Badge>
                  )}
                </div>
              </section>

              <section className="space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Phases, Modules and Activities</h4>
                {viewed.phases.length === 0 ? (
                  <EmptyState icon="layers" title="No phases published" description="This programme does not have any phases yet." />
                ) : (
                  viewed.phases.map((phase) => (
                    <div key={phase.id} className="rounded-lg border border-line p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-medium text-ink">Phase {phase.phase_number} · {phase.display_name}</p>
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
                    </div>
                  ))
                )}
              </section>
            </div>
          ) : null}
        </Modal>
      </>
    );
  }

  return (
    <>
      <div className="space-y-5">
        <PageHeader
          title="Onboarding Programmes"
          description="Manage programmes, phases, activities, and trainee admissions."
          breadcrumb="Training Management"
          actions={manage && (
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => openProgramme()}>
                <Icon name="add" className="h-4 w-4" /> Add Programme
              </Button>
              {programme.data && (
                <Button variant="secondary" onClick={() => openPhase(programme.data!.programme.id)}>
                  <Icon name="add" className="h-4 w-4" /> Add Phase
                </Button>
              )}
            </div>
          )}
        />

        {programmes.loading && !programmes.data && <PageLoading label="Loading programmes" />}
        {programmes.error && <ErrorState message={programmes.error} onRetry={programmes.refetch} />}

        <Card>
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Programme" className="min-w-72">
              <Select value={programmeId} onChange={(e) => { setProgrammeId(e.target.value); setActiveTab("structure"); }}>
                {(programmes.data?.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.code} — {p.name}</option>)}
              </Select>
            </Field>
            {programme.data && (
              <>
                <Badge status={programme.data.programme.status}>{titleCase(programme.data.programme.status)}</Badge>
                <Badge status={programme.data.programme.is_active ? "active" : "pending"}>
                  {programme.data.programme.is_active ? "Active" : "Inactive"}
                </Badge>
                {manage && (
                  <div className="flex flex-wrap gap-1">
                    <IconButton label="Edit programme" onClick={() => openProgramme(programme.data!.programme)}>
                      <Icon name="edit" className="h-4 w-4" />
                    </IconButton>
                    <IconButton label="Archive programme" variant="danger-ghost" onClick={() => remove("programme", programme.data!.programme.id)}>
                      <Icon name="archive" className="h-4 w-4" />
                    </IconButton>
                  </div>
                )}
                {!manage && !canViewAdmissions && programme.data && (
                  <div className="ml-auto flex items-center gap-2">
                    {programme.data.my_admission ? (
                      <Badge status={programme.data.my_admission.status}>
                        {programme.data.my_admission.status === "pending"
                          ? "Application Pending"
                          : programme.data.my_admission.status === "admitted"
                            ? "Admitted"
                            : "Application Rejected"}
                      </Badge>
                    ) : null}
                    {(!programme.data.my_admission || programme.data.my_admission.status === "rejected") && (
                      <Button
                        size="sm"
                        loading={applying}
                        onClick={async () => {
                          setApplying(true);
                          try {
                            await api.post(`/api/v1/programmes/${programme.data!.programme.id}/apply`, {});
                            toast.notify("Application submitted for review.");
                            await programme.refetch();
                            await programmes.refetch();
                          } catch (err) {
                            toast.notify(err instanceof Error ? err.message : "Unable to submit application.", "error");
                          } finally {
                            setApplying(false);
                          }
                        }}
                      >
                        {programme.data.my_admission?.status === "rejected" ? "Re-apply" : "Apply"}
                      </Button>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </Card>

        {!programmes.loading && programmes.data && programmes.data.data.length === 0 && (
          <Card>
            <EmptyState icon="program"
              title="No programmes configured"
              description="Use the Add Programme button to create the first onboarding programme."
            />
          </Card>
        )}

        {programme.loading && <PageLoading label="Loading programme" />}
        {programme.error && <ErrorState message={programme.error} onRetry={programme.refetch} />}

        {programme.data && (
          <>
            <Tabs
              tabs={[
                { value: "structure", label: "Structure", count: programme.data.phases.length },
                ...(canViewAdmissions ? [{ value: "admissions", label: "Admissions", count: admissions.data?.total }] : []),
              ]}
              value={activeTab}
              onChange={(value) => setActiveTab(value as "structure" | "admissions")}
            />

            <div className="mt-4">
              {activeTab === "structure" && (
                <div className="space-y-4">
                  {(() => {
                    const totalDays = programme.data.programme.total_training_days || 13;
                    const allActivities = programme.data.phases.flatMap((phase) =>
                      phase.activities.map((activity) => ({ activity, phase }))
                    );
                    return (
                      <Card
                        title="Training Days Overview"
                        description={`All ${totalDays} training days and the activities scheduled on each day.`}
                      >
                        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                          {Array.from({ length: totalDays }, (_, index) => index + 1).map((day) => {
                            const dayActivities = allActivities.filter(({ activity }) =>
                              activity.scheduled_days.includes(day)
                            );
                            return (
                              <div key={day} className="rounded-lg border border-line p-2.5">
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-xs font-semibold uppercase tracking-[0.06em] text-ink">Day {day}</p>
                                  <Badge status={dayActivities.length > 0 ? "active" : "pending"}>
                                    {dayActivities.length} {dayActivities.length === 1 ? "activity" : "activities"}
                                  </Badge>
                                </div>
                                {dayActivities.length === 0 ? (
                                  <p className="mt-1.5 text-xs text-muted">No activities scheduled.</p>
                                ) : (
                                  <ul className="mt-1.5 space-y-0.5 text-xs text-muted">
                                    {dayActivities.map(({ activity, phase }) => (
                                      <li key={`${day}-${activity.id}`} className="truncate" title={`${activity.code} · ${activity.title} (Phase ${phase.phase_number})`}>
                                        <span className="font-mono text-[11px] text-faint">{activity.code}</span> · {activity.title}
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </Card>
                    );
                  })()}
                  {programme.data.phases.length === 0 && (
                    <Card>
                      <p className="text-sm text-muted text-center py-8">
                        No phases configured. Click &ldquo;Add Phase&rdquo; to start building the programme structure.
                      </p>
                    </Card>
                  )}
                  {programme.data.phases.map((phase) => (
                    <Card key={phase.id} title={`Phase ${phase.phase_number}: ${phase.display_name}`} description={phase.description ?? undefined}
                      actions={manage && (
                        <div className="flex flex-wrap gap-1">
                          <Badge status="pending">{phase.activities_count} activities</Badge>
                          <Badge status={phase.total_duration_hours != null ? "active" : "pending"}>
                            {phase.total_duration_hours != null ? `${Number(phase.total_duration_hours)}h` : "Durations not specified"}
                          </Badge>
                          <Button size="sm" variant="secondary" onClick={() => openActivity(phase.id)}>
                            <Icon name="add" className="h-4 w-4" /> Add activity
                          </Button>
                          <IconButton label="Edit phase" onClick={() => openPhase(phase.id, phase)}>
                            <Icon name="edit" className="h-4 w-4" />
                          </IconButton>
                          <IconButton label="Archive phase" variant="danger-ghost" onClick={() => remove("phase", phase.id)}>
                            <Icon name="archive" className="h-4 w-4" />
                          </IconButton>
                        </div>
                      )}
                    >
                      <div className="space-y-2">
                        <p className="text-xs text-muted">
                          Training days: {phase.training_days.length > 0
                            ? phase.training_days.map((day) => `Day ${day}`).join(", ")
                            : "Not scheduled yet"}
                        </p>
                        {phase.activities.length === 0 && <p className="text-sm text-muted">No activities yet.</p>}
                        {phase.activities.map((activity) => (
                          <div key={activity.id} className={`rounded-lg border p-3 transition-colors ${activity.is_active === false ? "opacity-70" : "hover:bg-canvas"}`}>
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-medium text-ink">{activity.title}</p>
                                <p className="text-xs text-faint">
                                  {activity.code} · {activity.activity_type}
                                  {" · "}
                                  {activity.duration_hours !== null && activity.duration_hours !== undefined
                                    ? `${Number(activity.duration_hours)}h`
                                    : "Duration not specified"}
                                  {activity.scheduled_days.length > 0 && ` · Days: ${activity.scheduled_days.join(", ")}`}
                                  {activity.is_required ? " · Required" : " · Optional"}
                                  {activity.is_active === false ? " · Inactive" : ""}
                                </p>
                              </div>
                              {manage && (
                                <div className="flex items-center gap-1">
                                  <IconButton label="Edit activity" onClick={() => openActivity(phase.id, activity)}>
                                    <Icon name="edit" className="h-4 w-4" />
                                  </IconButton>
                                  <IconButton label="Archive activity" variant="danger-ghost" onClick={() => remove("activity", activity.id)}>
                                    <Icon name="archive" className="h-4 w-4" />
                                  </IconButton>
                                </div>
                              )}
                            </div>
                            {activity.description && <p className="text-xs text-muted mt-1">{activity.description}</p>}
                            {activity.remarks && <p className="text-xs text-muted mt-1"><span className="font-medium text-ink-soft">Remarks:</span> {activity.remarks}</p>}
                            {(activity.learning_objectives?.length ?? 0) > 0 && (
                              <div className="mt-2 text-xs text-muted">
                                <span className="font-medium text-ink-soft">Learning objectives:</span>
                                <ul className="mt-1 list-inside list-disc space-y-0.5">
                                  {(activity.learning_objectives ?? []).map((item, i) => <li key={i}>{item}</li>)}
                                </ul>
                              </div>
                            )}
                            {(activity.activity_steps?.length ?? 0) > 0 && (
                              <div className="mt-2 text-xs text-muted">
                                <span className="font-medium text-ink-soft">Instructions / steps:</span>
                                <ol className="mt-1 list-inside list-decimal space-y-0.5">
                                  {(activity.activity_steps ?? []).map((item, i) => <li key={i}>{item}</li>)}
                                </ol>
                              </div>
                            )}
                            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                              {activity.location && <span>Location: {activity.location}</span>}
                              {activity.verification_method && <span>Verification: {activity.verification_method}</span>}
                              {activity.resource_link && (
                                <span>
                                  Reference:{" "}
                                  {/^https?:\/\//i.test(activity.resource_link) ? (
                                    <a href={activity.resource_link} target="_blank" rel="noreferrer" className="text-brand underline">
                                      {activity.resource_link}
                                    </a>
                                  ) : (
                                    <span className="text-brand">{activity.resource_link}</span>
                                  )}
                                </span>
                              )}
                              {activity.process_owner && <span>Process owner: {activity.process_owner.name}</span>}
                            </div>
                            {(activity.materials?.length ?? 0) > 0 && (
                              <div className="mt-2 text-xs text-muted">
                                <span className="font-medium text-ink-soft">Materials:</span>
                                <ul className="mt-1 space-y-0.5">
                                  {(activity.materials ?? []).map((material) => (
                                    <li key={material.id} className="flex flex-wrap items-center gap-1.5">
                                      {material.external_url ? (
                                        <a href={material.external_url} target="_blank" rel="noreferrer" className="text-brand underline">
                                          {material.title}
                                        </a>
                                      ) : material.file_path ? (
                                        <a href={`/api/v1/materials/${material.id}/download`} className="text-brand underline">
                                          {material.title}
                                        </a>
                                      ) : (
                                        <span>{material.title}</span>
                                      )}
                                      <span className="text-faint">({material.document_type} · {material.status})</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </Card>
                  ))}
                </div>
              )}

              {activeTab === "admissions" && (
                <div className="space-y-4">
                  {manage && (
                    <Card title="Admit Trainee" description="Formal admission triggers the onboarding workflow.">
                      <form onSubmit={async (e) => {
                        e.preventDefault();
                        try {
                          await api.post("/api/v1/admissions", {
                            trainee_id: Number(form.trainee_id),
                            programme_id: programme.data!.programme.id,
                            admission_date: admissionDate,
                          });
                          toast.notify("Trainee admitted.");
                          setForm({ ...form, trainee_id: "" });
                          await programme.refetch();
                          await admissions.refetch();
                        } catch (err) {
                          toast.notify(err instanceof Error ? err.message : "Failed to admit.", "error");
                        }
                      }} className="grid gap-4 sm:grid-cols-3">
                        <Field label="Trainee ID" required>
                          <Input type="number" min={1} required value={String(form.trainee_id ?? "")} onChange={(e) => setForm({ ...form, trainee_id: e.target.value })} placeholder="Enter trainee ID" />
                        </Field>
                        <Field label="Admission Date" required className="sm:col-span-2">
                          <Input type="date" required value={admissionDate} onChange={(e) => setAdmissionDate(e.target.value)} />
                        </Field>
                        <div className="sm:col-span-3">
                          <Button type="submit">Admit Trainee</Button>
                        </div>
                      </form>
                    </Card>
                  )}
                  <Card title="Programme Admissions">
                    {admissions.loading && !admissions.data ? (
                      <PageLoading label="Loading admissions" />
                    ) : admissions.error ? (
                      <ErrorState message={admissions.error} onRetry={admissions.refetch} />
                    ) : (admissions.data?.data ?? []).length === 0 ? (
                      <p className="text-sm text-muted text-center py-6">No admissions yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {(admissions.data?.data ?? []).map((admission) => {
                          const trainee = admission.trainee;
                          const name = trainee?.user?.name
                            ?? [trainee?.first_name, trainee?.last_name].filter(Boolean).join(" ")
                            ?? "Unknown trainee";
                          return (
                            <div key={admission.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line px-3 py-2.5 text-sm">
                              <div>
                                <p className="font-medium text-ink">{name || "Unknown trainee"}</p>
                                <p className="text-xs text-muted">
                                  {trainee?.trainee_number ?? `Trainee #${trainee?.id ?? "—"}`} · Admitted {formatDate(admission.admission_date)}
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                {admission.enrollment && (
                                  <Badge status={admission.enrollment.status}>{titleCase(admission.enrollment.status)}</Badge>
                                )}
                                <Badge status={admission.status}>{titleCase(admission.status)}</Badge>
                                {canAdmit && admission.status === "pending" && (
                                  <>
                                    <Button
                                      size="sm"
                                      onClick={async () => {
                                        try {
                                          await api.post(`/api/v1/admissions/${admission.id}/approve`, {});
                                          toast.notify("Application approved.");
                                          await admissions.refetch();
                                          await programme.refetch();
                                        } catch (err) {
                                          toast.notify(err instanceof Error ? err.message : "Failed to approve.", "error");
                                        }
                                      }}
                                    >
                                      <Icon name="approve" className="h-4 w-4" /> Approve
                                    </Button>
                                    <IconButton
                                      label="Reject application"
                                      variant="danger-ghost"
                                      onClick={async () => {
                                        try {
                                          await api.post(`/api/v1/admissions/${admission.id}/reject`, {});
                                          toast.notify("Application rejected.");
                                          await admissions.refetch();
                                        } catch (err) {
                                          toast.notify(err instanceof Error ? err.message : "Failed to reject.", "error");
                                        }
                                      }}
                                    >
                                      <Icon name="close" className="h-4 w-4" />
                                    </IconButton>
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </Card>
                </div>
              )}
            </div>
          </>
        )}

      </div>

      <Modal open={Boolean(modal)} title={modal?.id ? `Edit ${modal.type}` : `Add ${modal?.type}`} onClose={() => setModal(null)}
        footer={<><Button variant="secondary" onClick={() => setModal(null)}>Cancel</Button><Button type="submit" form="programme-form" loading={saving}>{saving ? "Saving" : "Save"}</Button></>}
      >
        <form id="programme-form" onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          {error && <p role="alert" className="sm:col-span-2 rounded-md border border-danger-border bg-danger-soft px-3.5 py-2.5 text-xs leading-5 text-danger">{error}</p>}

          {modal?.type === "programme" && (
            <>
              <Field label="Programme Code" required><Input required value={String(form.code ?? "")} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="ETC-ONB-2026" /></Field>
              <Field label="Programme Name" required><Input required value={String(form.name ?? "")} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
              <Field label="Description" className="sm:col-span-2"><Textarea rows={3} value={String(form.description ?? "")} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
              <Field label="Total Training Days"><Input type="number" min={1} max={30} required value={String(form.total_training_days ?? 13)} onChange={(e) => setForm({ ...form, total_training_days: Number(e.target.value) })} /></Field>
              <Field label="Start Date"><Input type="date" value={String(form.start_date ?? "")} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></Field>
              <Field label="End Date"><Input type="date" value={String(form.end_date ?? "")} onChange={(e) => setForm({ ...form, end_date: e.target.value })} /></Field>
              <Field label="Status">
                <Select value={String(form.status ?? "draft")} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="draft">Draft</option>
                  <option value="active">Active</option>
                  <option value="archived">Archived</option>
                </Select>
              </Field>
              <Field label="Active"><Select value={String(form.is_active ?? true)} onChange={(e) => setForm({ ...form, is_active: e.target.value === "true" })}><option value="true">Yes</option><option value="false">No</option></Select></Field>
            </>
          )}

          {modal?.type === "phase" && (
            <>
              <Field label="Phase Number" required><Input type="number" min={1} max={8} required value={String(form.phase_number ?? "")} onChange={(e) => setForm({ ...form, phase_number: Number(e.target.value) })} /></Field>
              <Field label="Phase Name" required><Input required value={String(form.name ?? "")} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
              <Field label="Description" className="sm:col-span-2"><Textarea rows={3} value={String(form.description ?? "")} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
              <Field label="Custom Name (for disambiguation)" className="sm:col-span-2"><Input value={String(form.custom_name ?? "")} onChange={(e) => setForm({ ...form, custom_name: e.target.value })} placeholder="e.g., Simulations - Phase 5" /></Field>
              <Field label="Sort Order"><Input type="number" min={0} value={String(form.sort_order ?? 0)} onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })} /></Field>
            </>
          )}

          {modal?.type === "activity" && (
            <>
              <Field label="Activity Code" required><Input required value={String(form.code ?? "")} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="M-101" /></Field>
              <Field label="Activity Title" required><Input required value={String(form.title ?? "")} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
              <Field label="Description" className="sm:col-span-2"><Textarea rows={3} value={String(form.description ?? "")} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
              <Field label="Remarks" className="sm:col-span-2"><Textarea rows={2} value={String(form.remarks ?? "")} onChange={(e) => setForm({ ...form, remarks: e.target.value })} /></Field>
              <Field label="Activity Type">
                <Select value={String(form.activity_type ?? "training")} onChange={(e) => setForm({ ...form, activity_type: e.target.value })}>
                  <option value="training">Training</option>
                  <option value="assessment">Assessment</option>
                  <option value="deployment">Deployment</option>
                  <option value="briefing">Briefing</option>
                </Select>
              </Field>
              <Field label="Location"><Input value={String(form.location ?? "")} onChange={(e) => setForm({ ...form, location: e.target.value })} /></Field>
              <Field label="Duration (hours)" hint="Leave blank if duration is not specified.">
                <Input type="number" step="0.25" min={0} max={24} value={String(form.duration_hours ?? "")} onChange={(e) => setForm({ ...form, duration_hours: e.target.value ? Number(e.target.value) : null })} placeholder="1.5" />
              </Field>
              <Field label="Estimated Minutes" hint="Optional. Leave blank if not specified.">
                <Input type="number" min={1} value={String(form.estimated_minutes ?? "")} onChange={(e) => setForm({ ...form, estimated_minutes: e.target.value ? Number(e.target.value) : null })} placeholder="90" />
              </Field>
              <Field label="Verification Method"><Input value={String(form.verification_method ?? "")} onChange={(e) => setForm({ ...form, verification_method: e.target.value })} placeholder="Mentor sign-off" /></Field>
              <Field label="Resource Link"><Input value={String(form.resource_link ?? "")} onChange={(e) => setForm({ ...form, resource_link: e.target.value })} placeholder="https://... or reference code" /></Field>
              <Field label="Learning Objectives" hint="One objective per line." className="sm:col-span-2">
                <Textarea rows={3} value={String(form.learning_objectives ?? "")} onChange={(e) => setForm({ ...form, learning_objectives: e.target.value })} />
              </Field>
              <Field label="Instructions / Steps" hint="One step per line. Used as the activity checklist." className="sm:col-span-2">
                <Textarea rows={3} value={String(form.activity_steps ?? "")} onChange={(e) => setForm({ ...form, activity_steps: e.target.value })} />
              </Field>
              <Field label="Scheduled Days" hint="Multiple activities can share the same training day." className="sm:col-span-2">
                <ScheduleDayPicker
                  value={Array.isArray(form.training_days) ? form.training_days as number[] : []}
                  maxDays={Math.min(13, Math.max(1, Number(programme.data?.programme.total_training_days) || 13))}
                  onChange={(days) => setForm({ ...form, training_days: days })}
                />
              </Field>
              <Field label="Process Owner ID"><Input type="number" min={1} value={String(form.process_owner_id ?? "")} onChange={(e) => setForm({ ...form, process_owner_id: e.target.value ? Number(e.target.value) : null })} /></Field>
              <Field label="Required"><Select value={form.is_required === false ? "0" : "1"} onChange={(e) => setForm({ ...form, is_required: e.target.value === "1" })}><option value="1">Yes</option><option value="0">No</option></Select></Field>
              <Field label="Active"><Select value={form.is_active === false ? "false" : "true"} onChange={(e) => setForm({ ...form, is_active: e.target.value === "true" })}><option value="true">Yes</option><option value="false">No</option></Select></Field>
            </>
          )}
        </form>
      </Modal>
    </>
  );
}