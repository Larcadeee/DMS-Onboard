<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityAssignment;
use App\Models\Assessment;
use App\Models\AssessmentAttempt;
use App\Models\AssessmentResponse;
use App\Models\CompetencyEvaluation;
use App\Models\DailyJournal;
use App\Models\Enrollment;
use App\Models\ModuleCompletion;
use App\Models\ProgrammeActivity;
use App\Models\SessionAttendance;
use App\Models\TraineeEnrollment;
use App\Models\TrainingMaterial;
use App\Models\TrainingModule;
use App\Models\TrainingSession;
use App\Services\AuditLogger;
use App\Services\ProgressCalculator;
use App\Services\StaffNotifier;
use App\Services\TraineeProfileService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

class TraineePortalController extends Controller
{
    public function sidebar(Request $request, ProgressCalculator $calculator)
    {
        [, $enrollment] = $this->context($request);

        $modules = $this->curriculumModules($enrollment);
        $assignments = $enrollment->activityAssignments->keyBy('training_module_id');
        $day = $this->currentDay($modules, $assignments);

        $assessmentState = $this->assessmentState($enrollment, $modules);
        $journalSummary = $this->journalSummary($enrollment, $day);

        return response()->json([
            'day' => $day,
            'days_total' => 13,
            'current_activity_id' => $modules->first(
                fn ($module) => ($assignments[$module->id]->status ?? 'not_started') !== 'completed'
            )?->id,
            'journal_due' => $journalSummary['due_today'],
            'assessments_pending' => $assessmentState['summary']['pending'],
            'cohort' => $this->cohort($enrollment, $day),
            'progress' => $calculator->forEnrollment($enrollment),
        ]);
    }

    public function dashboard(Request $request, ProgressCalculator $calculator)
    {
        [$trainee, $enrollment] = $this->context($request);

        $enrollment->loadMissing([
            'curriculumVersion.program',
            'curriculumVersion.phases.modules.competencies',
            'curriculumVersion.phases.modules.materials',
            'curriculumVersion.phases.modules.processOwner:id,name',
            'curriculumVersion.phases.modules.assessments',
            'currentPhase',
            'trainer:id,name',
            'supervisor:id,name',
            'activityAssignments',
            'dailyJournals',
            'assessmentAttempts.assessment',
            'competencyEvaluations',
        ]);

        $modules = $this->curriculumModules($enrollment);
        $assignments = $enrollment->activityAssignments->keyBy('training_module_id');
        $day = $this->currentDay($modules, $assignments);
        $progress = $calculator->forEnrollment($enrollment);
        $assessmentState = $this->assessmentState($enrollment, $modules);
        $journalSummary = $this->journalSummary($enrollment, $day);

        $currentModule = $modules->first(
            fn ($module) => ($assignments[$module->id]->status ?? 'not_started') !== 'completed'
        );

        $completedActivities = $modules->filter(
            fn ($module) => ($assignments[$module->id]->status ?? 'not_started') === 'completed'
        )->count();

        $competencies = $this->competencyCriteria($enrollment, $modules);
        $selfRated = $competencies->filter(fn ($criterion) => $criterion['self_rating'] !== null)->count();

        $taskQueue = $this->taskQueue($modules, $assignments, $assessmentState['assessments'], $competencies, $day);

        $todayJournal = $enrollment->dailyJournals->firstWhere('training_day', $day);

        $reviewSession = TrainingSession::with('trainingModule:id,title,training_day')
            ->whereHas('trainingModule', fn ($query) => $query->where('training_day', '>=', 11))
            ->where('starts_at', '>=', now()->startOfDay())
            ->orderBy('starts_at')
            ->first();

        $latestFeedback = $enrollment->dailyJournals
            ->whereNotNull('supervisor_feedback')
            ->sortByDesc('training_day')
            ->first();

        return response()->json([
            'trainee' => $trainee,
            'enrollment' => $this->enrollmentSummary($enrollment),
            'cohort' => $this->cohort($enrollment, $day),
            'progress' => $progress,
            'current_module' => $currentModule ? [
                'id' => $currentModule->id,
                'code' => $currentModule->code,
                'title' => $currentModule->title,
                'training_day' => $currentModule->training_day,
                'activity_type' => $currentModule->activity_type,
                'status' => $assignments[$currentModule->id]->status ?? 'not_started',
                'phase' => $currentModule->phase_name,
                'process_owner' => $currentModule->processOwner?->name,
                'due_date' => $currentModule->due_date,
            ] : null,
            'counts' => [
                'activities_completed' => $completedActivities,
                'activities_total' => $modules->count(),
                'journals_submitted' => $journalSummary['submitted'],
                'journals_total' => $journalSummary['total'],
                'journal_streak' => $journalSummary['streak'],
                'assessments_passed' => $assessmentState['summary']['passed'],
                'assessments_total' => $assessmentState['summary']['total'],
                'self_rated' => $selfRated,
                'competencies_total' => $competencies->count(),
            ],
            'task_queue' => $taskQueue,
            'today_journal' => [
                'day' => $day,
                'status' => $todayJournal?->status ?? 'not_started',
                'prompt' => $this->journalPrompt($modules, $day),
                'submitted_at' => $todayJournal?->submitted_at,
            ],
            'evaluation' => [
                'self_rated' => $selfRated,
                'total' => $competencies->count(),
                'review_session' => $reviewSession ? [
                    'title' => $reviewSession->title,
                    'starts_at' => $reviewSession->starts_at,
                    'location' => $reviewSession->location,
                    'evaluator' => $enrollment->supervisor?->name ?? $enrollment->trainer?->name,
                ] : null,
            ],
            'latest_feedback' => $latestFeedback ? [
                'day' => $latestFeedback->training_day,
                'feedback' => $latestFeedback->supervisor_feedback,
                'reviewer' => $enrollment->supervisor?->name ?? $enrollment->trainer?->name,
                'reviewed_at' => $latestFeedback->reviewed_at,
            ] : null,
            'recent_journals' => $enrollment->dailyJournals->sortByDesc('training_day')->take(3)->values(),
        ]);
    }

