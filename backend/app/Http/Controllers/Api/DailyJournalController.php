<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityAssignment;
use App\Models\DailyJournal;
use App\Models\DailyJournalAttachment;
use App\Models\Enrollment;
use App\Models\TrainingModule;
use App\Models\TraineeEnrollment;
use App\Services\AuditLogger;
use App\Services\TraineeProfileService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class DailyJournalController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();
        $isTrainee = $user->role?->slug === 'etc_trainee';
        $enrollment = null;

        $query = DailyJournal::with([
            'enrollment.trainee.user:id,name,profile_photo_path,updated_at',
            'enrollment.trainer:id,name',
            'programmeEnrollment.trainee.user:id,name,profile_photo_path,updated_at',
            'programmeEnrollment.trainer:id,name',
            'programmeEnrollment.supervisor:id,name',
            'reviewer:id,name',
            'attachments',
        ]);

        if ($isTrainee) {
            $enrollment = Enrollment::with([
                'curriculumVersion.program',
                'curriculumVersion.phases.modules',
                'activityAssignments',
                'trainer:id,name',
                'supervisor:id,name',
            ])->whereHas('trainee', fn ($query) => $query->where('user_id', $user->id))
                ->latest('id')
                ->first();

            // Newer trainee accounts are enrolled through the programme
            // workflow (TraineeEnrollment) instead of the legacy Enrollment.
            if (! $enrollment) {
                $trainee = app(TraineeProfileService::class)->forUser($user);
                $programmeEnrollment = TraineeEnrollment::where('trainee_id', $trainee->id)
                    ->whereIn('status', ['enrolled', 'ongoing', 'pending_review', 'completed'])
                    ->latest()
                    ->first();

                return $programmeEnrollment
                    ? $this->programmeJournalsResponse($programmeEnrollment)
                    : response()->json($this->emptyJournalsResponse());
            }

            $query->where('enrollment_id', $enrollment->id)
                ->where(fn ($q) => $q->where('enrollment_type', 'legacy')->orWhereNull('enrollment_type'));
        } elseif (! $user->hasPermission('journals.review')) {
            abort(403);
        } else {
            $query
                ->when($request->filled('status'), fn ($query) => $query->where('status', $request->status))
                ->when($request->filled('trainee_id'), fn ($query) => $query->where(function ($outer) use ($request) {
                    $outer->whereHas('enrollment', fn ($e) => $e->where('trainee_id', $request->trainee_id))
                        ->orWhereHas('programmeEnrollment', fn ($e) => $e->where('trainee_id', $request->trainee_id));
                }))
                ->when($request->filled('search'), function ($query) use ($request) {
                    $search = '%' . $request->search . '%';
                    $query->where(function ($outer) use ($search) {
                        $outer->whereHas('enrollment.trainee', fn ($trainee) => $trainee
                            ->whereRaw("(first_name || ' ' || last_name) ilike ?", [$search]))
                            ->orWhereHas('programmeEnrollment.trainee', fn ($trainee) => $trainee
                                ->whereRaw("(first_name || ' ' || last_name) ilike ?", [$search]));
                    });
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

        $normalized = $journals->map(function (DailyJournal $journal) {
            $data = $journal->toArray();
            $resolvedEnrollment = $journal->enrollment_type === 'programme'
                ? $journal->programmeEnrollment
                : ($journal->enrollment ?? $journal->programmeEnrollment);

            if ($resolvedEnrollment) {
                $data['enrollment'] = [
                    'id' => $resolvedEnrollment->id,
                    'enrollment_number' => $resolvedEnrollment->enrollment_number ?? null,
                    'trainee' => $resolvedEnrollment->trainee ? [
                        'id' => $resolvedEnrollment->trainee->id,
                        'first_name' => $resolvedEnrollment->trainee->first_name,
                        'last_name' => $resolvedEnrollment->trainee->last_name,
                        'trainee_number' => $resolvedEnrollment->trainee->trainee_number ?? null,
                        'user' => $resolvedEnrollment->trainee->user ? [
                            'id' => $resolvedEnrollment->trainee->user->id,
                            'name' => $resolvedEnrollment->trainee->user->displayName(),
                            'avatar_url' => $resolvedEnrollment->trainee->user->avatar_url,
                        ] : null,
                    ] : null,
                    'trainer' => $resolvedEnrollment->trainer
                        ? ['id' => $resolvedEnrollment->trainer->id, 'name' => $resolvedEnrollment->trainer->name]
                        : ($resolvedEnrollment->supervisor ? ['id' => $resolvedEnrollment->supervisor->id, 'name' => $resolvedEnrollment->supervisor->name] : null),
                ];
            }

            return $data;
        })->values();

        return response()->json([
            'journals' => $normalized,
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
        $this->assertNoPhpUploadError($request);

        $enrollment = $this->ownEnrollment($request);
        $enrollmentType = $enrollment instanceof TraineeEnrollment ? 'programme' : 'legacy';
        $submitting = $request->boolean('submit');

        $data = $request->validate([
            'journal_date' => ['nullable', 'date'],
            'accomplishments' => [$submitting ? 'required' : 'nullable', 'string', 'max:10000'],
            'activities_attended' => ['nullable', 'string', 'max:10000'],
            'lessons_learned' => ['nullable', 'string', 'max:10000'],
            'challenges' => ['nullable', 'string', 'max:10000'],
            'reflections' => ['nullable', 'string', 'max:10000'],
            'remarks' => ['nullable', 'string', 'max:10000'],
            'submit' => ['sometimes', 'boolean'],
            'attachments' => ['nullable', 'array', 'max:10'],
            'attachments.*' => ['file', 'max:20480', 'mimes:pdf,doc,docx,xls,xlsx,ppt,pptx,png,jpg,jpeg,webp,txt'],
        ], [
            'accomplishments.required' => 'Please enter your daily accomplishments before submitting the journal.',
            'attachments.*.mimes' => 'Unsupported file format. Accepted formats: PDF, Word, Excel, PowerPoint, PNG, JPG, WebP, TXT.',
            'attachments.*.max' => 'Each attachment must be 20 MB or smaller.',
        ]);

        $submit = (bool) ($data['submit'] ?? false);
        unset($data['submit'], $data['attachments']);

        $journal = DailyJournal::firstOrNew([
            'enrollment_id' => $enrollment->id,
            'training_day' => $day,
        ]);
        $previousStatus = $journal->status;
        abort_if($journal->status === 'reviewed', 409, 'This journal has already been reviewed.');

        $journal->enrollment_type = $enrollmentType;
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

        if ($request->hasFile('attachments')) {
            foreach ($request->file('attachments') as $file) {
                $path = $file->store("journal-attachments/{$journal->id}", 'local');
                if ($path === false) {
                    return response()->json(['message' => 'Failed to save one of the uploaded attachments.'], 500);
                }

                DailyJournalAttachment::create([
                    'daily_journal_id' => $journal->id,
                    'file_path' => $path,
                    'original_filename' => $file->getClientOriginalName(),
                    'mime_type' => $file->getClientMimeType() ?: $file->getMimeType(),
                    'file_size' => $file->getSize(),
                    'uploaded_by' => $request->user()->id,
                ]);
            }
        }

        $journal->load(['reviewer:id,name', 'attachments']);

        $audit->record($request, 'journal.saved', 'DailyJournal', $journal->id, "Day {$day} journal " . ($submit ? 'submitted.' : 'saved as draft.'));

        if ($submit && ! in_array($previousStatus, ['submitted', 'reviewed'], true)) {
            app(\App\Services\StaffNotifier::class)->notifyStaff(
                'Daily journal submitted',
                "{$request->user()->displayName()} submitted the Day {$day} onboarding journal on " . now()->format('M j, Y') . ".",
                '/journals',
                'journal'
            );
        }

        return response()->json(['journal' => $journal, 'message' => $submit ? 'Journal submitted for review.' : 'Draft saved.']);
    }

    public function downloadAttachment(Request $request, DailyJournalAttachment $attachment)
    {
        $this->authorizeAttachmentAccess($request, $attachment);
        abort_unless($attachment->file_path && Storage::disk('local')->exists($attachment->file_path), 404, 'File not found.');

        return Storage::disk('local')->download($attachment->file_path, $attachment->original_filename);
    }

    public function viewAttachment(Request $request, DailyJournalAttachment $attachment)
    {
        $this->authorizeAttachmentAccess($request, $attachment);
        abort_unless($attachment->file_path && Storage::disk('local')->exists($attachment->file_path), 404, 'File not found.');

        $mime = $attachment->mime_type ?: Storage::disk('local')->mimeType($attachment->file_path) ?: 'application/octet-stream';

        return Storage::disk('local')->response($attachment->file_path, $attachment->original_filename, [
            'Content-Type' => $mime,
            'Content-Disposition' => 'inline; filename="' . addslashes($attachment->original_filename) . '"',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function deleteAttachment(Request $request, int $day, DailyJournalAttachment $attachment, AuditLogger $audit)
    {
        $enrollment = $this->ownEnrollment($request);
        $journal = $attachment->journal;
        abort_unless($journal && (int) $journal->enrollment_id === (int) $enrollment->id && (int) $journal->training_day === $day, 403);
        abort_if($journal->status === 'reviewed', 409, 'Attachments cannot be removed from a reviewed journal.');

        if ($attachment->file_path) {
            Storage::disk('local')->delete($attachment->file_path);
        }
        $attachment->delete();
        $audit->record($request, 'journal.attachment_deleted', 'DailyJournalAttachment', $attachment->id, "Attachment removed from Day {$day} journal.");

        return response()->json(['message' => 'Attachment removed.']);
    }

    private function authorizeAttachmentAccess(Request $request, DailyJournalAttachment $attachment): void
    {
        $user = $request->user();
        if ($user->hasPermission('journals.review')) {
            return;
        }

        $journal = $attachment->journal;
        abort_unless($journal, 404);

        $enrollment = $this->ownEnrollment($request);
        abort_unless((int) $journal->enrollment_id === (int) $enrollment->id, 403);
    }

    private function assertNoPhpUploadError(Request $request): void
    {
        $files = $_FILES['attachments'] ?? null;
        if (! is_array($files) || ! isset($files['error'])) {
            return;
        }

        $errors = is_array($files['error']) ? $files['error'] : [$files['error']];
        foreach ($errors as $error) {
            if (in_array($error, [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true)) {
                $limit = ini_get('upload_max_filesize') ?: 'server limit';
                throw ValidationException::withMessages([
                    'attachments' => ["An attachment exceeds the server upload limit ({$limit}). Please upload a smaller file or increase PHP's upload_max_filesize."],
                ]);
            }
        }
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

    /**
     * Journal dashboard for a trainee enrolled through the programme workflow.
     */
    private function programmeJournalsResponse(TraineeEnrollment $enrollment): JsonResponse
    {
        $enrollment->loadMissing([
            'programme.phases.activities.schedules',
            'trainer:id,name',
            'supervisor:id,name',
            'currentPhase',
        ]);

        $programme = $enrollment->programme;
        $activities = $programme
            ? $programme->activities()->where('is_active', true)->with('schedules')->get()
            : collect();

        $journals = DailyJournal::with(['reviewer:id,name', 'attachments'])
            ->where('enrollment_id', $enrollment->id)
            ->where(fn ($q) => $q->where('enrollment_type', 'programme')->orWhereNull('enrollment_type'))
            ->orderByDesc('training_day')
            ->orderByDesc('id')
            ->get();

        $progress = $enrollment->activityProgress()->get()->keyBy('activity_id');
        $ordered = $activities->sortBy(fn ($activity) => $activity->first_scheduled_day ?? PHP_INT_MAX)->values();
        $nextActivity = $ordered->first(
            fn ($activity) => ($progress[$activity->id]->status ?? 'not_started') !== 'completed'
        );
        $currentDay = (int) ($nextActivity?->first_scheduled_day ?? $programme?->total_training_days ?? 13);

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
        $todayModules = $activities
            ->filter(fn ($activity) => $activity->schedules->contains('training_day', $currentDay))
            ->pluck('title');

        return response()->json([
            'journals' => $journals,
            'summary' => [
                'current_day' => $currentDay,
                'submitted' => $submitted,
                'reviewed' => $reviewed,
                'total' => $programme?->total_training_days ?? 13,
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
                'programme' => $programme?->name,
                'mentor' => $enrollment->trainer?->name ?? $enrollment->supervisor?->name,
                'phase' => $enrollment->currentPhase?->display_name,
                'day' => $currentDay,
                'days_total' => $programme?->total_training_days ?? 13,
            ],
            'days' => $activities
                ->groupBy(fn ($activity) => $activity->first_scheduled_day)
                ->filter(fn ($group, $day) => $day !== null && $day !== '')
                ->map(fn (Collection $group) => $group->pluck('title')->values()),
        ]);
    }

    /**
     * Shape returned when a trainee has no enrolment yet, so the page can show
     * the standard empty state instead of an error.
     *
     * @return array<string, mixed>
     */
    private function emptyJournalsResponse(): array
    {
        return [
            'journals' => [],
            'summary' => [
                'current_day' => 1,
                'submitted' => 0,
                'reviewed' => 0,
                'total' => 13,
                'streak' => 0,
                'due_today' => false,
                'today_status' => 'not_started',
                'this_week_submitted' => 0,
                'prompt' => 'Your journal prompts will appear once you are enrolled in an onboarding programme.',
                'latest_feedback' => null,
            ],
            'cohort' => [
                'programme' => null,
                'mentor' => null,
                'phase' => null,
                'day' => 1,
                'days_total' => 13,
            ],
            'days' => [],
        ];
    }

    private function ownEnrollment(Request $request): Enrollment|TraineeEnrollment
    {
        $legacy = Enrollment::whereHas('trainee', fn ($query) => $query->where('user_id', $request->user()->id))
            ->whereIn('status', ['enrolled', 'ongoing', 'pending_review'])
            ->latest('id')
            ->first();

        if ($legacy) {
            return $legacy;
        }

        $trainee = app(TraineeProfileService::class)->forUser($request->user());

        $programmeEnrollment = TraineeEnrollment::where('trainee_id', $trainee->id)
            ->whereIn('status', ['enrolled', 'ongoing', 'pending_review', 'completed'])
            ->latest()
            ->first();

        abort_unless($programmeEnrollment, 404, 'No onboarding enrollment was found.');

        return $programmeEnrollment;
    }
}
