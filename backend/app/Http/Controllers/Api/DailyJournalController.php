<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityAssignment;
use App\Models\DailyJournal;
use App\Models\Enrollment;
use App\Models\TrainingModule;
use App\Services\AuditLogger;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

class DailyJournalController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();
        $isTrainee = $user->role?->slug === 'etc_trainee';
        $enrollment = null;

        $query = DailyJournal::with(['enrollment.trainee.user:id,name', 'enrollment.trainer:id,name', 'reviewer:id,name']);

        if ($isTrainee) {
            $enrollment = Enrollment::with([
                'curriculumVersion.program',
                'curriculumVersion.phases.modules',
                'activityAssignments',
                'trainer:id,name',
                'supervisor:id,name',
            ])->whereHas('trainee', fn ($query) => $query->where('user_id', $user->id))
                ->latest('id')
                ->firstOrFail();

            $query->where('enrollment_id', $enrollment->id);
        } elseif (! $user->hasPermission('journals.review')) {
            abort(403);
        } else {
            $query
                ->when($request->filled('status'), fn ($query) => $query->where('status', $request->status))
                ->when($request->filled('trainee_id'), fn ($query) => $query->whereHas(
                    'enrollment',
                    fn ($enrollment) => $enrollment->where('trainee_id', $request->trainee_id)
                ))
                ->when($request->filled('search'), function ($query) use ($request) {
                    $search = '%' . $request->search . '%';
                    $query->whereHas('enrollment.trainee', fn ($trainee) => $trainee
                        ->whereRaw("(first_name || ' ' || last_name) ilike ?", [$search]));
                })
                ->when($request->filled('day'), fn ($query) => $query->where('training_day', $request->day));
        }

        $journals = $query->orderByDesc('training_day')->orderByDesc('id')->get();

        if ($isTrainee && $enrollment) {
            $modules = collect($enrollment->curriculumVersion?->phases ?? [])
                ->flatMap(fn ($phase) => $phase->modules)
                ->sortBy('training_day')
                ->values();

            $assignments = $enrollment->activityAssignments->keyBy('training_module_id');
            $currentDay = (int) ($modules->first(
                fn ($module) => ($assignments[$module->id]->status ?? 'not_started') !== 'completed'
            )?->training_day ?? 13);

            $submitted = $journals->whereIn('status', ['submitted', 'reviewed'])->count();
            $reviewed = $journals->where('status', 'reviewed')->count();
            $days = $journals->whereIn('status', ['submitted', 'reviewed'])->pluck('training_day')->sort()->values();
            $cursor = $days->contains($currentDay) ? $currentDay : $currentDay - 1;
            $streak = 0;

            while ($cursor >= 1 && $days->contains($cursor)) {
                $streak++;
                $cursor--;
            }

            $today = $journals->firstWhere('training_day', $currentDay);
            $todayModules = $modules->where('training_day', $currentDay)->pluck('title');

            return response()->json([
                'journals' => $journals,
                'summary' => [
                    'current_day' => $currentDay,
                    'submitted' => $submitted,
                    'reviewed' => $reviewed,
                    'total' => 13,
                    'streak' => $streak,
                    'due_today' => ! $today || ! in_array($today->status, ['submitted', 'reviewed'], true),
                    'today_status' => $today?->status ?? 'not_started',
                    'this_week_submitted' => $journals
                        ->whereIn('status', ['submitted', 'reviewed'])
                        ->where('training_day', '>', max(1, $currentDay - 5))
                        ->where('training_day', '<=', $currentDay)
                        ->count(),
                    'prompt' => $todayModules->isNotEmpty()
                        ? 'Document your observations from ' . $todayModules->implode(' and ') . ', including the key checks you performed and any open questions for your mentor.'
                        : 'Summarise today\'s onboarding activities and note any questions for your mentor.',
                    'latest_feedback' => $journals->whereNotNull('supervisor_feedback')->sortByDesc('training_day')->first(),
                ],
                'cohort' => [
                    'programme' => $enrollment->curriculumVersion?->program?->name,
                    'mentor' => $enrollment->trainer?->name ?? $enrollment->supervisor?->name,
                    'phase' => $enrollment->currentPhase?->name,
                    'day' => $currentDay,
                    'days_total' => 13,
                ],
                'days' => $modules
                    ->groupBy('training_day')
                    ->map(fn (Collection $dayModules) => $dayModules->pluck('title')->values()),
            ]);
        }

        return response()->json([
            'journals' => $journals,
            'summary' => [
                'total' => $journals->count(),
                'submitted' => $journals->where('status', 'submitted')->count(),
                'reviewed' => $journals->where('status', 'reviewed')->count(),
                'draft' => $journals->where('status', 'draft')->count(),
            ],
        ]);
    }

    public function save(Request $request, int $day, AuditLogger $audit)
    {
        abort_unless($day >= 1 && $day <= 13, 404);
        $enrollment = $this->ownEnrollment($request);
        $data = $request->validate([
            'journal_date' => ['nullable', 'date'],
            'accomplishments' => ['nullable', 'string', 'max:10000'],
            'activities_attended' => ['nullable', 'string', 'max:10000'],
            'lessons_learned' => ['nullable', 'string', 'max:10000'],
            'challenges' => ['nullable', 'string', 'max:10000'],
            'reflections' => ['nullable', 'string', 'max:10000'],
            'remarks' => ['nullable', 'string', 'max:10000'],
            'submit' => ['sometimes', 'boolean'],
        ]);
        $submit = (bool) ($data['submit'] ?? false);
        unset($data['submit']);

        $journal = DailyJournal::firstOrNew(['enrollment_id' => $enrollment->id, 'training_day' => $day]);
        abort_if($journal->status === 'reviewed', 409, 'This journal has already been reviewed.');

        $journal->fill($data);

        if (! $journal->exists && empty($journal->journal_date)) {
            $journal->journal_date = now()->toDateString();
        }

        // Editing a submitted entry must not silently pull it out of the
        // mentor review queue, so only an explicit submit promotes a draft.
        if ($submit) {
            $journal->status = 'submitted';
            $journal->submitted_at = now();
        } elseif (! $journal->exists || $journal->status === 'draft') {
            $journal->status = 'draft';
        }

        $journal->save();

        $audit->record($request, 'journal.saved', 'DailyJournal', $journal->id, "Day {$day} journal " . ($submit ? 'submitted.' : 'saved as draft.'));

        return response()->json(['journal' => $journal, 'message' => $submit ? 'Journal submitted for review.' : 'Draft saved.']);
    }

    public function review(Request $request, DailyJournal $journal, AuditLogger $audit)
    {
        abort_unless($request->user()->hasPermission('journals.review'), 403);

        $data = $request->validate(['supervisor_feedback' => ['required', 'string', 'max:10000']]);
        abort_unless($journal->status === 'submitted', 409, 'Only submitted journals can be reviewed.');

        $journal->update([
            ...$data,
            'status' => 'reviewed',
            'reviewed_by' => $request->user()->id,
            'reviewed_at' => now(),
        ]);

        $audit->record($request, 'journal.reviewed', 'DailyJournal', $journal->id, 'Daily journal reviewed.');

        return response()->json(['journal' => $journal->load('reviewer:id,name'), 'message' => 'Journal reviewed.']);
    }

    private function ownEnrollment(Request $request): Enrollment
    {
        return Enrollment::whereHas('trainee', fn ($query) => $query->where('user_id', $request->user()->id))
            ->whereIn('status', ['enrolled', 'ongoing', 'pending_review'])
            ->latest('id')
            ->firstOrFail();
    }
}
