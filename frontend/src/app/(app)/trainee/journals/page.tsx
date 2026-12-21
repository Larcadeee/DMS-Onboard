"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api, downloadFile } from "@/lib/api/client";
import { useApi } from "@/lib/hooks";
import { useToast } from "@/components/ui/Toast";
import { formatDate, titleCase } from "@/lib/format";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  ActionIcon,
  Icon,
  IconButton,
  Modal,
  PageHeader,
  PageLoading,
  Textarea,
  cn,
} from "@/components/ui/Primitives";

interface JournalAttachment {
  id: number;
  original_filename: string;
  mime_type?: string | null;
  file_size?: number | null;
}

interface Journal {
  id: number;
  training_day: number;
  journal_date?: string | null;
  accomplishments?: string | null;
  activities_attended?: string | null;
  lessons_learned?: string | null;
  challenges?: string | null;
  reflections?: string | null;
  remarks?: string | null;
  status: string;
  supervisor_feedback?: string | null;
  submitted_at?: string | null;
  reviewed_at?: string | null;
  reviewer?: { id: number; name: string } | null;
  attachments?: JournalAttachment[];
}

interface JournalsData {
  journals: Journal[];
  summary: {
    current_day: number;
    submitted: number;
    reviewed: number;
    total: number;
    streak: number;
    due_today: boolean;
    today_status: string;
    this_week_submitted: number;
    prompt: string;
    latest_feedback: Journal | null;
  };
  cohort: { programme?: string | null; mentor?: string | null; phase?: string | null; day: number; days_total: number };
  days: Record<string, string[]>;
}

const fields: Array<{ key: keyof Journal; label: string; hint?: string }> = [
  { key: "accomplishments", label: "Daily accomplishments", hint: "What did you complete today?" },
  { key: "activities_attended", label: "Activities attended", hint: "Sessions, simulations or field activities." },
  { key: "lessons_learned", label: "Lessons learned", hint: "Key procedures or concepts reinforced." },
  { key: "challenges", label: "Challenges encountered", hint: "Anything that slowed you down or needs support." },
  { key: "reflections", label: "Reflections", hint: "How did today change your understanding of the role?" },
  { key: "remarks", label: "Additional remarks" },
];

type Filter = "all" | "reviewed" | "submitted" | "draft";

const emptyForm: Record<string, string> = Object.fromEntries(fields.map(({ key }) => [key, ""]));