    public function program(Request $request, ProgressCalculator $calculator)
    {
        [$trainee, $enrollment] = $this->context($request);

        $enrollment->loadMissing([
            'curriculumVersion.program',
            'curriculumVersion.phases.modules.competencies',
            'curriculumVersion.phases.modules.materials' => fn ($query) => $query->where('status', 'published'),
            'curriculumVersion.phases.modules.processOwner:id,name',
            'currentPhase',
            'trainer:id,name',
            'supervisor:id,name',
            'activityAssignments',
            'dailyJournals',
        ]);

        $modules = $this->curriculumModules($enrollment);
        $assignments = $enrollment->activityAssignments->keyBy('training_module_id');
        $day = $this->currentDay($modules, $assignments);
        $completedIds = $enrollment->moduleCompletions->pluck('training_module_id')->all();

        $phases = $enrollment->curriculumVersion->phases->map(function ($phase) use ($assignments, $completedIds) {
            $phaseModules = $phase->modules
                ->sortBy([['training_day', 'asc'], ['sort_order', 'asc']])
                ->values()
                ->map(function ($module) use ($assignments, $completedIds) {
                $assignment = $assignments->get($module->id);
                $status = $assignment?->status
                    ?? (in_array($module->id, $completedIds, true) ? 'completed' : 'not_started');

                return [
                    'id' => $module->id,
                    'code' => $module->code,
                    'title' => $module->title,
                    'description' => $module->description,
                    'training_day' => $module->training_day,
                    'activity_type' => $module->activity_type,
                    'activity_status' => $status,
                    'is_completed' => $status === 'completed',
                    'completion_date' => $assignment?->completed_at,
                    'steps_total' => count($module->activity_steps ?? []),
                    'steps_completed' => collect($assignment?->checklist ?? [])->filter()->count(),
                    'due_date' => $module->due_date,
                    'process_owner' => $module->processOwner ? [
                        'id' => $module->processOwner->id,
                        'name' => $module->processOwner->name,
                    ] : null,
                ];
            })->values();

            return [
                'id' => $phase->id,
                'phase_number' => $phase->phase_number,
                'programme_phase_number' => $phase->programme_phase_number ?? $phase->phase_number,
                'name' => $phase->name,
                'description' => $phase->description,
                'start_day' => $phaseModules->min('training_day'),
                'end_day' => $phaseModules->max('training_day'),
                'completed_modules' => $phaseModules->where('is_completed', true)->count(),
                'is_completed' => $phaseModules->isNotEmpty() && $phaseModules->every(fn ($module) => $module['is_completed']),
                'modules' => $phaseModules->all(),
            ];
        });

        $days = collect(range(1, 13))->map(function ($dayNumber) use ($modules, $assignments, $day) {
            $dayModules = $modules->where('training_day', $dayNumber)->values();
            $completed = $dayModules->filter(
                fn ($module) => ($assignments[$module->id]->status ?? 'not_started') === 'completed'
            )->count();

            return [
                'day' => $dayNumber,
                'activities_total' => $dayModules->count(),
                'activities_completed' => $completed,
                'is_complete' => $dayModules->count() > 0 && $completed === $dayModules->count(),
                'is_current' => $dayNumber === $day,
                'activity_ids' => $dayModules->pluck('id')->values(),
            ];
        });

        return response()->json([
            'trainee' => $trainee,
            'enrollment' => $this->enrollmentSummary($enrollment),
            'cohort' => $this->cohort($enrollment, $day),
            'phases' => $phases,
            'days' => $days,
            'current_day' => $day,
            'progress' => $calculator->forEnrollment($enrollment),
            'summary' => [
                'activities_total' => $modules->count(),
                'activities_completed' => $assignments->where('status', 'completed')->count(),
                'days_total' => 13,
                'days_completed' => $days->where('is_complete', true)->count(),
                'phases_total' => $phases->count(),
            ],
        ]);
    }

    public function activity(Request $request, TrainingModule $module)
    {
        [, $enrollment] = $this->context($request);

        abort_unless(
            $module->curriculumPhase?->curriculum_version_id === $enrollment->curriculum_version_id,
            403,
            'This activity is not part of your onboarding programme.'
        );

        $module->load([
            'curriculumPhase:id,name,programme_phase_number',
            'processOwner:id,name',
            'competencies',
            'materials' => fn ($query) => $query->where('status', 'published'),
            'assessments' => fn ($query) => $query->where('is_published', true),
        ]);

        $assignment = ActivityAssignment::firstOrCreate(
            ['enrollment_id' => $enrollment->id, 'training_module_id' => $module->id],
            ['status' => 'not_started', 'checklist' => []]
        );

        $checklist = collect($assignment->checklist ?? []);
        $steps = collect($module->activity_steps ?? [])->values()->map(function ($step, $index) use ($checklist) {
            $title = is_array($step) ? ($step['title'] ?? null) : null;
            $description = is_array($step) ? ($step['description'] ?? null) : null;

            return [
                'index' => $index,
                'title' => $title ?? ($step ?: "Step " . ($index + 1)),
                'description' => $description,
                'completed' => (bool) ($checklist[$index] ?? false),
            ];
        });

        $attempts = AssessmentAttempt::with('assessment:id,title,assessment_type,passing_score,release_results')
            ->where('enrollment_id', $enrollment->id)
            ->whereIn('assessment_id', $module->assessments->pluck('id'))
            ->orderByDesc('attempt_number')
            ->get();

        $ordered = $this->curriculumModules($enrollment);
        $position = $ordered->search(fn ($item) => $item->id === $module->id);

        return response()->json([
            'activity' => $module,
            'assignment' => $assignment,
            'steps' => $steps,
            'attempts' => $attempts,
            'phase' => $module->curriculumPhase,
            'next_activity_id' => $position !== false ? $ordered->get($position + 1)?->id : null,
            'previous_activity_id' => $position !== false && $position > 0 ? $ordered->get($position - 1)?->id : null,
            'programme' => [
                'day' => $module->training_day,
                'days_total' => 13,
                'phase_number' => $module->curriculumPhase?->programme_phase_number,
                'phase_name' => $module->curriculumPhase?->name,
                'process_owner' => $module->processOwner?->name,
            ],
        ]);
    }

    public function updateActivity(Request $request, TrainingModule $module, AuditLogger $audit)
    {
        [, $enrollment] = $this->context($request);

        abort_unless(
            $module->curriculumPhase?->curriculum_version_id === $enrollment->curriculum_version_id,
            403,
            'This activity is not part of your onboarding programme.'
        );

        $data = $request->validate([
            'checklist' => ['sometimes', 'array'],
            'checklist.*' => ['boolean'],
            'remarks' => ['nullable', 'string', 'max:5000'],
            'complete' => ['sometimes', 'boolean'],
        ]);

        $assignment = ActivityAssignment::firstOrCreate(
            ['enrollment_id' => $enrollment->id, 'training_module_id' => $module->id],
            ['status' => 'not_started', 'checklist' => []]
        );

        abort_if($assignment->status === 'completed', 409, 'This activity has already been completed.');

        if (array_key_exists('checklist', $data)) {
            $allowed = count($module->activity_steps ?? []);
            $assignment->checklist = collect($data['checklist'])->take($allowed)->map(fn ($value) => (bool) $value)->values()->all();
        }

        if (array_key_exists('remarks', $data)) {
            $assignment->remarks = $data['remarks'];
        }

        $steps = $module->activity_steps ?? [];
        $allChecked = count($steps) > 0
            && count($assignment->checklist ?? []) >= count($steps)
            && count(array_filter($assignment->checklist)) === count($steps);

        if (($data['complete'] ?? false) || $allChecked) {
            $assignment->status = 'completed';
            $assignment->completed_at = now();
            $assignment->completed_by = $request->user()->id;
            $assignment->checklist = array_fill(0, count($steps), true);

            ModuleCompletion::updateOrCreate(
                ['enrollment_id' => $enrollment->id, 'training_module_id' => $module->id],
                ['completed_at' => now(), 'completed_by' => $request->user()->id]
            );

            $this->advancePhase($enrollment);
        } elseif ($assignment->status === 'not_started') {
            $assignment->status = 'in_progress';
            $assignment->started_at = now();
        }

        $assignment->save();

        $audit->record(
            $request,
            'activity.updated',
            'ActivityAssignment',
            $assignment->id,
            $assignment->status === 'completed' ? 'Activity completed by trainee.' : 'Activity progress updated.'
        );

        return response()->json(['assignment' => $assignment->fresh(), 'message' => $assignment->status === 'completed' ? 'Activity completed.' : 'Progress saved.']);
    }

