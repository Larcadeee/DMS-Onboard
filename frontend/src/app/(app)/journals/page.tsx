"use client";

import { useMemo, useState } from "react";
import { api, downloadFile } from "@/lib/api/client";
import { useApi } from "@/lib/hooks";
import { useToast } from "@/components/ui/Toast";
import { formatDate, formatDateTime, titleCase } from "@/lib/format";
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
  SearchInput,
  Select,
  Textarea,
  cn,
} from "@/components/ui/Primitives";

interface TraineeRef {
  id: number;
  first_name?: string | null;
  last_name?: string | null;
  trainee_number?: string | null;
  user?: { id: number; name: string } | null;
}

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
  created_at?: string | null;
  enrollment?: {
    id: number;
    enrollment_number?: string | null;
    trainee?: TraineeRef | null;
    trainer?: { id: number; name: string } | null;
  } | null;
  reviewer?: { id: number; name: string } | null;
  attachments?: JournalAttachment[];
}

interface JournalsResponse {
  journals: Journal[];
  summary: {
    total: number;
    submitted: number;
    reviewed: number;
    draft: number;
  };
}

const detailFields: Array<{ key: keyof Journal; label: string }> = [
  { key: "accomplishments", label: "Daily accomplishments" },
  { key: "activities_attended", label: "Activities attended" },
  { key: "lessons_learned", label: "Lessons learned" },
  { key: "challenges", label: "Challenges encountered" },
  { key: "reflections", label: "Reflections" },
  { key: "remarks", label: "Additional remarks" },
];

function traineeName(journal: Journal): string {
  const trainee = journal.enrollment?.trainee;
  if (!trainee) return "Unassigned trainee";
  if (trainee.user?.name) return trainee.user.name;

  return [trainee.first_name, trainee.last_name].filter(Boolean).join(" ") || `Trainee ${trainee.id}`;
}

