export interface TraineeDashboardData {
  trainee: { id: number; name: string; trainee_number?: string | null };
  enrollment: { id: number; enrollment_number: string; status: string };
  cohort: {
    programme?: string | null;
    mentor?: string | null;
    phase?: string | null;
    day?: number;
    days_total?: number;
  };
  progress: {
    progress: number;
    modules_completed: number;
    modules_total: number;
    current_phase?: string | null;
  };
  counts: {
    activities_completed: number;
    activities_total: number;
    journals_submitted: number;
    journals_total: number;
    journal_streak: number;
    assessments_passed: number;
    assessments_total: number;
    self_rated: number;
    competencies_total: number;
  };
  current_module: {
    id: number;
    code: string;
    title: string;
    training_day?: number | null;
    activity_type?: string | null;
    status: string;
    phase?: string | null;
    process_owner?: { name: string } | null;
    due_date?: string | null;
  } | null;
  task_queue: Array<{
    id: string;
    type: string;
    title: string;
    code?: string | null;
    context?: string | null;
    due_date?: string | null;
    status: string;
    href: string;
    action: string;
  }>;
  today_journal: {
    day: number;
    status: string;
    prompt: string;
    submitted_at?: string | null;
  };
  evaluation: {
    self_rated: number;
    total: number;
    review_session?: {
      title: string;
      starts_at?: string | null;
      location?: string | null;
      evaluator?: string | null;
    } | null;
  };
  latest_feedback?: {
    day: number;
    feedback: string;
    reviewer?: string | null;
    reviewed_at?: string | null;
  } | null;
  recent_journals: Array<{
    training_day: number;
    status: string;
    submitted_at?: string | null;
  }>;
}