    public function materials(Request $request)
    {
        if ($legacy = $this->legacyContext($request)) {
            [, $enrollment] = $legacy;

            $moduleIds = $this->curriculumModules($enrollment)->pluck('id');

            $materials = TrainingMaterial::with(['module:id,title', 'phase:id,name', 'program:id,name'])
                ->where('status', 'published')
                ->where(function ($query) use ($moduleIds, $enrollment) {
                    $query->whereIn('training_module_id', $moduleIds)
                        ->orWhere('program_id', $enrollment->curriculumVersion?->program_id);
                })
                ->orderByDesc('created_at')
                ->get();

            return response()->json(['materials' => $materials]);
        }

        $enrollment = $this->programmeEnrollment($request);

        if (! $enrollment) {
            return response()->json(['materials' => []]);
        }

        $activityIds = $enrollment->programme?->activities()->pluck('id') ?? collect();

        $materials = TrainingMaterial::with(['module:id,title', 'phase:id,name', 'program:id,name'])
            ->where('status', 'published')
            ->where(function ($query) use ($activityIds, $enrollment) {
                $query->whereIn('programme_activity_id', $activityIds)
                    ->orWhere('programme_id', $enrollment->programme_id);
            })
            ->orderByDesc('created_at')
            ->get();

        return response()->json(['materials' => $materials]);
    }

    public function schedule(Request $request)
    {
        [, $enrollment] = $this->context($request);

        $records = SessionAttendance::with([
            'trainingSession.trainingModule:id,title,training_day',
            'trainingSession.trainingModule.curriculumPhase:id,name',
        ])
            ->where('enrollment_id', $enrollment->id)
            ->get();

        $sessions = $records->pluck('trainingSession')->filter()->sortBy('starts_at')->values();

        return response()->json(['sessions' => $sessions, 'attendance' => $records]);
    }

    public function assessments(Request $request)
    {
        if ($legacy = $this->legacyContext($request)) {
            [, $enrollment] = $legacy;
            $modules = $this->curriculumModules($enrollment);
            $state = $this->assessmentState($enrollment, $modules);

            return response()->json($state);
        }

        $enrollment = $this->programmeEnrollment($request);

        return response()->json(
            $enrollment ? $this->programmeAssessmentState($enrollment) : $this->emptyAssessmentState()
        );
    }

    public function evaluation(Request $request)
    {
        if (! $legacy = $this->legacyContext($request)) {
            return $this->programmeEvaluationResponse($request);
        }

        [, $enrollment] = $legacy;

        $enrollment->loadMissing([
            'curriculumVersion.phases.modules.competencies',
            'curriculumVersion.phases.modules.assessments',
            'assessmentAttempts.assessment',
            'competencyEvaluations',
            'trainer:id,name',
            'supervisor:id,name',
        ]);

        $modules = $this->curriculumModules($enrollment);
        $criteria = $this->competencyCriteria($enrollment, $modules);
        $assessmentState = $this->assessmentState($enrollment, $modules);

        $practicalModules = $modules->where('is_required', true)->filter(
            fn ($module) => in_array($module->activity_type, ['practical', 'deployment'], true)
        );
        $practicalCompleted = $practicalModules->filter(
            fn ($module) => $this->assignmentStatus($enrollment, $module) === 'completed'
        )->count();

        $selfRated = $criteria->whereNotNull('self_rating')->count();
        $mentorRated = $criteria->whereNotNull('mentor_rating')->count();

        $reviewSession = TrainingSession::with('trainingModule:id,title,training_day')
            ->whereHas('trainingModule', fn ($query) => $query->where('training_day', '>=', 11))
            ->orderBy('starts_at')
            ->first();

        return response()->json([
            'enrollment' => $this->enrollmentSummary($enrollment),
            'cohort' => $this->cohort($enrollment, $this->currentDayFromModules($enrollment)),
            'criteria' => $criteria,
            'readiness' => [
                'practical_completed' => $practicalCompleted,
                'practical_total' => $practicalModules->count(),
                'assessments_passed' => $assessmentState['summary']['passed'],
                'assessments_total' => $assessmentState['summary']['total'],
                'self_rated' => $selfRated,
                'criteria_total' => $criteria->count(),
                'mentor_rated' => $mentorRated,
            ],
            'review_session' => $reviewSession ? [
                'title' => $reviewSession->title,
                'starts_at' => $reviewSession->starts_at,
                'location' => $reviewSession->location,
                'evaluator' => $enrollment->supervisor?->name ?? $enrollment->trainer?->name,
            ] : null,
        ]);
    }

    public function saveSelfEvaluation(Request $request, \App\Models\ModuleCompetency $competency, AuditLogger $audit)
    {
        $legacy = $this->legacyContext($request);

        $data = $request->validate([
            'rating' => ['required', 'integer', 'between:1,5'],
            'evidence' => ['nullable', 'string', 'max:5000'],
        ]);

        if ($legacy) {
            [, $enrollment] = $legacy;
            $moduleIds = $this->curriculumModules($enrollment)->pluck('id');
            $authorized = $moduleIds->contains($competency->training_module_id);
        } else {
            $enrollment = $this->programmeEnrollment($request);
            abort_unless($enrollment, 404, 'No onboarding enrollment was found.');
            $activityIds = $enrollment->programme?->activities()->pluck('id') ?? collect();
            $authorized = ModuleCompetency::whereKey($competency->id)
                ->whereIn('programme_activity_id', $activityIds)
                ->exists();
        }

        abort_unless($authorized, 403, 'This competency is not part of your programme.');

        $evaluation = CompetencyEvaluation::where('enrollment_id', $enrollment->id)
            ->where('module_competency_id', $competency->id)
            ->orderByDesc('evaluation_number')
            ->first();

        if ($evaluation) {
            $evaluation->update([
                'self_rating' => $data['rating'],
                'self_rated_at' => now(),
                'evidence' => $data['evidence'] ?? $evaluation->evidence,
            ]);
        } else {
            $evaluation = CompetencyEvaluation::create([
                'enrollment_id' => $enrollment->id,
                'module_competency_id' => $competency->id,
                'evaluation_number' => 1,
                'evaluator_id' => $request->user()->id,
                'self_rating' => $data['rating'],
                'self_rated_at' => now(),
                'evidence' => $data['evidence'] ?? null,
                'status' => 'self_review',
            ]);
        }

        $audit->record($request, 'evaluation.self_rated', 'CompetencyEvaluation', $evaluation->id, 'Trainee submitted a self-rating.');

        return response()->json(['message' => 'Self-rating saved.', 'evaluation' => $evaluation]);
    }

    public function startAttempt(Request $request, Assessment $assessment)
    {
        $legacy = $this->legacyContext($request);

        if ($legacy) {
            [, $enrollment] = $legacy;
            abort_unless($assessment->trainingModule?->curriculumPhase?->curriculum_version_id === $enrollment->curriculum_version_id, 403, 'This assessment is not assigned to you.');
            $enrollmentId = $enrollment->id;
        } else {
            $enrollment = $this->programmeEnrollment($request);
            abort_unless($enrollment, 404, 'No onboarding enrollment was found.');
            $activityIds = $enrollment->programme?->activities()->pluck('id') ?? collect();
            abort_unless(
                $assessment->programme_activity_id && $activityIds->contains($assessment->programme_activity_id),
                403,
                'This assessment is not assigned to you.'
            );
            $enrollmentId = $enrollment->id;
        }

        abort_unless($assessment->is_published && $assessment->assessment_type === 'written', 422, 'This assessment is not available.');

        if ($availabilityError = $this->assessmentAvailabilityError($assessment)) {
            return response()->json(['message' => $availabilityError], 422);
        }

        $activeAttempt = AssessmentAttempt::where('assessment_id', $assessment->id)
            ->where('enrollment_id', $enrollmentId)
            ->where('status', 'in_progress')
            ->latest()
            ->first();

        if ($activeAttempt) {
            if ($this->expireAttemptIfNeeded($activeAttempt)) {
                return response()->json(['message' => 'The time limit for your previous attempt expired and it was submitted automatically.'], 422);
            }

            return response()->json([
                'message' => 'Resuming your attempt.',
                'attempt' => $activeAttempt,
                'questions' => $assessment->questions()->get(['id', 'question_type', 'question_text', 'options', 'points']),
            ]);
        }

        $used = AssessmentAttempt::where('assessment_id', $assessment->id)
            ->where('enrollment_id', $enrollmentId)->count();

        if ($used >= $assessment->attempts_allowed) {
            return response()->json(['message' => 'You have reached the allowed number of attempts.'], 422);
        }

        $attempt = AssessmentAttempt::create([
            'assessment_id' => $assessment->id,
            'enrollment_id' => $enrollmentId,
            'attempt_number' => $used + 1,
            'started_at' => now(),
            'status' => 'in_progress',
        ]);

        $questions = $assessment->questions()->get(['id', 'question_type', 'question_text', 'options', 'points']);

        return response()->json(['message' => 'Attempt started.', 'attempt' => $attempt, 'questions' => $questions], 201);
    }

