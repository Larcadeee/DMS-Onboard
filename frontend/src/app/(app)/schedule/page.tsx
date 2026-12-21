"use client";

import { useMemo, useState } from "react";
import { api, query, type Paginated } from "@/lib/api/client";
import { useApi, useDebounced } from "@/lib/hooks";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/components/ui/Toast";
import { formatDate, formatDateTime, formatTime, titleCase } from "@/lib/format";
import {
  Badge,
  Button,
  Card,
  Field,
  Icon,
  IconButton,
  IconLink,
  Input,
  Modal,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  StatCard,
  Textarea } from "@/components/ui/Primitives";
import { DataTable } from "@/components/ui/DataTable";

interface SessionRow {
  id: number;
  title: string;
  description?: string;
  session_type: string;
  delivery_mode: string;
  starts_at: string;
  ends_at: string;
  location?: string;
  status: string;
  program?: string;
  module?: string;
  participants_count?: number;
  present_count?: number;
  training_module?: { title: string };
}

interface ModuleOption {
  id: number;
  code: string;
  title: string;
}

const emptyForm = {
  training_module_id: "",
  title: "",
  description: "",
  session_type: "classroom",
  delivery_mode: "onsite",
  starts_at: "",
  ends_at: "",
  location: "",
  capacity: "",
  status: "scheduled",
  program_id: "",
};

function dateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function SchedulePage() {
  const { can } = useAuth();
  const toast = useToast();
  const manage = can("sessions.manage");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [programId, setProgramId] = useState("");
  const [page, setPage] = useState(1);
  const [month, setMonth] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState(() => dateKey(new Date()));
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<SessionRow | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [viewing, setViewing] = useState<SessionRow | null>(null);

  const debounced = useDebounced(search);
  const list = useApi<Paginated<SessionRow>>(`/api/v1/sessions${query({ search: debounced, status, program_id: programId, page })}`);
  const summary = useApi<Record<string, number>>("/api/v1/sessions/summary");
  const programs = useApi<Array<{ id: number; name: string; code: string }>>("/api/v1/lookups/programs");
  const modules = useApi<ModuleOption[]>("/api/v1/lookups/modules");

  const monthRange = useMemo(() => {
    const year = month.getFullYear();
    const monthIndex = month.getMonth();
    return {
      from: dateKey(new Date(year, monthIndex, 1)),
      to: dateKey(new Date(year, monthIndex + 1, 0)),
    };
  }, [month]);

  const calendar = useApi<Paginated<SessionRow>>(
    `/api/v1/sessions${query({ date_from: monthRange.from, date_to: monthRange.to, per_page: 200 })}`
  );
  const monthSessions = useMemo(() => calendar.data?.data ?? [], [calendar.data]);
  const todayKey = dateKey(new Date());

  const calendarDays = useMemo(() => {
    const year = month.getFullYear();
    const monthIndex = month.getMonth();
    const first = new Date(year, monthIndex, 1);
    const startDay = first.getDay();
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    const cells: Array<{ date: Date | null; sessions: SessionRow[] }> = [];

    for (let i = 0; i < startDay; i += 1) cells.push({ date: null, sessions: [] });

    for (let day = 1; day <= daysInMonth; day += 1) {
      const date = new Date(year, monthIndex, day);
      const key = dateKey(date);
      const sessions = monthSessions.filter((session) => dateKey(new Date(session.starts_at)) === key);
      cells.push({ date, sessions });
    }

    return cells;
  }, [month, monthSessions]);

  const selectedDaySessions = useMemo(
    () => monthSessions.filter((session) => dateKey(new Date(session.starts_at)) === selectedDate),
    [monthSessions, selectedDate]
  );

  function goToMonth(next: Date) {
    setMonth(next);
    const now = new Date();
    const isCurrentMonth = next.getFullYear() === now.getFullYear() && next.getMonth() === now.getMonth();
    setSelectedDate(dateKey(isCurrentMonth ? now : new Date(next.getFullYear(), next.getMonth(), 1)));
  }

  function openCreate(date?: string) {
    setEditing(null);
    const day = date ?? selectedDate;
    setForm({
      ...emptyForm,
      starts_at: day ? `${day}T09:00` : "",
      ends_at: day ? `${day}T10:00` : "",
    });
    setError("");
    setOpen(true);
  }

  function openEdit(session: SessionRow) {
    setEditing(session);
    setForm({
      training_module_id: String((session as unknown as { training_module_id?: number }).training_module_id ?? ""),
      title: session.title,
      description: session.description ?? "",
      session_type: session.session_type,
      delivery_mode: session.delivery_mode,
      starts_at: session.starts_at.slice(0, 16),
      ends_at: session.ends_at.slice(0, 16),
      location: session.location ?? "",
      capacity: String((session as unknown as { capacity?: number }).capacity ?? ""),
      status: session.status,
      program_id: "",
    });
    setError("");
    setOpen(true);
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      if (editing) {
        await api.put(`/api/v1/sessions/${editing.id}`, form);
        toast.notify("Training session updated.");
      } else {
        await api.post("/api/v1/sessions", form);
        toast.notify("Training session scheduled.");
      }

      setOpen(false);
      await Promise.all([list.refetch(), calendar.refetch()]);
      await summary.refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save session.");
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(session: SessionRow, action: "cancel" | "complete") {
    try {
      await api.post(`/api/v1/sessions/${session.id}/${action}`);
      toast.notify(action === "cancel" ? "Session cancelled." : "Session completed.");
      setViewing(null);
      await Promise.all([list.refetch(), calendar.refetch()]);
      await summary.refetch();
    } catch (err) {
      toast.notify(err instanceof Error ? err.message : "Unable to update session.", "error");
    }
  }

  return (
    <>
      <div className="space-y-5">
        <PageHeader
          title="Training Schedule"
          description="Plan and monitor onboarding training sessions and activities."
          breadcrumb="Training Management"
          actions={manage ? (
            <Button onClick={() => openCreate(selectedDate)}>
              <Icon name="schedule" className="h-4 w-4" />
              Schedule Session
            </Button>
          ) : undefined}
        />

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard loading={summary.loading} title="Today's Sessions" value={summary.data?.today ?? "—"} />
          <StatCard loading={summary.loading} title="Upcoming Sessions" value={summary.data?.upcoming ?? "—"} tone="default" />
          <StatCard loading={summary.loading} title="Completed Sessions" value={summary.data?.completed ?? "—"} tone="accent" />
          <StatCard loading={summary.loading} title="Cancelled / Rescheduled" value={summary.data?.cancelled ?? "—"} tone="warning" />
        </div>

        <Card title="Session Calendar" description={`${month.toLocaleDateString("en-PH", { month: "long", year: "numeric" })}`}
          actions={
            <div className="flex items-center gap-1">
              <IconButton label="Previous month" variant="secondary" onClick={() => goToMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>
                <Icon name="chevronLeft" className="h-4 w-4" />
              </IconButton>
              <IconButton label="Go to today" variant="secondary" onClick={() => goToMonth(new Date())}>
                <Icon name="schedule" className="h-4 w-4" />
              </IconButton>
              <IconButton label="Next month" variant="secondary" onClick={() => goToMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>
                <Icon name="chevronRight" className="h-4 w-4" />
              </IconButton>
            </div>
          }
        >
          <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-faint">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => <div key={day} className="py-1">{day}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {calendarDays.map((cell, index) => {
              if (!cell.date) return <div key={`empty-${index}`} className="min-h-20 rounded-lg border border-line/60 bg-canvas/60" aria-hidden="true" />;
              const key = dateKey(cell.date);
              const isSelected = key === selectedDate;
              const isToday = key === todayKey;
              const label = cell.date.toLocaleDateString("en-PH", { weekday: "long", month: "long", day: "numeric", year: "numeric" });

              return (
                <div key={key} className={`min-h-20 rounded-lg border p-1.5 transition-colors ${isSelected ? "border-brand bg-brand-soft/40" : "border-line bg-surface"}`}>
                  <button
                    type="button"
                    onClick={() => setSelectedDate(key)}
                    aria-label={`View sessions on ${label}`}
                    aria-pressed={isSelected}
                    className={`flex h-6 w-6 items-center justify-center rounded text-xs font-medium transition-colors ${
                      isSelected ? "bg-brand text-white" : isToday ? "bg-brand-soft text-brand-dark" : "text-muted hover:bg-canvas hover:text-ink"
                    }`}
                  >
                    {cell.date.getDate()}
                  </button>
                  <div className="mt-0.5 space-y-0.5">
                    {cell.sessions.map((session) => (
                      <button
                        key={session.id}
                        type="button"
                        onClick={() => setViewing(session)}
                        className="block w-full truncate rounded bg-ink px-1.5 py-1 text-left text-[10px] text-white transition-colors hover:bg-brand-dark"
                        title={`${session.title} — ${formatTime(session.starts_at)}`}
                      >
                        {formatTime(session.starts_at)} {session.title}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-canvas px-3 py-2.5">
            <div className="flex min-w-0 items-center gap-2 text-xs text-ink-soft">
              <Icon name="schedule" className="h-4 w-4 shrink-0 text-muted" />
              <span>
                <span className="font-medium text-ink">
                  {new Date(`${selectedDate}T00:00:00`).toLocaleDateString("en-PH", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
                </span>
                {" · "}
                {selectedDaySessions.length} session{selectedDaySessions.length === 1 ? "" : "s"}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {selectedDaySessions.length === 0 ? (
                <span className="text-xs text-muted">No sessions scheduled.</span>
              ) : selectedDaySessions.map((session) => (
                <button
                  key={session.id}
                  type="button"
                  onClick={() => setViewing(session)}
                  className="rounded border border-line bg-surface px-2 py-1 text-xs font-medium text-ink-soft transition-colors hover:border-faint hover:text-ink"
                  title={`${session.title} · ${formatTime(session.starts_at)}`}
                >
                  {formatTime(session.starts_at)} {session.title}
                </button>
              ))}
              {manage && (
                <Button size="sm" variant="secondary" onClick={() => openCreate(selectedDate)}>
                  <Icon name="schedule" className="h-4 w-4" />
                  Schedule on this day
                </Button>
              )}
            </div>
          </div>
        </Card>

        <Card>
          <div className="mb-4 flex flex-wrap items-end gap-2">
            <SearchInput value={search} onChange={setSearch} placeholder="Search session title..." />
            <Select value={programId} onChange={(e) => { setProgramId(e.target.value); setPage(1); }} className="w-52">
              <option value="">All programs</option>
              {programs.data?.map((program) => <option key={program.id} value={program.id}>{program.name}</option>)}
            </Select>
            <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="w-40">
              <option value="">All statuses</option>
              {["scheduled", "completed", "cancelled", "rescheduled"].map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
            </Select>
          </div>

          <DataTable
            rows={list.data?.data ?? []}
            loading={list.loading}
            error={list.error}
            onRetry={list.refetch}
            columns={[
              { key: "title", label: "Session", render: (row) => <button type="button" onClick={() => setViewing(row)} className="font-medium text-ink hover:underline">{row.title}</button> },
              { key: "module", label: "Module", render: (row) => row.module ?? row.training_module?.title ?? "—" },
              { key: "starts_at", label: "Schedule", render: (row) => `${formatDate(row.starts_at)} ${formatTime(row.starts_at)}` },
              { key: "location", label: "Venue", render: (row) => row.location ?? "—" },
              { key: "participants", label: "Participants", render: (row) => `${row.present_count ?? 0} / ${row.participants_count ?? 0}` },
              { key: "status", label: "Status", render: (row) => <Badge status={row.status}>{titleCase(row.status)}</Badge> },
            ]}
            emptyTitle="No sessions scheduled"
            emptyIcon="schedule"
            emptyAction={manage ? <Button size="sm" onClick={() => openCreate(selectedDate)}><Icon name="schedule" className="h-4 w-4" />Schedule Session</Button> : undefined}
          />

          <div className="mt-4 border-t pt-3">
            <Pagination page={list.data?.current_page ?? 1} lastPage={list.data?.last_page ?? 1} total={list.data?.total ?? 0} onPage={setPage} />
          </div>
        </Card>
      </div>

      <Modal open={open} title={editing ? "Edit Training Session" : "Schedule Training Session"} onClose={() => setOpen(false)} wide
        footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" form="session-form" loading={saving}>{saving ? "Saving session" : "Save session"}</Button></>}
      >
        <form id="session-form" onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          {error && <p role="alert" className="sm:col-span-2 rounded-md border border-danger-border bg-danger-soft px-3.5 py-2.5 text-xs leading-5 text-danger">{error}</p>}
          <Field label="Session Title" required><Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
          <Field label="Training Module" required>
            <Select required value={form.training_module_id} onChange={(e) => setForm({ ...form, training_module_id: e.target.value })}>
              <option value="">Select module...</option>
              {modules.data?.map((module) => <option key={module.id} value={module.id}>{module.code} — {module.title}</option>)}
            </Select>
          </Field>
          <Field label="Description" className="sm:col-span-2"><Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          <Field label="Session Type">
            <Select value={form.session_type} onChange={(e) => setForm({ ...form, session_type: e.target.value })}>
              {["classroom", "practical", "scenario", "online", "field"].map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
            </Select>
          </Field>
          <Field label="Delivery Mode">
            <Select value={form.delivery_mode} onChange={(e) => setForm({ ...form, delivery_mode: e.target.value })}>
              {["onsite", "online", "hybrid"].map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
            </Select>
          </Field>
          <Field label="Starts At" required><Input type="datetime-local" required value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} /></Field>
          <Field label="Ends At" required><Input type="datetime-local" required value={form.ends_at} onChange={(e) => setForm({ ...form, ends_at: e.target.value })} /></Field>
          <Field label="Venue / Location"><Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></Field>
          <Field label="Capacity"><Input type="number" min={1} value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} /></Field>
          {!editing && (
            <Field label="Auto-assign Participants" hint="Adds active trainees of the selected program to this session.">
              <Select value={form.program_id} onChange={(e) => setForm({ ...form, program_id: e.target.value })}>
                <option value="">All active enrollments</option>
                {programs.data?.map((program) => <option key={program.id} value={program.id}>{program.name}</option>)}
              </Select>
            </Field>
          )}
          <Field label="Status">
            <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              {["scheduled", "completed", "cancelled", "rescheduled"].map((value) => <option key={value} value={value}>{titleCase(value)}</option>)}
            </Select>
          </Field>
        </form>
      </Modal>

      <Modal open={Boolean(viewing)} title={viewing?.title ?? "Session"} onClose={() => setViewing(null)}
        footer={
          viewing && (
            <>
              <Button variant="secondary" onClick={() => setViewing(null)}>Close</Button>
              <IconLink href={`/attendance?session=${viewing.id}`} label="View attendance sheet" variant="secondary" size="md">
                <Icon name="attendance" className="h-4 w-4" />
              </IconLink>
              {manage && (
                <IconButton
                  label="Edit session"
                  variant="secondary"
                  size="md"
                  onClick={() => { setViewing(null); openEdit(viewing); }}
                >
                  <Icon name="edit" className="h-4 w-4" />
                </IconButton>
              )}
              {manage && viewing.status === "scheduled" && (
                <IconButton
                  label="Mark session completed"
                  variant="primary"
                  size="md"
                  onClick={() => changeStatus(viewing, "complete")}
                >
                  <Icon name="check" className="h-4 w-4" />
                </IconButton>
              )}
              {manage && viewing.status === "scheduled" && (
                <IconButton
                  label="Cancel session"
                  variant="danger"
                  size="md"
                  onClick={() => changeStatus(viewing, "cancel")}
                >
                  <Icon name="close" className="h-4 w-4" />
                </IconButton>
              )}
            </>
          )
        }
      >
        {viewing && (
          <div className="space-y-2 text-sm text-ink">
            <p>{viewing.description ?? "No description provided."}</p>
            <p><span className="font-medium">Module:</span> {viewing.module ?? viewing.training_module?.title ?? "—"}</p>
            <p><span className="font-medium">Program:</span> {viewing.program ?? "—"}</p>
            <p><span className="font-medium">Schedule:</span> {formatDateTime(viewing.starts_at)} – {formatTime(viewing.ends_at)}</p>
            <p><span className="font-medium">Venue:</span> {viewing.location ?? "TBA"}</p>
            <p><span className="font-medium">Participants:</span> {viewing.participants_count ?? 0}</p>
            <div><Badge status={viewing.status}>{titleCase(viewing.status)}</Badge></div>
          </div>
        )}
      </Modal>
    </>
  );
}