export default function JournalsReviewPage() {
  const toast = useToast();
  const [status, setStatus] = useState("");
  const [day, setDay] = useState("");
  const [search, setSearch] = useState("");
  const { data, loading, error, refetch } = useApi<JournalsResponse>("/api/v1/daily-journals");
  const [active, setActive] = useState<Journal | null>(null);
  const [feedback, setFeedback] = useState("");
  const [saving, setSaving] = useState(false);

  const journals = useMemo(() => data?.journals ?? [], [data?.journals]);
  const summary = data?.summary;

  const filtered = useMemo(() => {
    return journals.filter((journal) => {
      if (status && journal.status !== status) return false;
      if (day && String(journal.training_day) !== day) return false;
      if (search) {
        const haystack = `${traineeName(journal)} ${journal.enrollment?.enrollment_number ?? ""} ${journal.accomplishments ?? ""}`.toLowerCase();
        if (!haystack.includes(search.toLowerCase())) return false;
      }

      return true;
    });
  }, [journals, status, day, search]);

  function openJournal(journal: Journal) {
    setActive(journal);
    setFeedback(journal.supervisor_feedback ?? "");
  }

  async function submitReview() {
    if (!active) return;

    if (!feedback.trim()) {
      toast.notify("Provide feedback before validating the journal.", "error");
      return;
    }

    setSaving(true);

    try {
      await api.post(`/api/v1/daily-journals/${active.id}/review`, { supervisor_feedback: feedback.trim() });
      toast.notify("Journal reviewed and returned to the trainee.", "success");
      setActive(null);
      await refetch();
    } catch (err) {
      toast.notify(err instanceof Error ? err.message : "Unable to review this journal.", "error");
    } finally {
      setSaving(false);
    }
  }

  if (loading && !data) {
    return (
        <PageLoading label="Loading trainee journals" />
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
          title="Daily Journals Review"
          description="Read trainee daily reflections, confirm field activities and return coaching feedback for the onboarding record."
          actions={
            <Button variant="secondary" onClick={() => void refetch()} loading={loading}>
              Refresh queue
            </Button>
          }
        />

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Metric title="Awaiting Review" value={summary.submitted} description="Submitted by trainees" tone="amber" />
          <Metric title="Reviewed" value={summary.reviewed} description="Feedback returned" tone="emerald" />
          <Metric title="Drafts" value={summary.draft} description="Not yet submitted" />
          <Metric title="Total Entries" value={summary.total} description="Across all enrolments" />
        </div>

        <Card
          title="Journal Queue"
          description="Filter by review status, training day or trainee."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <div className="w-40">
                <Select
                  aria-label="Filter by status"
                  value={status}
                  onChange={(event) => setStatus(event.target.value)}
                  className="h-9"
                >
                  <option value="">All statuses</option>
                  <option value="submitted">Awaiting review</option>
                  <option value="reviewed">Reviewed</option>
                  <option value="draft">Draft</option>
                </Select>
              </div>
              <div className="w-36">
                <Select
                  aria-label="Filter by training day"
                  value={day}
                  onChange={(event) => setDay(event.target.value)}
                  className="h-9"
                >
                  <option value="">All days</option>
                  {Array.from({ length: 13 }, (_, index) => index + 1).map((value) => (
                    <option key={value} value={String(value)}>
                      Day {value}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="w-full sm:w-72">
                <SearchInput
                  value={search}
                  onChange={setSearch}
                  placeholder="Search trainee or entry"
                />
              </div>
            </div>
          }
        >
          {filtered.length === 0 ? (
            <EmptyState icon="journal"
              title="No journals in this view"
              description="Adjust the filters or check back when trainees submit new entries."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[840px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-[10px] font-bold uppercase tracking-[0.08em] text-muted">
                    <th className="pb-2.5 pr-3 font-bold">Trainee</th>
                    <th className="pb-2.5 pr-3 font-bold">Entry</th>
                    <th className="pb-2.5 pr-3 font-bold">Day</th>
                    <th className="pb-2.5 pr-3 font-bold">Submitted</th>
                    <th className="pb-2.5 pr-3 font-bold">Status</th>
                    <th className="pb-2.5 text-right font-bold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filtered.map((journal) => (
                    <tr key={journal.id} className={cn(journal.status === "submitted" && "bg-warning-soft/40")}>
                      <td className="py-3 pr-3">
                        <p className="font-medium text-ink">{traineeName(journal)}</p>
                        <p className="mt-0.5 font-mono text-[11px] text-muted">
                          {journal.enrollment?.enrollment_number ?? "—"}
                        </p>
                      </td>
                      <td className="py-3 pr-3">
                        <p className="max-w-[280px] truncate text-ink-soft">{journal.accomplishments || "No entry content"}</p>
                      </td>
                      <td className="py-3 pr-3 text-xs tabular-nums text-ink-soft">Day {journal.training_day}</td>
                      <td className="py-3 pr-3 text-xs text-ink-soft">
                        {journal.submitted_at ? formatDateTime(journal.submitted_at) : "Not submitted"}
                      </td>
                      <td className="py-3 pr-3">
                        <Badge status={journal.status === "reviewed" ? "reviewed" : journal.status}>
                          {journal.status === "submitted" ? "Awaiting Review" : titleCase(journal.status)}
                        </Badge>
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openJournal(journal)}
                          className="text-xs font-semibold text-brand-dark hover:underline"
                        >
                          {journal.status === "submitted" ? "Review" : "View"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <Modal
        open={Boolean(active)}
        title={active ? `${traineeName(active)} — Day ${active.training_day}` : "Journal entry"}
        description={
          active
            ? `${active.enrollment?.enrollment_number ?? "Enrolment"} · ${formatDate(active.journal_date)} · ${titleCase(active.status)}`
            : undefined
        }
        onClose={() => setActive(null)}
        wide
        footer={
          active?.status === "submitted" ? (
            <>
              <Button variant="secondary" onClick={() => setActive(null)}>
                Cancel
              </Button>
              <Button loading={saving} onClick={() => void submitReview()}>
                Submit Review
              </Button>
            </>
          ) : (
            <Button variant="secondary" onClick={() => setActive(null)}>
              Close
            </Button>
          )
        }
      >
        {active ? (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <MiniStat label="Training Day" value={`Day ${active.training_day}`} />
              <MiniStat label="Mentor" value={active.enrollment?.trainer?.name ?? "Unassigned"} />
              <MiniStat label="Reviewer" value={active.reviewer?.name ?? "Pending"} />
            </div>

            <dl className="grid gap-3 sm:grid-cols-2">
              {detailFields.map(({ key, label }) => (
                <div key={String(key)} className="rounded-md border border-line bg-surface-low p-3">
                  <dt className="text-[10px] font-bold uppercase tracking-[0.08em] text-muted">{label}</dt>
                  <dd className="mt-1 whitespace-pre-line text-sm leading-6 text-ink-soft">
                    {String(active[key] ?? "") || "—"}
                  </dd>
                </div>
              ))}
            </dl>

            {(active.attachments?.length ?? 0) > 0 && (
              <div className="rounded-md border border-line bg-surface-low p-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-muted">Attachments</p>
                <ul className="mt-2 space-y-1.5">
                  {active.attachments!.map((attachment) => {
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
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {active.status === "submitted" ? (
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-ink-soft">Supervisor feedback</span>
                <Textarea
                  className="min-h-28 w-full"
                  value={feedback}
                  onChange={(event) => setFeedback(event.target.value)}
                  placeholder="Confirm what was done well and note any follow-up actions for the trainee."
                />
              </label>
            ) : active.supervisor_feedback ? (
              <div className="rounded-md border border-success-border bg-success-soft p-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-success">Review feedback</p>
                <p className="mt-1 whitespace-pre-line text-sm leading-6 text-success">{active.supervisor_feedback}</p>
                <p className="mt-1 text-xs text-success">
                  {active.reviewer?.name ?? "Reviewer"} · {formatDateTime(active.reviewed_at)}
                </p>
              </div>
            ) : (
              <p className="text-sm text-muted">This entry is still a draft and cannot be reviewed yet.</p>
            )}
          </div>
        ) : null}
      </Modal>
    </>
  );
}

function Metric({
  title,
  value,
  description,
  tone,
}: {
  title: string;
  value: number;
  description: string;
  tone?: "amber" | "emerald";
}) {
  return (
    <div className="rounded-lg border border-line bg-surface p-4">
      <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-muted">{title}</p>
      <p
        className={cn(
          "mt-1.5 text-2xl font-semibold tabular-nums tracking-tight",
          tone === "amber" ? "text-warning" : tone === "emerald" ? "text-success" : "text-ink"
        )}
      >
        {value}
      </p>
      <p className="mt-0.5 text-xs text-muted">{description}</p>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-surface-low p-2.5">
      <p className="text-[10px] font-bold uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-0.5 text-sm font-semibold text-ink">{value}</p>
    </div>
  );
}