    public function attempt(Request $request, AssessmentAttempt $attempt)
    {
        abort_unless($this->ownsAttempt($request, $attempt), 403);

        if ($this->expireAttemptIfNeeded($attempt)) {
            return response()->json(['message' => 'The time limit for this attempt has expired. It was submitted automatically.'], 422);
        }

        $responses = $attempt->responses()
            ->get(['assessment_question_id', 'answer'])
            ->keyBy('assessment_question_id');

        return response()->json([
            'attempt' => $attempt->load('assessment:id,title,assessment_type,time_limit_minutes,passing_score,total_points,release_results'),
            'questions' => $attempt->assessment->questions()
                ->get(['id', 'question_type', 'question_text', 'options', 'points']),
            'responses' => $responses,
        ]);
    }

    public function submitAttempt(Request $request, AssessmentAttempt $attempt, AuditLogger $audit)
    {
        abort_unless($this->ownsAttempt($request, $attempt), 403);

        $deadline = $this->attemptDeadline($attempt);
        if ($deadline && now()->gt($deadline)) {
            $attempt->update(['status' => 'submitted', 'submitted_at' => $deadline]);

            return response()->json(['message' => 'The time limit for this assessment has expired. Your attempt was closed.'], 422);
        }
        abort_unless($attempt->status === 'in_progress', 422, 'This attempt was already submitted.');

        $data = $request->validate([
            'answers' => ['required', 'array'],
            'answers.*.question_id' => ['required', 'exists:assessment_questions,id'],
            'answers.*.answer' => ['nullable'],
        ]);

        $assessment = $attempt->assessment;
        $autoGradable = true;
        $score = 0;

        foreach ($data['answers'] as $answer) {
            $question = $assessment->questions()->find($answer['question_id']);
            if (! $question) {
                continue;
            }

            AssessmentResponse::updateOrCreate(
                ['assessment_attempt_id' => $attempt->id, 'assessment_question_id' => $question->id],
                ['answer' => ['value' => $answer['answer']]]
            );

            if (in_array($question->question_type, ['multiple_choice', 'true_false'], true) && $question->correct_answer !== null) {
                $expected = is_array($question->correct_answer)
                    ? ($question->correct_answer['value'] ?? reset($question->correct_answer))
                    : $question->correct_answer;

                if ((string) $expected === (string) $answer['answer']) {
                    $score += (float) $question->points;
                }
            } else {
                $autoGradable = false;
            }
        }

        $attempt->update([
            'submitted_at' => now(),
            'status' => $autoGradable ? 'evaluated' : 'submitted',
            'score' => $autoGradable ? $score : null,
        ]);

        $audit->record($request, 'assessment.submitted', 'AssessmentAttempt', $attempt->id, 'Trainee submitted an assessment attempt.');

        app(StaffNotifier::class)->notifyStaff(
            'Assessment submitted',
            "{$request->user()->displayName()} submitted the assessment \"{$assessment->title}\" on " . now()->format('M j, Y') . ".",
            "/assessment-results?assessment={$assessment->id}",
            'assessment'
        );

        return response()->json([
            'message' => 'Assessment submitted successfully.',
            'attempt' => $attempt->fresh(),
        ]);
    }

    public function competencies(Request $request)
    {
        if (! $legacy = $this->legacyContext($request)) {
            $enrollment = $this->programmeEnrollment($request);

            $evaluations = $enrollment
                ? $enrollment->competencyEvaluations()
                    ->with(['competency:id,code,name,category,expected_performance,evaluation_criteria', 'evaluator:id,name'])
                    ->orderByDesc('updated_at')
                    ->get()
                : collect();

            return response()->json(['evaluations' => $evaluations]);
        }

        [, $enrollment] = $legacy;

        $evaluations = $enrollment->competencyEvaluations()
            ->with(['competency:id,code,name,category,expected_performance,evaluation_criteria', 'evaluator:id,name'])
            ->orderByDesc('updated_at')
            ->get();

        return response()->json(['evaluations' => $evaluations]);
    }

    public function attendance(Request $request)
    {
        if (! $legacy = $this->legacyContext($request)) {
            $enrollment = $this->programmeEnrollment($request);

            $records = $enrollment
                ? SessionAttendance::with([
                    'trainingSession:id,title,starts_at,ends_at,location,status',
                    'trainingSession.trainingModule:id,title',
                ])->where('enrollment_id', $enrollment->id)->orderByDesc('updated_at')->get()
                : collect();

            return response()->json([
                'attendance' => $records,
                'summary' => [
                    'total' => $records->count(),
                    'present' => $records->where('attendance_status', 'present')->count(),
                    'absent' => $records->where('attendance_status', 'absent')->count(),
                    'late' => $records->where('attendance_status', 'late')->count(),
                    'excused' => $records->where('attendance_status', 'excused')->count(),
                ],
            ]);
        }

        [, $enrollment] = $legacy;

        $records = SessionAttendance::with([
            'trainingSession:id,title,starts_at,ends_at,location,status',
            'trainingSession.trainingModule:id,title',
        ])
            ->where('enrollment_id', $enrollment->id)
            ->orderByDesc('updated_at')
            ->get();

        return response()->json([
            'attendance' => $records,
            'summary' => [
                'total' => $records->count(),
                'present' => $records->where('attendance_status', 'present')->count(),
                'absent' => $records->where('attendance_status', 'absent')->count(),
                'late' => $records->where('attendance_status', 'late')->count(),
                'excused' => $records->where('attendance_status', 'excused')->count(),
            ],
        ]);
    }

