"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { api } from "@/lib/api/client";
import { useApi } from "@/lib/hooks";
import { useToast } from "@/components/ui/Toast";
import { formatDate, titleCase } from "@/lib/format";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Modal,
  PageLoading,
  Textarea,
  cn,
} from "@/components/ui/Primitives";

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
  const [saving, setSaving] = useState<"draft" | "submit" | null>(null);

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
    if (!open) return;
    setForm({ ...emptyForm, ...Object.fromEntries(fields.map(({ key }) => [key, String(activeJournal?.[key] ?? "")])) });
  }, [activeJournal, open, activeDay]);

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

  async function save(submit: boolean) {
    if (!activeDay) return;

    setSaving(submit ? "submit" : "draft");

    try {
      await api.put(`/api/v1/my/daily-journals/${activeDay}`, {
        ...form,
        submit,
      });
      toast.notify(submit ? "Journal submitted for mentor review." : "Journal saved as draft.", "success");
      await refetch();
      setOpen(false);
    } catch (err) {
      toast.notify(err instanceof Error ? err.message : "Unable to save this journal.", "error");
    } finally {
      setSaving(null);
    }
  }

  const filtered = journals.filter((journal) => (filter === "all" ? true : journal.status === filter));
  const reviewed = summary?.reviewed ?? 0;
  const total = summary?.total ?? 13;

  if (loading && !data) {
    return (
      <DashboardLayout>
        <PageLoading label="Loading your daily journals" />
      </DashboardLayout>
    );
  }

  if (error && !data) {
    return (
      <DashboardLayout>
        <ErrorState message={error} onRetry={refetch} />
      </DashboardLayout>
    );
  }

  if (!data || !summary) return null;

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-[1.75rem]">Daily Onboarding Journals</h1>
            <p className="mt-1 text-sm text-muted">
              {summary.streak}-day logging streak · {summary.submitted} / {total} required entries submitted for this programme
            </p>
          </div>
          <Button onClick={() => openEntry(summary.current_day)}>
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
            New Journal Entry
          </Button>
        </div>

        <section className={cn("rounded-lg border p-5", summary.due_today ? "border-amber-200 bg-amber-50/60" : "border-line bg-surface")}>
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
              <EmptyState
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
                <span className="mb-1.5 block text-xs font-semibold text-ink-soft">{label}</span>
                <Textarea
                  className="min-h-24 w-full"
                  value={form[key] ?? ""}
                  placeholder={hint}
                  disabled={activeJournal?.status === "reviewed"}
                  onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))}
                />
              </label>
            ))}
          </div>

          {activeJournal?.supervisor_feedback ? (
            <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-emerald-700">Mentor feedback</p>
              <p className="mt-1 text-sm leading-6 text-emerald-900">{activeJournal.supervisor_feedback}</p>
              {activeJournal.reviewer ? <p className="mt-1 text-xs text-emerald-700">— {activeJournal.reviewer.name}</p> : null}
            </div>
          ) : null}
        </div>
      </Modal>
    </DashboardLayout>
  );
}