export default function TraineeJournalsPage() {
  const toast = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data, loading, error, refetch } = useApi<JournalsData>("/api/v1/my/daily-journals");
  const [filter, setFilter] = useState<Filter>("all");
  const [open, setOpen] = useState(false);
  const [activeDay, setActiveDay] = useState<number | null>(null);
  const [form, setForm] = useState<Record<string, string>>(emptyForm);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [removingAttachmentId, setRemovingAttachmentId] = useState<number | null>(null);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState<"draft" | "submit" | null>(null);
  const [draftRestored, setDraftRestored] = useState(false);

  const journals = useMemo(() => data?.journals ?? [], [data?.journals]);
  const summary = data?.summary;

  const activeJournal = useMemo(
    () => journals.find((journal) => journal.training_day === activeDay) ?? null,
    [journals, activeDay]
  );

  useEffect(() => {
    if (!summary) return;
    const requestedDay = Number(searchParams.get("day") ?? 0);
    const shouldOpen = searchParams.get("open") === "1";

    if (shouldOpen) {
      openEntry(requestedDay >= 1 && requestedDay <= 13 ? requestedDay : summary.current_day);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [summary?.current_day, searchParams]);

  useEffect(() => {
    if (!open || !activeDay) return;

    const serverForm = {
      ...emptyForm,
      ...Object.fromEntries(fields.map(({ key }) => [key, String(activeJournal?.[key] ?? "")])),
    };

    let restored = false;

    if (activeJournal?.status !== "reviewed" && typeof window !== "undefined") {
      try {
        const stored = window.localStorage.getItem(`trainee-journal-draft-${activeDay}`);
        const parsed = stored ? (JSON.parse(stored) as Record<string, string>) : null;

        if (parsed && Object.values(parsed).some((value) => String(value).trim() !== "")) {
          setForm({ ...serverForm, ...parsed });
          restored = true;
        }
      } catch {
        // Ignore a corrupt local draft and fall back to the server copy.
      }
    }

    if (!restored) setForm(serverForm);
    setDraftRestored(restored);
    setPendingFiles([]);
    setFormError("");
  }, [activeJournal, open, activeDay]);

  // Warn before a refresh/tab close discards unsaved journal content.
  useEffect(() => {
    if (!open) return;

    const handler = (event: BeforeUnloadEvent) => {
      if (Object.values(form).some((value) => String(value).trim() !== "")) {
        event.preventDefault();
        event.returnValue = "";
      }
    };

    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [open, form]);

  const draftKey = activeDay ? `trainee-journal-draft-${activeDay}` : null;

  function updateField(key: string, value: string) {
    setForm((current) => {
      const next = { ...current, [key]: value };

      if (draftKey && activeJournal?.status !== "reviewed") {
        try {
          window.localStorage.setItem(draftKey, JSON.stringify(next));
        } catch {
          // Storage may be unavailable (private mode); the server copy still works.
        }
      }

      return next;
    });
  }

  function openEntry(day: number) {
    setActiveDay(day);
    setOpen(true);
  }

  function closeEntry() {
    setOpen(false);
    if (searchParams.get("open")) {
      router.replace("/trainee/journals");
    }
  }

  const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024;
  const ALLOWED_EXTENSIONS = [".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".png", ".jpg", ".jpeg", ".webp", ".txt"];

  function handleAddFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setFormError("");

    const accepted: File[] = [];
    for (const file of Array.from(fileList)) {
      const lower = file.name.toLowerCase();
      if (!ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
        setFormError(`"${file.name}" is not a supported format. Accepted: PDF, Word, Excel, PowerPoint, PNG, JPG, WebP, TXT.`);
        continue;
      }
      if (file.size === 0) {
        setFormError(`"${file.name}" is empty.`);
        continue;
      }
      if (file.size > MAX_ATTACHMENT_BYTES) {
        setFormError(`"${file.name}" exceeds the 20 MB limit.`);
        continue;
      }
      accepted.push(file);
    }

    if (accepted.length > 0) {
      setPendingFiles((current) => [...current, ...accepted].slice(0, 10));
    }
  }

  async function handleRemoveAttachment(attachment: JournalAttachment) {
    if (!activeDay) return;
    if (!window.confirm(`Remove "${attachment.original_filename}"?`)) return;
    setRemovingAttachmentId(attachment.id);
    setFormError("");
    try {
      await api.delete(`/api/v1/my/daily-journals/${activeDay}/attachments/${attachment.id}`);
      toast.notify("Attachment removed.", "success");
      await refetch();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Unable to remove attachment.");
    } finally {
      setRemovingAttachmentId(null);
    }
  }

  async function save(submit: boolean) {
    if (!activeDay) return;
    setFormError("");

    if (submit && !form.accomplishments?.trim()) {
      const msg = "Please add your daily accomplishments before submitting.";
      setFormError(msg);
      toast.notify(msg, "error");
      return;
    }

    setSaving(submit ? "submit" : "draft");

    try {
      const payload = new FormData();
      Object.entries(form).forEach(([key, value]) => {
        payload.append(key, value ?? "");
      });
      payload.append("submit", submit ? "1" : "0");
      pendingFiles.forEach((file) => payload.append("attachments[]", file));

      await api.post(`/api/v1/my/daily-journals/${activeDay}`, payload);
      if (draftKey) window.localStorage.removeItem(draftKey);
      setPendingFiles([]);
      setDraftRestored(false);
      toast.notify(submit ? "Journal submitted for mentor review." : "Journal saved as draft.", "success");
      await refetch();
      if (submit) {
        setOpen(false);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unable to save this journal.";
      setFormError(msg);
      toast.notify(msg, "error");
    } finally {
      setSaving(null);
    }
  }

  const filtered = journals.filter((journal) => (filter === "all" ? true : journal.status === filter));
  const reviewed = summary?.reviewed ?? 0;
  const total = summary?.total ?? 13;

  if (loading && !data) {
    return (
        <PageLoading label="Loading your daily journals" />
    );
  }

  if (error && !data) {
    return (
        <ErrorState message={error} onRetry={refetch} />
    );
  }

  if (!data || !summary) return null;

  return (
    <>
      <div className="space-y-5">
        <PageHeader
          title="Daily Onboarding Journals"
          description={`${summary.streak}-day logging streak · ${summary.submitted} / ${total} required entries submitted for this programme`}
          actions={
            <Button onClick={() => openEntry(summary.current_day)}>
              <ActionIcon name="add" />
              New Journal Entry
            </Button>
          }
        />

        <section className={cn("rounded-lg border p-5", summary.due_today ? "border-warning-border bg-warning-soft/60" : "border-line bg-surface")}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-brand-dark">Day {summary.current_day}</p>
              <h2 className="mt-1 font-display text-lg font-semibold text-ink">Today&apos;s Reflection Prompt</h2>
              <p className="mt-0.5 text-xs text-muted">
                {formatDate(new Date().toISOString())} · Due before 17:00
              </p>
            </div>
            <Badge status={summary.today_status === "reviewed" ? "completed" : summary.due_today ? "pending" : "submitted"}>
              {summary.due_today ? "Pending" : titleCase(summary.today_status)}
            </Badge>
          </div>
          <p className="mt-3 max-w-4xl text-sm leading-6 text-ink-soft">{summary.prompt}</p>
          <button
            type="button"
            onClick={() => openEntry(summary.current_day)}
            className="mt-3 text-xs font-semibold text-brand-dark hover:underline"
          >
            {summary.due_today ? "Write Today's Entry" : "Review or update today's entry"}
          </button>
        </section>

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
          <Card
            title="Submitted Journal Entries"
            description="Filter by mentor review status or open an entry to read feedback."
            actions={
              <div className="flex flex-wrap gap-1 rounded-md border border-line bg-surface-low p-0.5" role="tablist" aria-label="Journal filter">
                {([
                  ["all", "All Entries"],
                  ["reviewed", "Reviewed"],
                  ["submitted", "Submitted"],
                  ["draft", "Drafts"],
                ] as const).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    role="tab"
                    aria-selected={filter === value}
                    onClick={() => setFilter(value)}
                    className={cn(
                      "rounded px-2.5 py-1 text-[11px] font-medium transition-colors",
                      filter === value ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink"
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            }
          >
            {filtered.length === 0 ? (
              <EmptyState icon="journal"
                title="No journal entries yet"
                description="Start with today's reflection prompt. Entries are saved as drafts until you submit them."
                action={<Button size="sm" onClick={() => openEntry(summary.current_day)}>Write an entry</Button>}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-line text-[10px] font-bold uppercase tracking-[0.08em] text-muted">
                      <th className="pb-2.5 pr-3 font-bold">Entry Title</th>
                      <th className="pb-2.5 pr-3 font-bold">Module</th>
                      <th className="pb-2.5 pr-3 font-bold">Date</th>
                      <th className="pb-2.5 pr-3 font-bold">Review</th>
                      <th className="pb-2.5 text-right font-bold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {filtered.map((journal) => {
                      const moduleTitles = data.days[String(journal.training_day)] ?? [];
                      return (
                        <tr key={journal.id}>
                          <td className="py-3 pr-3">
                            <p className="font-medium text-ink">Day {journal.training_day} — {moduleTitles[0] ?? "Daily reflection"}</p>
                          </td>
                          <td className="py-3 pr-3 text-xs text-ink-soft">{moduleTitles[0] ?? "—"}</td>
                          <td className="py-3 pr-3 text-xs text-ink-soft">{formatDate(journal.journal_date)}</td>
                          <td className="py-3 pr-3">
                            <Badge status={journal.status === "reviewed" ? "completed" : journal.status}>
                              {journal.status === "reviewed" ? "Reviewed" : journal.status === "submitted" ? "Pending Review" : titleCase(journal.status)}
                            </Badge>
                          </td>
                          <td className="py-3 text-right">
                            <button
                              type="button"
                              onClick={() => openEntry(journal.training_day)}
                              className="text-xs font-semibold text-brand-dark hover:underline"
                            >
                              View
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <div className="space-y-5">
            <Card title="Logging Cadence">
              <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-muted">This week target · 5 entries</p>
              <dl className="mt-3 space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <dt className="text-ink-soft">Current streak</dt>
                  <dd className="font-semibold tabular-nums text-ink">{summary.streak} days</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-ink-soft">This week</dt>
                  <dd className="font-semibold tabular-nums text-ink">{summary.this_week_submitted} / 5</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-ink-soft">Reviewed</dt>
                  <dd className="font-semibold tabular-nums text-ink">{reviewed} / {total}</dd>
                </div>
              </dl>
            </Card>

            {summary.latest_feedback ? (
              <Card title="Latest Mentor Note">
                <p className="text-xs font-medium text-muted">
                  Day {summary.latest_feedback.training_day} · {summary.latest_feedback.reviewer?.name ?? data.cohort.mentor ?? "Mentor"} ·{" "}
                  {formatDate(summary.latest_feedback.reviewed_at)}
                </p>
                <blockquote className="mt-2 border-l-2 border-brand/30 pl-3 text-sm leading-6 text-ink-soft">
                  “{summary.latest_feedback.supervisor_feedback}”
                </blockquote>
              </Card>
            ) : (
              <Card title="Latest Mentor Note">
                <p className="text-sm text-muted">Your mentor has not reviewed a journal entry yet.</p>
              </Card>
            )}
          </div>
        </div>
      </div>

      <Modal
        open={open}
        title={`Log Daily Journal — Day ${activeDay ?? summary.current_day}`}
        description={`${formatDate(new Date().toISOString())} · ${data.cohort.phase ?? "Onboarding"}`}
        onClose={closeEntry}
        wide
        footer={
          activeJournal?.status === "reviewed" ? (
            <Button variant="secondary" onClick={closeEntry}>Close</Button>
          ) : (
            <>
              <Button variant="secondary" onClick={closeEntry}>Cancel</Button>
              <Button variant="secondary" loading={saving === "draft"} onClick={() => void save(false)}>Save Draft</Button>
              <Button loading={saving === "submit"} onClick={() => void save(true)}>Submit Journal</Button>
            </>
          )
        }
      >
        <div className="space-y-4">
          {formError && (
            <p role="alert" className="rounded-md border border-danger-border bg-danger-soft px-3.5 py-2.5 text-xs leading-5 text-danger">
              {formError}
            </p>
          )}
          {draftRestored && (
            <p className="rounded-md border border-warning-border bg-warning-soft px-3.5 py-2.5 text-xs leading-5 text-warning">
              An unsaved draft was restored from this browser. Review it before saving.
            </p>
          )}
          <div className="rounded-md border border-line bg-surface-low p-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-muted">Related activities</p>
            <ul className="mt-1.5 space-y-1">
              {(data.days[String(activeDay ?? summary.current_day)] ?? []).map((title) => (
                <li key={title} className="text-sm text-ink-soft">• {title}</li>
              ))}
              {(data.days[String(activeDay ?? summary.current_day)] ?? []).length === 0 ? (
                <li className="text-sm text-muted">No activities scheduled for this day.</li>
              ) : null}
            </ul>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {fields.map(({ key, label, hint }) => (
              <label key={key} className="block">
                <span className="mb-1.5 block text-xs font-semibold text-ink-soft">
                  {label}
                  {key === "accomplishments" && <span className="ml-1 text-danger" aria-hidden="true">*</span>}
                </span>
                <Textarea
                  className="min-h-24 w-full"
                  value={form[key] ?? ""}
                  placeholder={hint}
                  disabled={activeJournal?.status === "reviewed"}
                  onChange={(event) => updateField(key, event.target.value)}
                />
              </label>
            ))}
          </div>

          <div className="rounded-md border border-line bg-surface-low p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-ink-soft">Attachments</p>
                <p className="text-[11px] text-muted">PDF, Word, Excel, PowerPoint, images or TXT · up to 20 MB each</p>
              </div>
              {activeJournal?.status !== "reviewed" && (
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink-soft hover:bg-canvas">
                  <Icon name="upload" className="h-3.5 w-3.5" />
                  Add files
                  <input
                    type="file"
                    multiple
                    accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,.webp,.txt"
                    className="sr-only"
                    onChange={(event) => {
                      handleAddFiles(event.target.files);
                      event.target.value = "";
                    }}
                  />
                </label>
              )}
            </div>

            {pendingFiles.length > 0 && (
              <ul className="space-y-1.5">
                {pendingFiles.map((file, index) => (
                  <li key={`${file.name}-${index}`} className="flex items-center justify-between gap-2 rounded border border-brand/25 bg-brand-soft/40 px-2.5 py-1.5 text-xs">
                    <span className="truncate font-medium text-ink">
                      {file.name} <span className="font-normal text-muted">({Math.max(1, Math.round(file.size / 1024))} KB · pending upload)</span>
                    </span>
                    <IconButton
                      label={`Remove ${file.name}`}
                      onClick={() => setPendingFiles((current) => current.filter((_, idx) => idx !== index))}
                    >
                      <Icon name="close" className="h-3.5 w-3.5" />
                    </IconButton>
                  </li>
                ))}
              </ul>
            )}

            {(activeJournal?.attachments?.length ?? 0) > 0 && (
              <ul className="space-y-1.5">
                {activeJournal!.attachments!.map((attachment) => {
                  const isInline = (attachment.mime_type ?? "").toLowerCase().includes("pdf")
                    || (attachment.mime_type ?? "").toLowerCase().startsWith("image/");
                  return (
                    <li key={attachment.id} className="flex items-center justify-between gap-2 rounded border border-line bg-surface px-2.5 py-1.5 text-xs">
                      <span className="truncate font-medium text-ink">
                        {attachment.original_filename}
                        {attachment.file_size ? (
                          <span className="ml-1 font-normal text-muted">({Math.max(1, Math.round(attachment.file_size / 1024))} KB)</span>
                        ) : null}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {isInline && (
                          <a
                            href={`/api/v1/daily-journals/attachments/${attachment.id}/view`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted hover:bg-canvas hover:text-ink"
                            title="View attachment"
                            aria-label={`View ${attachment.original_filename}`}
                          >
                            <Icon name="view" className="h-3.5 w-3.5" />
                          </a>
                        )}
                        <IconButton
                          label={`Download ${attachment.original_filename}`}
                          onClick={() => void downloadFile(`/api/v1/daily-journals/attachments/${attachment.id}/download`, attachment.original_filename)}
                        >
                          <Icon name="download" className="h-3.5 w-3.5" />
                        </IconButton>
                        {activeJournal?.status !== "reviewed" && (
                          <IconButton
                            label={`Delete ${attachment.original_filename}`}
                            disabled={removingAttachmentId === attachment.id}
                            className="text-danger hover:text-danger"
                            onClick={() => void handleRemoveAttachment(attachment)}
                          >
                            <Icon name="delete" className="h-3.5 w-3.5" />
                          </IconButton>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {pendingFiles.length === 0 && (activeJournal?.attachments?.length ?? 0) === 0 && (
              <p className="text-xs text-muted">No attachments added yet.</p>
            )}
          </div>

          {activeJournal?.supervisor_feedback ? (
            <div className="rounded-md border border-success-border bg-success-soft p-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-success">Mentor feedback</p>
              <p className="mt-1 text-sm leading-6 text-success">{activeJournal.supervisor_feedback}</p>
              {activeJournal.reviewer ? <p className="mt-1 text-xs text-success">— {activeJournal.reviewer.name}</p> : null}
            </div>
          ) : null}
        </div>
      </Modal>
    </>
  );
}