    public function history(Request $request, ProgressCalculator $calculator)
    {
        if (! $legacy = $this->legacyContext($request)) {
            $trainee = app(TraineeProfileService::class)->forUser($request->user());

            $history = TraineeEnrollment::with([
                'programme', 'activityProgress', 'assessmentAttempts', 'competencyEvaluations', 'attendances',
            ])->where('trainee_id', $trainee->id)->orderByDesc('created_at')->get()
                ->map(fn (TraineeEnrollment $enrollment) => [
                    'enrollment_id' => $enrollment->id,
                    'program' => $enrollment->programme?->name,
                    'status' => $enrollment->status,
                    'modules_completed' => $enrollment->activityProgress->where('status', 'completed')->count(),
                    'modules_total' => $enrollment->activityProgress->count(),
                    'attendance_rate' => $enrollment->attendances->isNotEmpty()
                        ? round($enrollment->attendances->whereIn('attendance_status', ['present', 'late'])->count() / $enrollment->attendances->count() * 100)
                        : 0,
                    'assessments_passed' => $enrollment->assessmentAttempts->whereIn('status', ['evaluated', 'passed'])->count(),
                    'assessments_total' => $enrollment->assessmentAttempts->count(),
                    'competencies_validated' => $enrollment->competencyEvaluations->where('status', 'validated')->count(),
                    'competencies_total' => $enrollment->competencyEvaluations->count(),
                    'progress' => $enrollment->progress_percent,
                    'completed_at' => $enrollment->completed_at,
                    'enrolled_at' => $enrollment->enrolled_at ?? $enrollment->created_at,
                ]);

            return response()->json(['history' => $history->values()]);
        }

        [$trainee] = $legacy;

        $enrollments = Enrollment::with([
            'curriculumVersion.program', 'currentPhase', 'moduleCompletions',
            'attendances', 'assessmentAttempts.assessment', 'competencyEvaluations.competency',
        ])->where('trainee_id', $trainee->id)->orderByDesc('created_at')->get();

        $history = $enrollments->map(fn ($enrollment) => $calculator->forEnrollment($enrollment));

        return response()->json(['history' => $history]);
    }

    /**
     * @return Collection<int, TrainingModule>
     */
    private function curriculumModules(Enrollment $enrollment): Collection
    {
        $enrollment->loadMissing([
            'curriculumVersion.phases.modules',
            'activityAssignments',
            'dailyJournals',
        ]);

        return collect($enrollment->curriculumVersion?->phases ?? [])
            ->flatMap(fn ($phase) => $phase->modules->each(function ($module) use ($phase) {
                // Attach phase metadata as plain attributes instead of a model
                // relation so serialised responses never recurse phase -> modules -> phase.
                $module->setAttribute('phase_name', $phase->name);
                $module->setAttribute('phase_number', $phase->programme_phase_number ?? $phase->phase_number);
            }))
            ->sortBy([['training_day', 'asc'], ['sort_order', 'asc']])
            ->values();
    }

    private function currentDay(Collection $modules, Collection $assignments): int
    {
        $module = $modules->first(
            fn ($module) => ($assignments[$module->id]->status ?? 'not_started') !== 'completed'
        );

        return (int) ($module?->training_day ?? 13);
    }

    private function currentDayFromModules(Enrollment $enrollment): int
    {
        $modules = $this->curriculumModules($enrollment);
        $assignments = $enrollment->activityAssignments->keyBy('training_module_id');

        return $this->currentDay($modules, $assignments);
    }

    private function assignmentStatus(Enrollment $enrollment, TrainingModule $module): string
    {
        $assignment = $enrollment->activityAssignments->firstWhere('training_module_id', $module->id);

        return $assignment?->status ?? 'not_started';
    }

    /**
     * Serialise only the enrollment fields the trainee portal needs.
     *
     * Returning the full model pulls in the whole curriculum graph and can
     * recurse through phases/modules, so keep this deliberately shallow.
     *
     * @return array<string, mixed>
     */
    private function enrollmentSummary(Enrollment $enrollment): array
    {
        $version = $enrollment->curriculumVersion;

        return [
            'id' => $enrollment->id,
            'enrollment_number' => $enrollment->enrollment_number,
            'status' => $enrollment->status,
            'enrolled_at' => $enrollment->enrolled_at,
            'started_at' => $enrollment->started_at,
            'completed_at' => $enrollment->completed_at,
            'submitted_for_review_at' => $enrollment->submitted_for_review_at,
            'curriculum_version' => $version ? [
                'id' => $version->id,
                'version_number' => $version->version_number,
                'title' => $version->title,
                'program' => $version->program ? [
                    'id' => $version->program->id,
                    'code' => $version->program->code,
                    'name' => $version->program->name,
                ] : null,
            ] : null,
            'current_phase' => $enrollment->currentPhase ? [
                'id' => $enrollment->currentPhase->id,
                'name' => $enrollment->currentPhase->name,
                'phase_number' => $enrollment->currentPhase->programme_phase_number ?? $enrollment->currentPhase->phase_number,
            ] : null,
            'trainer' => $enrollment->trainer ? [
                'id' => $enrollment->trainer->id,
                'name' => $enrollment->trainer->name,
            ] : null,
            'supervisor' => $enrollment->supervisor ? [
                'id' => $enrollment->supervisor->id,
                'name' => $enrollment->supervisor->name,
            ] : null,
        ];
    }

    private function cohort(Enrollment $enrollment, int $day): array
    {
        return [
            'programme' => $enrollment->curriculumVersion?->program?->name,
            'version' => $enrollment->curriculumVersion?->version_number,
            'mentor' => $enrollment->trainer?->name ?? $enrollment->supervisor?->name,
            'supervisor' => $enrollment->supervisor?->name,
            'phase' => $enrollment->currentPhase?->name,
            'day' => $day,
            'days_total' => 13,
            'week' => (int) ceil($day / 5),
            'weeks_total' => 3,
            'started_at' => $enrollment->started_at,
        ];
    }

    private function journalSummary(Enrollment $enrollment, int $day): array
    {
        $journals = $enrollment->dailyJournals;
        $submitted = $journals->whereIn('status', ['submitted', 'reviewed'])->count();
        $reviewed = $journals->where('status', 'reviewed')->count();
        $today = $journals->firstWhere('training_day', $day);

        $days = $journals->whereIn('status', ['submitted', 'reviewed'])->pluck('training_day')->sort()->values();
        $streak = 0;
        $cursor = $day;

        if (! $days->contains($day)) {
            $cursor = max(0, $day - 1);
        }

        while ($days->contains($cursor) && $cursor >= 1) {
            $streak++;
            $cursor--;
        }

        return [
            'submitted' => $submitted,
            'reviewed' => $reviewed,
            'total' => 13,
            'due_today' => ! $today || ! in_array($today->status, ['submitted', 'reviewed'], true),
            'today_status' => $today?->status ?? 'not_started',
            'streak' => $streak,
            'latest_feedback' => $journals->whereNotNull('supervisor_feedback')->sortByDesc('training_day')->first(),
        ];
    }

    private function assessmentState(Enrollment $enrollment, Collection $modules): array
    {
        $moduleIds = $modules->pluck('id');

        $assessments = Assessment::with('trainingModule:id,title,training_day')
            ->whereIn('training_module_id', $moduleIds)
            ->where('is_published', true)
            ->orderBy('available_to')
            ->get()
            ->map(function ($assessment) use ($enrollment) {
                $attempts = AssessmentAttempt::where('assessment_id', $assessment->id)
                    ->where('enrollment_id', $enrollment->id)
                    ->orderByDesc('attempt_number')
                    ->get();

                $latest = $attempts->first();
                $passedAttempt = $attempts->first(fn ($attempt) => $attempt->score !== null
                    && (float) $attempt->score >= (float) $assessment->passing_score
                    && in_array($attempt->status, ['evaluated', 'submitted', 'passed'], true));

                $status = match (true) {
                    $passedAttempt !== null => 'passed',
                    $latest?->status === 'in_progress' => 'in_progress',
                    $latest?->status === 'submitted' => 'pending',
                    $latest !== null && $latest->score !== null => 'failed',
                    default => 'not_started',
                };

                $assessment->attempts = $attempts->map(function ($attempt) use ($assessment) {
                    if (! $assessment->release_results) {
                        $attempt->score = null;
                        $attempt->feedback = null;
                    }

                    return $attempt;
                });
                $assessment->attempts_used = $attempts->count();
                $bestScore = $passedAttempt?->score ?? $latest?->score;
                $assessment->best_score = $bestScore !== null ? (float) $bestScore : null;
                $assessment->status = $status;
                $assessment->due_date = $assessment->available_to ?? $assessment->trainingModule?->due_date;
                $assessment->is_available = (! $assessment->available_from || now()->gte($assessment->available_from))
                    && (! $assessment->available_to || now()->lte($assessment->available_to));
                $assessment->can_start = $assessment->assessment_type === 'written'
                    && $attempts->count() < $assessment->attempts_allowed
                    && $status !== 'passed'
                    && $assessment->is_available;
                $assessment->active_attempt = $latest?->status === 'in_progress' ? $latest : null;

                return $assessment;
            })
            ->sortBy(fn ($assessment) => $assessment->due_date ?? now()->addYear())
            ->values();

        $scores = $assessments
            ->filter(fn ($assessment) => $assessment->release_results && $assessment->best_score !== null)
            ->map(fn ($assessment) => $assessment->total_points
                ? round((float) $assessment->best_score / (float) $assessment->total_points * 100, 1)
                : (float) $assessment->best_score);

        $threshold = $assessments
            ->filter(fn ($assessment) => $assessment->passing_score !== null && $assessment->total_points)
            ->map(fn ($assessment) => round((float) $assessment->passing_score / (float) $assessment->total_points * 100))
            ->max();

        return [
            'assessments' => $assessments,
            'summary' => [
                'total' => $assessments->count(),
                'passed' => $assessments->where('status', 'passed')->count(),
                'pending' => $assessments->whereIn('status', ['not_started', 'in_progress', 'pending', 'failed'])->count(),
                'average_score' => $scores->isNotEmpty() ? round($scores->avg(), 1) : null,
                'passing_threshold' => $threshold ?? 80,
                'next_due' => $assessments->first(fn ($assessment) => $assessment->status !== 'passed')?->due_date,
            ],
        ];
    }

    /**
     * @return Collection<int, array<string, mixed>>
     */
    private function competencyCriteria(Enrollment $enrollment, Collection $modules): Collection
    {
        $enrollment->loadMissing([
            'competencyEvaluations.evaluator:id,name',
            'trainee:id,user_id',
            'trainer:id,name',
            'supervisor:id,name',
        ]);

        $selfId = $enrollment->trainee?->user_id;

        return $modules->where('is_required', true)
            ->flatMap(fn ($module) => ($module->competencies ?? collect())->map(fn ($competency) => [
                'module' => $module,
                'competency' => $competency,
            ]))
            ->unique(fn ($row) => $row['competency']->id)
            ->values()
            ->map(function ($row) use ($enrollment, $selfId) {
                $competency = $row['competency'];
                $rows = $enrollment->competencyEvaluations->where('module_competency_id', $competency->id);

                $self = $rows->firstWhere('self_rating', '!=', null);
                $mentor = $rows->filter(fn ($evaluation) => $evaluation->rating !== null && $evaluation->evaluator_id !== $selfId)
                    ->sortByDesc('evaluation_number')
                    ->first();

                return [
                    'id' => $competency->id,
                    'code' => $competency->code,
                    'name' => $competency->name,
                    'category' => $competency->category,
                    'description' => $competency->description,
                    'expected_performance' => $competency->expected_performance,
                    'module' => $row['module']->title,
                    'target' => 4,
                    'self_rating' => $self?->self_rating,
                    'self_rated_at' => $self?->self_rated_at,
                    'mentor_rating' => $mentor?->rating,
                    'mentor_status' => $mentor?->status ?? 'pending',
                    'mentor_feedback' => $mentor?->feedback,
                    'mentor_name' => $mentor?->evaluator?->name,
                ];
            });
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function taskQueue(Collection $modules, Collection $assignments, Collection $assessments, Collection $criteria, int $day): array
    {
        $tasks = [];

        foreach ($modules as $module) {
            $assignment = $assignments->get($module->id);
            $status = $assignment?->status ?? 'not_started';

            if ($status === 'completed') {
                continue;
            }

            $tasks[] = [
                'id' => 'activity-' . $module->id,
                'type' => 'activity',
                'title' => $module->title,
                'code' => $module->code,
                'context' => $module->activity_type,
                'due_date' => $module->due_date,
                'status' => $status,
                'href' => '/trainee/activities/' . $module->id,
                'action' => $status === 'in_progress' ? 'Continue' : 'Open',
                'sort' => $module->training_day * 10,
            ];
        }

        foreach ($assessments as $assessment) {
            if ($assessment->status === 'passed') {
                continue;
            }

            $tasks[] = [
                'id' => 'assessment-' . $assessment->id,
                'type' => 'assessment',
                'title' => $assessment->title,
                'code' => $assessment->trainingModule?->title,
                'context' => ucfirst(str_replace('_', ' ', $assessment->assessment_type)),
                'due_date' => $assessment->due_date,
                'status' => $assessment->status,
                'href' => '/trainee/assessments',
                'action' => $assessment->status === 'in_progress' ? 'Resume' : ($assessment->status === 'pending' ? 'View' : 'Start'),
                'sort' => $assessment->due_date ? Carbon::parse($assessment->due_date)->timestamp : 0,
            ];
        }

        $selfRated = $criteria->whereNotNull('self_rating')->count();
        if ($selfRated < $criteria->count()) {
            $tasks[] = [
                'id' => 'evaluation-self',
                'type' => 'evaluation',
                'title' => 'Mid-point competency self-review',
                'code' => 'Self-review rubric',
                'context' => 'Evaluation',
                'due_date' => null,
                'status' => $selfRated > 0 ? 'in_progress' : 'not_started',
                'href' => '/trainee/evaluation',
                'action' => $selfRated > 0 ? 'Continue' : 'Start',
                'sort' => PHP_INT_MAX,
            ];
        }

        return collect($tasks)
            ->sortBy([['sort', 'asc'], ['due_date', 'asc']])
            ->take(8)
            ->map(function ($task) {
                unset($task['sort']);

                return $task;
            })
            ->values()
            ->all();
    }

    private function journalPrompt(Collection $modules, int $day): string
    {
        $titles = $modules->where('training_day', $day)->pluck('title');

        if ($titles->isEmpty()) {
            return 'Summarise today\'s onboarding activities and note any questions for your mentor.';
        }

        return 'Document your observations from ' . $titles->implode(' and ')
            . ', including the key checks you performed and any open questions for your mentor.';
    }

    private function advancePhase(Enrollment $enrollment): void
    {
        $enrollment->loadMissing(['curriculumVersion.phases.modules', 'activityAssignments']);
        $current = $enrollment->currentPhase;

        if (! $current) {
            return;
        }

        $moduleIds = $current->modules->pluck('id');
        $statuses = $enrollment->activityAssignments
            ->whereIn('training_module_id', $moduleIds)
            ->pluck('status', 'training_module_id');

        $allComplete = $moduleIds->isNotEmpty()
            && $moduleIds->every(fn ($id) => ($statuses[$id] ?? 'not_started') === 'completed');

        if (! $allComplete) {
            return;
        }

        $next = $enrollment->curriculumVersion->phases
            ->firstWhere('phase_number', '>', $current->phase_number);

        if ($next) {
            $enrollment->update(['current_phase_id' => $next->id]);
        }

        $allModules = $enrollment->curriculumVersion->phases->flatMap->modules->pluck('id');
        $allStatuses = ActivityAssignment::where('enrollment_id', $enrollment->id)
            ->whereIn('training_module_id', $allModules)
            ->pluck('status', 'training_module_id');

        $programmeComplete = $allModules->isNotEmpty()
            && $allModules->every(fn ($id) => ($allStatuses[$id] ?? 'not_started') === 'completed');

        if ($programmeComplete && $enrollment->status !== 'completed') {
            $enrollment->update([
                'status' => 'pending_review',
                'submitted_for_review_at' => now(),
            ]);
        }
    }

    protected function legacyContext(Request $request): ?array
    {
        $trainee = app(TraineeProfileService::class)->forUser($request->user());

        $enrollment = Enrollment::with([
            'curriculumVersion.program', 'currentPhase', 'trainer', 'supervisor',
            'moduleCompletions', 'attendances', 'assessmentAttempts.assessment', 'competencyEvaluations',
        ])->where('trainee_id', $trainee->id)->orderByDesc('created_at')->first();

        return $enrollment ? [$trainee, $enrollment] : null;
    }

    protected function context(Request $request): array
    {
        $context = $this->legacyContext($request);

        abort_unless($context, 404, 'No onboarding enrollment was found.');

        return $context;
    }

    // ==================== PROGRAMME-WORKFLOW PORTAL SUPPORT ====================

    /**
     * An attempt belongs to either the legacy enrolment or the trainee's
     * programme enrolment; both are checked so existing records keep working.
     */
    private function ownsAttempt(Request $request, AssessmentAttempt $attempt): bool
    {
        if ($legacy = $this->legacyContext($request)) {
            if ($attempt->enrollment_id === $legacy[1]->id) {
                return true;
            }
        }

        $programmeEnrollment = $this->programmeEnrollment($request);

        return $programmeEnrollment !== null && $attempt->enrollment_id === $programmeEnrollment->id;
    }

    private function assessmentAvailabilityError(Assessment $assessment): ?string
    {
        $now = now();

        if ($assessment->available_from && $now->lt($assessment->available_from)) {
            return 'This assessment is not available yet. It opens on ' . $assessment->available_from->format('M j, Y g:i A') . '.';
        }

        if ($assessment->available_to && $now->gt($assessment->available_to)) {
            return 'This assessment is no longer available. The window closed on ' . $assessment->available_to->format('M j, Y g:i A') . '.';
        }

        return null;
    }

    private function attemptDeadline(AssessmentAttempt $attempt): ?Carbon
    {
        $limit = $attempt->assessment?->time_limit_minutes;

        if (! $limit || ! $attempt->started_at) {
            return null;
        }

        return $attempt->started_at->copy()->addMinutes((int) $limit);
    }

    /** Close an in-progress attempt whose answer duration has elapsed. */
    private function expireAttemptIfNeeded(AssessmentAttempt $attempt): bool
    {
        if ($attempt->status !== 'in_progress') {
            return false;
        }

        $deadline = $this->attemptDeadline($attempt);

        if (! $deadline || now()->lt($deadline)) {
            return false;
        }

        $attempt->update(['status' => 'submitted', 'submitted_at' => $deadline]);

        return true;
    }

    /**
     * Active enrolment in the programme-based onboarding workflow.
     */
    private function programmeEnrollment(Request $request): ?TraineeEnrollment
    {
        $trainee = app(TraineeProfileService::class)->forUser($request->user());

        return TraineeEnrollment::with([
            'programme.phases.activities.schedules',
            'programme.phases.activities.materials',
            'programme.phases.activities.assessments',
            'programme.phases.activities.competencies',
            'activityProgress',
            'assessmentAttempts.assessment',
            'competencyEvaluations.competency',
            'trainee:id,user_id',
            'trainer:id,name',
            'supervisor:id,name',
            'currentPhase',
        ])->where('trainee_id', $trainee->id)
            ->whereIn('status', ['enrolled', 'ongoing', 'pending_review', 'completed'])
            ->latest()
            ->first();
    }

    /**
     * @return Collection<int, ProgrammeActivity>
     */
    private function programmeActivities(TraineeEnrollment $enrollment): Collection
    {
        return $enrollment->programme?->activities()
            ->where('is_active', true)
            ->with(['schedules', 'competencies', 'assessments', 'materials'])
            ->get()
            ->sortBy(fn ($activity) => [$activity->first_scheduled_day ?? PHP_INT_MAX, $activity->sort_order])
            ->values() ?? collect();
    }

    /**
     * @return array<string, mixed>
     */
    private function programmeEnrollmentSummary(TraineeEnrollment $enrollment): array
    {
        return [
            'id' => $enrollment->id,
            'enrollment_number' => $enrollment->enrollment_number,
            'status' => $enrollment->status,
            'enrolled_at' => $enrollment->enrolled_at,
            'started_at' => $enrollment->started_at,
            'completed_at' => $enrollment->completed_at,
            'submitted_for_review_at' => $enrollment->submitted_for_review_at,
            'curriculum_version' => null,
            'programme' => $enrollment->programme ? [
                'id' => $enrollment->programme->id,
                'code' => $enrollment->programme->code,
                'name' => $enrollment->programme->name,
                'description' => $enrollment->programme->description,
                'total_training_days' => $enrollment->programme->total_training_days,
            ] : null,
            'current_phase' => $enrollment->currentPhase ? [
                'id' => $enrollment->currentPhase->id,
                'name' => $enrollment->currentPhase->display_name,
                'phase_number' => $enrollment->currentPhase->phase_number,
            ] : null,
            'trainer' => $enrollment->trainer ? ['id' => $enrollment->trainer->id, 'name' => $enrollment->trainer->name] : null,
            'supervisor' => $enrollment->supervisor ? ['id' => $enrollment->supervisor->id, 'name' => $enrollment->supervisor->name] : null,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function programmeCohort(TraineeEnrollment $enrollment, int $day): array
    {
        $total = $enrollment->programme?->total_training_days ?? 13;

        return [
            'programme' => $enrollment->programme?->name,
            'version' => $enrollment->programme?->code,
            'mentor' => $enrollment->trainer?->name ?? $enrollment->supervisor?->name,
            'supervisor' => $enrollment->supervisor?->name,
            'phase' => $enrollment->currentPhase?->display_name,
            'day' => $day,
            'days_total' => $total,
            'week' => (int) ceil($day / 5),
            'weeks_total' => (int) ceil($total / 5),
            'started_at' => $enrollment->started_at,
        ];
    }

    private function programmeCurrentDay(TraineeEnrollment $enrollment, Collection $activities): int
    {
        $progress = $enrollment->activityProgress->keyBy('activity_id');
        $next = $activities->first(
            fn ($activity) => ($progress[$activity->id]->status ?? 'not_started') !== 'completed'
        );

        return (int) ($next?->first_scheduled_day ?? $enrollment->programme?->total_training_days ?? 13);
    }

    /**
     * Assessment state for programme-workflow assessments (linked through
     * programme_activity_id) while keeping the legacy response contract.
     *
     * @return array<string, mixed>
     */
    private function programmeAssessmentState(TraineeEnrollment $enrollment, ?Collection $activities = null): array
    {
        $activities ??= $this->programmeActivities($enrollment);
        $activityIds = $activities->pluck('id');
        $attemptsByAssessment = $enrollment->assessmentAttempts->groupBy('assessment_id');

        $assessments = Assessment::whereIn('programme_activity_id', $activityIds)
            ->where('is_published', true)
            ->orderBy('available_to')
            ->get()
            ->map(function (Assessment $assessment) use ($attemptsByAssessment, $activities) {
                $attempts = ($attemptsByAssessment[$assessment->id] ?? collect())
                    ->sortByDesc('attempt_number')
                    ->values();

                $latest = $attempts->first();
                $passedAttempt = $attempts->first(fn ($attempt) => $attempt->score !== null
                    && (float) $attempt->score >= (float) $assessment->passing_score
                    && in_array($attempt->status, ['evaluated', 'submitted', 'passed'], true));

                $status = match (true) {
                    $passedAttempt !== null => 'passed',
                    $latest?->status === 'in_progress' => 'in_progress',
                    $latest?->status === 'submitted' => 'pending',
                    $latest !== null && $latest->score !== null => 'failed',
                    default => 'not_started',
                };

                $activity = $activities->firstWhere('id', $assessment->programme_activity_id);
                $attemptsPayload = $attempts->map(function ($attempt) use ($assessment) {
                    if (! $assessment->release_results) {
                        $attempt->score = null;
                        $attempt->feedback = null;
                    }

                    return $attempt;
                });

                $isAvailable = (! $assessment->available_from || now()->gte($assessment->available_from))
                    && (! $assessment->available_to || now()->lte($assessment->available_to));

                return [
                    'id' => $assessment->id,
                    'title' => $assessment->title,
                    'instructions' => $assessment->instructions,
                    'assessment_type' => $assessment->assessment_type,
                    'total_points' => $assessment->total_points,
                    'passing_score' => $assessment->passing_score,
                    'time_limit_minutes' => $assessment->time_limit_minutes,
                    'attempts_allowed' => $assessment->attempts_allowed,
                    'release_results' => $assessment->release_results,
                    'due_date' => $assessment->available_to,
                    'available_from' => $assessment->available_from,
                    'available_to' => $assessment->available_to,
                    'is_available' => $isAvailable,
                    'status' => $status,
                    'attempts_used' => $attempts->count(),
                    'best_score' => $passedAttempt?->score ?? $latest?->score,
                    'can_start' => $assessment->assessment_type === 'written'
                        && $attempts->count() < $assessment->attempts_allowed
                        && $status !== 'passed'
                        && $isAvailable,
                    'active_attempt' => $latest?->status === 'in_progress' ? $latest : null,
                    'training_module' => $activity ? [
                        'id' => $activity->id,
                        'title' => $activity->title,
                        'training_day' => $activity->first_scheduled_day,
                    ] : null,
                    'attempts' => $attemptsPayload,
                ];
            })
            ->sortBy(fn ($assessment) => $assessment['due_date'] ?? now()->addYear())
            ->values();

        $scores = $assessments
            ->filter(fn ($assessment) => $assessment['release_results'] && $assessment['best_score'] !== null)
            ->map(fn ($assessment) => $assessment['total_points']
                ? round((float) $assessment['best_score'] / (float) $assessment['total_points'] * 100, 1)
                : (float) $assessment['best_score']);

        $threshold = $assessments
            ->filter(fn ($assessment) => $assessment['passing_score'] !== null && $assessment['total_points'])
            ->map(fn ($assessment) => round((float) $assessment['passing_score'] / (float) $assessment['total_points'] * 100))
            ->max();

        $nextDue = $assessments->first(fn ($assessment) => $assessment['status'] !== 'passed');

        return [
            'assessments' => $assessments,
            'summary' => [
                'total' => $assessments->count(),
                'passed' => $assessments->where('status', 'passed')->count(),
                'pending' => $assessments->whereIn('status', ['not_started', 'in_progress', 'pending', 'failed'])->count(),
                'average_score' => $scores->isNotEmpty() ? round($scores->avg(), 1) : null,
                'passing_threshold' => $threshold ?? 80,
                'next_due' => $nextDue['due_date'] ?? null,
            ],
        ];
    }

    /**
     * @return Collection<int, array<string, mixed>>
     */
    private function programmeCompetencyCriteria(TraineeEnrollment $enrollment, Collection $activities): Collection
    {
        $evaluations = $enrollment->competencyEvaluations;
        $selfId = $enrollment->trainee?->user_id;

        return $activities
            ->flatMap(fn ($activity) => ($activity->competencies ?? collect())->map(fn ($competency) => [
                'module' => $activity,
                'competency' => $competency,
            ]))
            ->unique(fn ($row) => $row['competency']->id)
            ->values()
            ->map(function ($row) use ($evaluations, $selfId) {
                $competency = $row['competency'];
                $rows = $evaluations->where('module_competency_id', $competency->id);

                $self = $rows->firstWhere('self_rating', '!=', null);
                $mentor = $rows->filter(fn ($evaluation) => $evaluation->rating !== null && $evaluation->evaluator_id !== $selfId)
                    ->sortByDesc('evaluation_number')
                    ->first();

                return [
                    'id' => $competency->id,
                    'code' => $competency->code,
                    'name' => $competency->name,
                    'category' => $competency->category,
                    'description' => $competency->description,
                    'expected_performance' => $competency->expected_performance,
                    'module' => $row['module']->title,
                    'target' => 4,
                    'self_rating' => $self?->self_rating,
                    'self_rated_at' => $self?->self_rated_at,
                    'mentor_rating' => $mentor?->rating,
                    'mentor_status' => $mentor?->status ?? 'pending',
                    'mentor_feedback' => $mentor?->feedback,
                    'mentor_name' => $mentor?->evaluator?->name,
                ];
            });
    }

    /**
     * Evaluation dashboard for a trainee enrolled through the programme workflow.
     */
    private function programmeEvaluationResponse(Request $request): JsonResponse
    {
        $enrollment = $this->programmeEnrollment($request);

        if (! $enrollment) {
            return response()->json($this->emptyEvaluationPayload());
        }

        $activities = $this->programmeActivities($enrollment);
        $criteria = $this->programmeCompetencyCriteria($enrollment, $activities);
        $assessmentState = $this->programmeAssessmentState($enrollment, $activities);
        $day = $this->programmeCurrentDay($enrollment, $activities);
        $progress = $enrollment->activityProgress->keyBy('activity_id');

        $practicalModules = $activities->where('is_required', true)->filter(
            fn ($activity) => in_array($activity->activity_type, ['training', 'deployment'], true)
        );
        $practicalCompleted = $practicalModules->filter(
            fn ($activity) => ($progress[$activity->id]->status ?? 'not_started') === 'completed'
        )->count();

        return response()->json([
            'enrollment' => $this->programmeEnrollmentSummary($enrollment),
            'cohort' => $this->programmeCohort($enrollment, $day),
            'criteria' => $criteria,
            'readiness' => [
                'practical_completed' => $practicalCompleted,
                'practical_total' => $practicalModules->count(),
                'assessments_passed' => $assessmentState['summary']['passed'],
                'assessments_total' => $assessmentState['summary']['total'],
                'self_rated' => $criteria->whereNotNull('self_rating')->count(),
                'criteria_total' => $criteria->count(),
                'mentor_rated' => $criteria->whereNotNull('mentor_rating')->count(),
            ],
            'review_session' => null,
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function emptyEvaluationPayload(): array
    {
        return [
            'enrollment' => null,
            'cohort' => ['programme' => null, 'mentor' => null, 'phase' => null, 'day' => 0, 'days_total' => 0],
            'criteria' => [],
            'readiness' => [
                'practical_completed' => 0,
                'practical_total' => 0,
                'assessments_passed' => 0,
                'assessments_total' => 0,
                'self_rated' => 0,
                'criteria_total' => 0,
                'mentor_rated' => 0,
            ],
            'review_session' => null,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function emptyAssessmentState(): array
    {
        return [
            'assessments' => [],
            'summary' => [
                'total' => 0,
                'passed' => 0,
                'pending' => 0,
                'average_score' => null,
                'passing_threshold' => 80,
                'next_due' => null,
            ],
        ];
    }
}
