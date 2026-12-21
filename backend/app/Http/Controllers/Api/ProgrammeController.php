<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Programme;
use App\Models\ProgrammePhase;
use App\Models\ProgrammeActivity;
use App\Models\ProgrammeActivitySchedule;
use App\Models\AssessmentAttempt;
use App\Models\TraineeAdmission;
use App\Models\TraineeEnrollment;
use App\Models\TraineeActivityProgress;
use App\Models\TraineePhaseProgress;
use App\Models\Trainee;
use App\Models\User;
use App\Models\TrainingMaterial;
use App\Models\TrainingSession;
use App\Models\Assessment;
use App\Models\ModuleCompetency;
use App\Services\AuditLogger;
use App\Services\ProgressCalculator;
use App\Services\StaffNotifier;
use App\Services\TraineeProfileService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class ProgrammeController extends Controller
{
    // ==================== PROGRAMME CRUD ====================

    public function index(Request $request)
    {
        $user = $request->user();
        $canManage = $user->hasPermission('programs.update');
        $trainee = app(TraineeProfileService::class)->ensureForUser($user);

        $query = Programme::query()
            ->with(['phases', 'creator:id,name'])
            ->when(!$canManage, fn ($q) => $q->where('status', 'active')->where('is_active', true))
            ->when($canManage && $request->filled('status'), fn ($q) => $q->where('status', $request->status))
            ->when($request->filled('search'), function ($q) use ($request) {
                $s = $request->search;
                $q->where(function ($inner) use ($s) {
                    $inner->whereLike('code', "%{$s}%", caseSensitive: false)
                        ->orWhereLike('name', "%{$s}%", caseSensitive: false)
                        ->orWhereLike('description', "%{$s}%", caseSensitive: false);
                });
            });

        $paginator = $query->orderByDesc('created_at')->paginate(min(max($request->integer('per_page', 20), 1), 100));

        $admissionsByProgramme = $trainee
            ? TraineeAdmission::where('trainee_id', $trainee->id)
                ->whereIn('programme_id', $paginator->getCollection()->pluck('id'))
                ->get()
                ->keyBy('programme_id')
            : collect();

        $paginator->getCollection()->transform(function ($programme) use ($admissionsByProgramme) {
            $myAdmission = $admissionsByProgramme->get($programme->id);

            return [
                'id' => $programme->id,
                'code' => $programme->code,
                'name' => $programme->name,
                'description' => $programme->description,
                'total_training_days' => $programme->total_training_days,
                'start_date' => $programme->start_date,
                'end_date' => $programme->end_date,
                'status' => $programme->status,
                'is_active' => $programme->is_active,
                'phases_count' => $programme->phases->count(),
                'activities_count' => $programme->activities()->count(),
                'total_duration_hours' => $programme->total_duration_hours,
                'admissions_count' => $programme->admissions()->where('status', 'admitted')->count(),
                'enrollments_ongoing' => $programme->enrollments()->whereIn('status', ['enrolled', 'ongoing'])->count(),
                'created_by' => $programme->creator?->name,
                'created_at' => $programme->created_at,
                'my_admission' => $myAdmission ? [
                    'id' => $myAdmission->id,
                    'status' => $myAdmission->status,
                    'admission_date' => $myAdmission->admission_date?->toDateString(),
                    'admitted_at' => $myAdmission->admitted_at,
                    'remarks' => $myAdmission->remarks,
                ] : null,
            ];
        });

        return $paginator;
    }

    public function store(Request $request, AuditLogger $audit)
    {
        $data = $request->validate([
            'code' => ['required', 'string', 'max:50', 'unique:programmes,code'],
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'objectives' => ['nullable', 'string'],
            'target_participants' => ['nullable', 'string'],
            'total_training_days' => ['required', 'integer', 'min:1', 'max:30'],
            'start_date' => ['nullable', 'date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:start_date'],
            'status' => ['nullable', 'in:draft,active,archived'],
            'is_active' => ['nullable', 'boolean'],
        ]);

        $programme = Programme::create([
            ...$data,
            'created_by' => $request->user()->id,
        ]);

        $audit->record($request, 'programme.created', 'Programme', $programme->id, 'Programme created.');

        return response()->json(['message' => 'Programme created.', 'programme' => $programme], 201);
    }

    public function show(Request $request, Programme $programme)
    {
        $user = $request->user();
        $canViewOthers = $user->hasPermission('trainees.view');

        if (!$user->hasPermission('programs.update') && (!$programme->is_active || $programme->status !== 'active')) {
            abort(403, 'This programme is not currently available.');
        }

        $relations = [
            'phases.activities.schedules',
            'phases.activities.processOwner:id,name',
            'phases.activities.materials',
            'creator:id,name',
        ];
        if ($canViewOthers) {
            $relations[] = 'admissions.trainee.user:id,name,email';
            $relations[] = 'enrollments.trainee.user:id,name,email';
        }
        $programme->load($relations);

        $phases = $programme->phases->map(function ($phase) {
            $activities = $phase->activities->map(function ($activity) {
                return [
                    'id' => $activity->id,
                    'code' => $activity->code,
                    'title' => $activity->title,
                    'description' => $activity->description,
                    'remarks' => $activity->remarks,
                    'learning_objectives' => $activity->learning_objectives ?? [],
                    'activity_steps' => $activity->activity_steps ?? [],
                    'activity_type' => $activity->activity_type,
                    'location' => $activity->location,
                    'verification_method' => $activity->verification_method,
                    'resource_link' => $activity->resource_link,
                    'duration_hours' => $activity->duration_hours,
                    'estimated_minutes' => $activity->estimated_minutes,
                    'process_owner' => $activity->processOwner?->only(['id', 'name']),
                    'scheduled_days' => $activity->scheduled_days,
                    'is_required' => $activity->is_required,
                    'is_active' => $activity->is_active,
                    'sort_order' => $activity->sort_order,
                    'materials' => $activity->materials->map(fn ($material) => [
                        'id' => $material->id,
                        'title' => $material->title,
                        'description' => $material->description,
                        'document_type' => $material->document_type,
                        'file_path' => $material->file_path,
                        'original_filename' => $material->original_filename,
                        'external_url' => $material->external_url,
                        'status' => $material->status,
                    ])->values()->all(),
                ];
            })->values();

            return [
                'id' => $phase->id,
                'phase_number' => $phase->phase_number,
                'name' => $phase->name,
                'display_name' => $phase->display_name,
                'description' => $phase->description,
                'custom_name' => $phase->custom_name,
                'sort_order' => $phase->sort_order,
                'total_duration_hours' => $phase->total_duration_hours,
                'training_days' => $phase->training_days,
                'activities' => $activities,
                'activities_count' => $activities->count(),
            ];
        });

        $trainee = app(TraineeProfileService::class)->ensureForUser($user);
        $myAdmission = $trainee
            ? TraineeAdmission::where('trainee_id', $trainee->id)
                ->where('programme_id', $programme->id)
                ->first()
            : null;

        return response()->json([
            'programme' => $programme,
            'phases' => $phases,
            'my_admission' => $myAdmission ? [
                'id' => $myAdmission->id,
                'status' => $myAdmission->status,
                'admission_date' => $myAdmission->admission_date?->toDateString(),
                'admitted_at' => $myAdmission->admitted_at,
                'remarks' => $myAdmission->remarks,
            ] : null,
        ]);
    }

    public function update(Request $request, Programme $programme, AuditLogger $audit)
    {
        $data = $request->validate([
            'code' => ['sometimes', 'required', 'string', 'max:50', Rule::unique('programmes', 'code')->ignore($programme->id)],
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'objectives' => ['nullable', 'string'],
            'target_participants' => ['nullable', 'string'],
            'total_training_days' => ['sometimes', 'integer', 'min:1', 'max:30'],
            'start_date' => ['nullable', 'date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:start_date'],
            'status' => ['nullable', 'in:draft,active,archived'],
            'is_active' => ['nullable', 'boolean'],
        ]);

        $programme->update($data);
        $audit->record($request, 'programme.updated', 'Programme', $programme->id, 'Programme updated.');

        return response()->json(['message' => 'Programme updated.', 'programme' => $programme]);
    }

    public function destroy(Programme $programme, AuditLogger $audit)
    {
        // Archive via soft delete. Existing enrolments, progress and historical
        // records remain intact and resolve the programme via withTrashed().
        $programme->update(['status' => 'archived', 'is_active' => false]);
        $programme->delete();
        $audit->record(request(), 'programme.deleted', 'Programme', $programme->id, 'Programme archived.');

        return response()->json(['message' => 'Programme archived.']);
    }

    // ==================== PHASE CRUD ====================

    public function storePhase(Request $request, Programme $programme, AuditLogger $audit)
    {
        $data = $request->validate([
            'phase_number' => ['required', 'integer', 'min:1', 'max:8', Rule::unique('programme_phases', 'phase_number')->where('programme_id', $programme->id)],
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'custom_name' => ['nullable', 'string', 'max:255'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);

        $phase = ProgrammePhase::create([
            ...$data,
            'programme_id' => $programme->id,
            'name_source' => $data['custom_name'] ? 'custom' : 'preset',
            'sort_order' => $data['sort_order'] ?? $data['phase_number'],
        ]);

        $audit->record($request, 'programme.phase_created', 'ProgrammePhase', $phase->id, 'Phase created.');

        return response()->json(['message' => 'Phase created.', 'phase' => $phase], 201);
    }

    public function updatePhase(Request $request, ProgrammePhase $phase, AuditLogger $audit)
    {
        $data = $request->validate([
            'phase_number' => ['sometimes', 'integer', 'min:1', 'max:8', Rule::unique('programme_phases', 'phase_number')->where('programme_id', $phase->programme_id)->ignore($phase->id)],
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'custom_name' => ['nullable', 'string', 'max:255'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);

        if (isset($data['custom_name'])) {
            $data['name_source'] = $data['custom_name'] ? 'custom' : 'preset';
        }

        $phase->update($data);
        $audit->record($request, 'programme.phase_updated', 'ProgrammePhase', $phase->id, 'Phase updated.');

        return response()->json(['message' => 'Phase updated.', 'phase' => $phase]);
    }

    public function destroyPhase(ProgrammePhase $phase)
    {
        // Soft delete the phase and its activities together so the archived
        // structure disappears from active views without touching historical
        // trainee progress rows.
        DB::transaction(function () use ($phase) {
            $phase->activities()->delete();
            $phase->delete();
        });

        return response()->json(['message' => 'Phase archived.']);
    }

    public function reorderPhases(Request $request, Programme $programme)
    {
        $data = $request->validate([
            'order' => ['required', 'array'],
            'order.*' => ['integer', 'exists:programme_phases,id'],
        ]);

        foreach ($data['order'] as $index => $phaseId) {
            ProgrammePhase::where('id', $phaseId)
                ->where('programme_id', $programme->id)
                ->update(['sort_order' => $index + 1]);
        }

        return response()->json(['message' => 'Phase order updated.']);
    }

    // ==================== ACTIVITY CRUD ====================

    public function storeActivity(Request $request, ProgrammePhase $phase, AuditLogger $audit)
    {
        $data = $request->validate($this->activityRules());
        $trainingDays = $data['training_days'] ?? [];
        unset($data['training_days']);

        $activity = ProgrammeActivity::create([
            ...$data,
            'programme_id' => $phase->programme_id,
            'phase_id' => $phase->id,
            'sort_order' => $data['sort_order'] ?? (ProgrammeActivity::where('phase_id', $phase->id)->max('sort_order') + 1),
        ]);

        // Create schedule entries for specified training days
        if (is_array($trainingDays)) {
            foreach (array_values(array_unique(array_map('intval', $trainingDays))) as $day) {
                ProgrammeActivitySchedule::create([
                    'programme_id' => $phase->programme_id,
                    'activity_id' => $activity->id,
                    'training_day' => $day,
                    'sort_order' => 0,
                ]);
            }
        }

        $audit->record($request, 'programme.activity_created', 'ProgrammeActivity', $activity->id, 'Activity created.');

        return response()->json(['message' => 'Activity created.', 'activity' => $activity->load('schedules')], 201);
    }

    public function updateActivity(Request $request, ProgrammeActivity $activity, AuditLogger $audit)
    {
        $data = $request->validate($this->activityRules($activity));
        $hasTrainingDays = array_key_exists('training_days', $data);
        $trainingDays = $data['training_days'] ?? [];
        unset($data['training_days']);

        $activity->update($data);

        // Update schedules (an empty array clears the activity's scheduled days)
        if ($hasTrainingDays) {
            ProgrammeActivitySchedule::where('activity_id', $activity->id)->delete();
            if (is_array($trainingDays)) {
                foreach (array_values(array_unique(array_map('intval', $trainingDays))) as $day) {
                    ProgrammeActivitySchedule::create([
                        'programme_id' => $activity->programme_id,
                        'activity_id' => $activity->id,
                        'training_day' => $day,
                        'sort_order' => 0,
                    ]);
                }
            }
        }

        $audit->record($request, 'programme.activity_updated', 'ProgrammeActivity', $activity->id, 'Activity updated.');

        return response()->json(['message' => 'Activity updated.', 'activity' => $activity->load('schedules')]);
    }

    public function destroyActivity(ProgrammeActivity $activity)
    {
        // Archive via soft delete; sessions, materials, assessments and
        // historical trainee progress remain linked to the archived activity.
        $activity->update(['is_active' => false]);
        $activity->delete();

        return response()->json(['message' => 'Activity archived.']);
    }

    protected function activityRules(?ProgrammeActivity $activity = null): array
    {
        return [
            'code' => ['required', 'string', 'max:100', Rule::unique('programme_activities', 'code')->ignore($activity?->id)],
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'remarks' => ['nullable', 'string'],
            'learning_objectives' => ['nullable', 'array'],
            'learning_objectives.*' => ['string', 'max:2000'],
            'activity_steps' => ['nullable', 'array'],
            'activity_steps.*' => ['string', 'max:2000'],
            'activity_type' => ['nullable', 'in:training,assessment,deployment,briefing'],
            'location' => ['nullable', 'string', 'max:255'],
            'verification_method' => ['nullable', 'string', 'max:255'],
            'resource_link' => ['nullable', 'string', 'max:255'],
            'duration_hours' => ['nullable', 'numeric', 'min:0', 'max:24'],
            'process_owner_id' => ['nullable', 'exists:users,id'],
            'estimated_minutes' => ['nullable', 'integer', 'min:1'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'is_required' => ['nullable', 'boolean'],
            'is_active' => ['nullable', 'boolean'],
            'training_days' => ['nullable', 'array'],
            'training_days.*' => ['integer', 'between:1,13'],
        ];
    }

    // ==================== TRAINEE ADMISSION & ENROLLMENT ====================

    public function admitTrainee(Request $request, AuditLogger $audit)
    {
        $data = $request->validate([
            'trainee_id' => ['required', 'exists:trainees,id'],
            'programme_id' => ['required', 'exists:programmes,id'],
            'admission_date' => ['required', 'date'],
            'assigned_trainer_id' => ['nullable', 'exists:users,id'],
            'assigned_supervisor_id' => ['nullable', 'exists:users,id'],
            'remarks' => ['nullable', 'string'],
        ]);

        $trainee = Trainee::findOrFail($data['trainee_id']);
        abort_if($trainee->trainee_status === 'archived', 422, 'Cannot admit archived trainee.');

        $admission = DB::transaction(function () use ($data, $request, $audit, $trainee) {
            // Create or update admission
            $admission = TraineeAdmission::updateOrCreate(
                ['trainee_id' => $trainee->id, 'programme_id' => $data['programme_id']],
                [
                    'admitted_by' => $request->user()->id,
                    'admission_date' => $data['admission_date'],
                    'status' => 'admitted',
                    'admitted_at' => now(),
                    'remarks' => $data['remarks'] ?? null,
                ]
            );

            $this->openEnrollment(
                $admission,
                \Carbon\Carbon::parse($data['admission_date'])->startOfDay(),
                ! empty($data['assigned_trainer_id']) ? (int) $data['assigned_trainer_id'] : null,
                ! empty($data['assigned_supervisor_id']) ? (int) $data['assigned_supervisor_id'] : null,
            );

            // The supervisor's admission is the approval: the trainee moves to
            // the Admitted status and the programme workflow becomes active.
            $trainee->update(['trainee_status' => 'admitted']);

            $audit->record($request, 'trainee.admitted', 'TraineeAdmission', $admission->id, 'Trainee admitted to programme.');

            return $admission;
        });

        return response()->json([
            'message' => 'Trainee admitted successfully.',
            'admission' => $admission->load('enrollment'),
        ], 201);
    }

    public function pendingAdmissions(Request $request)
    {
        $query = TraineeAdmission::query()
            ->with(['trainee.user:id,name,email', 'programme:id,code,name'])
            ->where('status', 'pending')
            ->orderByDesc('created_at');

        return $query->paginate(20);
    }

    public function admissions(Request $request, Programme $programme)
    {
        $query = TraineeAdmission::query()
            ->with(['trainee.user:id,name,email', 'enrollment'])
            ->where('programme_id', $programme->id)
            ->orderByDesc('admitted_at');

        return $query->paginate(20);
    }

    public function apply(Request $request, Programme $programme, AuditLogger $audit)
    {
        if (!$programme->is_active || $programme->status !== 'active') {
            return response()->json(['message' => 'This programme is not open for applications.'], 422);
        }

        $trainee = $this->traineeFor($request);

        $existing = TraineeAdmission::where('trainee_id', $trainee->id)
            ->where('programme_id', $programme->id)
            ->first();

        if ($existing) {
            if ($existing->status === 'rejected') {
                $existing->update([
                    'status' => 'pending',
                    'remarks' => $request->input('remarks'),
                    'admission_date' => now()->toDateString(),
                ]);
                $audit->record($request, 'admission.reapplied', 'TraineeAdmission', $existing->id, 'Trainee re-applied to programme.');
                $this->notifyAdmissionStaff($trainee, $programme, 'reapplied');
                return response()->json(['message' => 'Application resubmitted for review.', 'admission' => $existing]);
            }

            return response()->json([
                'message' => $existing->status === 'admitted'
                    ? 'You are already admitted to this programme.'
                    : 'Your application is already pending review.',
            ], 422);
        }

        $admission = TraineeAdmission::create([
            'trainee_id' => $trainee->id,
            'programme_id' => $programme->id,
            'admission_date' => now()->toDateString(),
            'status' => 'pending',
            'remarks' => $request->input('remarks'),
        ]);

        $audit->record($request, 'admission.applied', 'TraineeAdmission', $admission->id, 'Trainee applied to programme.');
        $this->notifyAdmissionStaff($trainee, $programme, 'applied');

        return response()->json([
            'message' => 'Application submitted for review.',
            'admission' => $admission,
        ], 201);
    }

    public function approveAdmission(Request $request, TraineeAdmission $admission, AuditLogger $audit)
    {
        if ($admission->status === 'admitted') {
            return response()->json(['message' => 'Admission is already approved.'], 422);
        }

        if ($admission->status !== 'pending') {
            return response()->json(['message' => 'Only pending applications can be approved.'], 422);
        }

        DB::transaction(function () use ($admission, $request, $audit) {
            $admission->update([
                'status' => 'admitted',
                'admitted_by' => $request->user()->id,
                'admitted_at' => now(),
                'admission_date' => $admission->admission_date ?? now()->toDateString(),
                'remarks' => $request->input('remarks', $admission->remarks),
            ]);

            // Approved applicants immediately gain the assigned programme and
            // its onboarding workflow (an active enrolment with initialised progress).
            $this->openEnrollment(
                $admission->fresh('programme'),
                $request->input('start_date')
                    ? \Carbon\Carbon::parse($request->input('start_date'))->startOfDay()
                    : now()->startOfDay()
            );

            $admission->trainee?->update(['trainee_status' => 'admitted']);

            $audit->record($request, 'admission.approved', 'TraineeAdmission', $admission->id, 'Trainee admission approved.');
        });

        $this->notifyTraineeAdmission(
            $admission->fresh()->load('programme', 'trainee.user'),
            'Application approved',
            "Your application for {$admission->programme?->name} has been approved. You can now start your onboarding.",
            '/trainee/onboarding'
        );

        return response()->json([
            'message' => 'Application approved.',
            'admission' => $admission->fresh()->load('enrollment'),
        ]);
    }
    public function rejectAdmission(Request $request, TraineeAdmission $admission, AuditLogger $audit)
    {
        if ($admission->status !== 'pending') {
            return response()->json(['message' => 'Only pending applications can be rejected.'], 422);
        }

        $admission->update([
            'status' => 'rejected',
            'remarks' => $request->input('remarks', $admission->remarks),
        ]);

        $audit->record($request, 'admission.rejected', 'TraineeAdmission', $admission->id, 'Trainee admission rejected.');

        $this->notifyTraineeAdmission(
            $admission->fresh()->load('programme', 'trainee.user'),
            'Application rejected',
            "Your application for {$admission->programme?->name} was not approved. You can review the remarks and apply again.",
            '/programmes'
        );

        return response()->json([
            'message' => 'Application rejected.',
            'admission' => $admission->fresh(),
        ]);
    }

    /**
     * Reopen a processed admission (Admitted -> Submitted/Pending).
     * Restricted to Administrators; the active enrolment is suspended until
     * the admission is approved again.
     */
    public function resetAdmission(Request $request, TraineeAdmission $admission, AuditLogger $audit)
    {
        abort_unless(
            $request->user()->role?->slug === 'admin_section_head',
            403,
            'Only administrators can change an admission back to submitted.'
        );

        if ($admission->status !== 'admitted') {
            return response()->json(['message' => 'Only admitted applications can be changed back to submitted.'], 422);
        }

        DB::transaction(function () use ($admission, $request, $audit) {
            $admission->update([
                'status' => 'pending',
                'admitted_by' => null,
                'admitted_at' => null,
            ]);

            $admission->trainee?->update(['trainee_status' => 'registered']);
            $admission->enrollment?->update(['status' => 'suspended']);

            $audit->record($request, 'admission.reopened', 'TraineeAdmission', $admission->id, 'Admission changed back to submitted.');
        });

        return response()->json([
            'message' => 'Admission changed back to submitted.',
            'admission' => $admission->fresh()->load('enrollment'),
        ]);
    }

    /**
     * Alert every active Supervisor and Administrator that a trainee is
     * awaiting admission review, with a direct link to the admission record.
     */
    private function notifyAdmissionStaff(Trainee $trainee, Programme $programme, string $action): void
    {
        $trainee->loadMissing('user');
        $name = trim(($trainee->first_name ?? '') . ' ' . ($trainee->last_name ?? ''))
            ?: ($trainee->user?->name ?? 'A trainee');
        $verb = $action === 'reapplied' ? 'resubmitted' : 'submitted';

        app(StaffNotifier::class)->notifyStaff(
            $action === 'reapplied' ? 'Onboarding application resubmitted' : 'New onboarding application',
            "{$name} ({$trainee->trainee_number}) {$verb} an application for {$programme->name} and is awaiting admission review.",
            "/programmes?programme={$programme->id}&tab=admissions",
            'admission'
        );
    }

    /** Notify the applicant when their admission is approved or rejected. */
    private function notifyTraineeAdmission(TraineeAdmission $admission, string $title, string $message, string $link): void
    {
        app(StaffNotifier::class)->notifyUser($admission->trainee?->user_id, $title, $message, $link, 'admission');
    }

    /**
     * Create the active enrolment and initial progress records for an admitted
     * trainee, or return the existing enrolment when one already exists.
     */
    private function openEnrollment(
        TraineeAdmission $admission,
        ?\Carbon\Carbon $startDate = null,
        ?int $assignedTrainerId = null,
        ?int $assignedSupervisorId = null
    ): TraineeEnrollment {
        $existing = TraineeEnrollment::where('admission_id', $admission->id)
            ->whereIn('status', ['enrolled', 'ongoing', 'pending_review', 'completed', 'suspended'])
            ->first();

        if ($existing) {
            // Re-approval after an administrator reopened the admission.
            if ($existing->status === 'suspended') {
                $existing->update([
                    'status' => 'ongoing',
                    'started_at' => $existing->started_at ?? $startDate ?? now()->startOfDay(),
                ]);
            }

            return $existing;
        }

        $programme = $admission->programme;
        abort_unless($programme, 422, 'The programme for this admission is no longer available.');

        $firstPhase = $programme->phases()
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->first();

        $enrollment = TraineeEnrollment::create([
            'enrollment_number' => $this->nextEnrollmentNumber(),
            'admission_id' => $admission->id,
            'trainee_id' => $admission->trainee_id,
            'programme_id' => $programme->id,
            'current_phase_id' => $firstPhase?->id,
            'assigned_trainer_id' => $assignedTrainerId,
            'assigned_supervisor_id' => $assignedSupervisorId,
            'status' => 'ongoing',
            'enrolled_at' => now(),
            'started_at' => $startDate ?? now()->startOfDay(),
        ]);

        $programme->activities()
            ->where('is_active', true)
            ->get()
            ->each(function ($activity) use ($enrollment) {
                TraineeActivityProgress::firstOrCreate(
                    ['enrollment_id' => $enrollment->id, 'activity_id' => $activity->id],
                    ['status' => 'not_started', 'checklist' => []]
                );
            });

        $programme->phases()
            ->where('is_active', true)
            ->get()
            ->each(function ($phase) use ($enrollment) {
                TraineePhaseProgress::firstOrCreate(
                    ['enrollment_id' => $enrollment->id, 'phase_id' => $phase->id],
                    ['status' => 'not_started']
                );
            });

        if ($firstPhase) {
            TraineePhaseProgress::where('enrollment_id', $enrollment->id)
                ->where('phase_id', $firstPhase->id)
                ->update(['status' => 'in_progress', 'started_at' => now()]);
        }

        return $enrollment;
    }

    private function nextEnrollmentNumber(): string
    {
        $prefix = 'ENR-' . now()->format('Ymd') . '-';
        $sequence = TraineeEnrollment::withTrashed()->count() + 1;

        do {
            $number = $prefix . str_pad((string) $sequence, 4, '0', STR_PAD_LEFT);
            $sequence++;
        } while (TraineeEnrollment::withTrashed()->where('enrollment_number', $number)->exists());

        return $number;
    }

    private function traineeFor(Request $request): Trainee
    {
        return app(TraineeProfileService::class)->forUser($request->user());
    }

    // ==================== TRAINEE PROGRESS ====================

    public function enrollmentProgress(Request $request, TraineeEnrollment $enrollment, ProgressCalculator $calculator)
    {
        $trainee = $this->traineeFor($request);
        abort_unless($enrollment->trainee_id === $trainee->id, 403, 'You can only view your own enrolment.');

        $enrollment->load([
            'programme.phases.activities',
            'activityProgress.activity',
            'phaseProgress.phase',
            'dailyJournals',
            'assessmentAttempts.assessment',
            'competencyEvaluations.competency',
        ]);

        $phases = $enrollment->programme->phases->map(function ($phase) use ($enrollment) {
            $phaseActivities = $phase->activities->where('is_active', true);
            $progressRecords = $enrollment->activityProgress
                ->whereIn('activity_id', $phaseActivities->pluck('id'));

            $completed = $progressRecords->where('status', 'completed')->count();
            $total = $phaseActivities->count();

            return [
                'id' => $phase->id,
                'phase_number' => $phase->phase_number,
                'name' => $phase->display_name,
                'description' => $phase->description,
                'activities_total' => $total,
                'activities_completed' => $completed,
                'progress_percent' => $total > 0 ? round(($completed / $total) * 100, 1) : 0,
                'status' => $enrollment->phaseProgress->firstWhere('phase_id', $phase->id)?->status ?? 'not_started',
                'activities' => $phaseActivities->map(function ($activity) use ($enrollment) {
                    $progress = $enrollment->activityProgress->firstWhere('activity_id', $activity->id);
                    $schedule = $activity->schedules->first();

                    return [
                        'id' => $activity->id,
                        'code' => $activity->code,
                        'title' => $activity->title,
                        'training_day' => $schedule?->training_day,
                        'duration_hours' => $activity->duration_hours,
                        'activity_type' => $activity->activity_type,
                        'status' => $progress?->status ?? 'not_started',
                        'completion_percent' => $progress?->completion_percent ?? 0,
                        'completed_at' => $progress?->completed_at,
                    ];
                })->values(),
            ];
        });

        $days = collect(range(1, $enrollment->programme->total_training_days))->map(function ($dayNumber) use ($enrollment) {
            $dayActivities = $enrollment->programme->activities()
                ->where('is_active', true)
                ->whereHas('schedules', fn ($q) => $q->where('training_day', $dayNumber))
                ->get();

            $completed = $dayActivities->filter(function ($activity) use ($enrollment) {
                return $enrollment->activityProgress
                    ->firstWhere('activity_id', $activity->id)?->status === 'completed';
            })->count();

            return [
                'day' => $dayNumber,
                'activities_total' => $dayActivities->count(),
                'activities_completed' => $completed,
                'is_complete' => $dayActivities->count() > 0 && $completed === $dayActivities->count(),
                'is_current' => $dayNumber === $enrollment->current_day,
            ];
        });

        return response()->json([
            'enrollment' => $enrollment,
            'phases' => $phases,
            'days' => $days,
            'current_day' => $enrollment->current_day,
            'progress' => $calculator->forEnrollment($enrollment),
            'summary' => [
                'activities_total' => $enrollment->activityProgress->count(),
                'activities_completed' => $enrollment->activityProgress->where('status', 'completed')->count(),
                'days_total' => $enrollment->programme->total_training_days,
                'days_completed' => $days->where('is_complete', true)->count(),
                'phases_total' => $phases->count(),
            ],
        ]);
    }

    public function updateActivityProgress(Request $request, TraineeEnrollment $enrollment, ProgrammeActivity $activity, AuditLogger $audit)
    {
        $trainee = $this->traineeFor($request);
        abort_unless($enrollment->trainee_id === $trainee->id, 403, 'You can only update your own enrolment.');
        abort_unless(
            $activity->programme_id === $enrollment->programme_id,
            403,
            'This activity is not part of this enrolment.'
        );

        $data = $request->validate([
            'status' => ['sometimes', 'in:not_started,in_progress,completed,pending_evaluation,needs_improvement,reassessment_required'],
            'checklist' => ['sometimes', 'array'],
            'checklist.*' => ['boolean'],
            'remarks' => ['nullable', 'string', 'max:5000'],
        ]);

        $progress = TraineeActivityProgress::firstOrCreate(
            ['enrollment_id' => $enrollment->id, 'activity_id' => $activity->id],
            ['status' => 'not_started', 'checklist' => []]
        );

        abort_if($progress->status === 'completed' && !isset($data['status']), 409, 'This activity has already been completed.');

        if (isset($data['checklist'])) {
            $allowed = count($activity->activity_steps ?? []);
            $progress->checklist = collect($data['checklist'])->take($allowed)->map(fn ($v) => (bool) $v)->values()->all();
        }

        if (isset($data['remarks'])) {
            $progress->remarks = $data['remarks'];
        }

        $steps = $activity->activity_steps ?? [];
        $allChecked = count($steps) > 0
            && count($progress->checklist ?? []) >= count($steps)
            && count(array_filter($progress->checklist ?? [])) === count($steps);

        $newStatus = $data['status'] ?? ($allChecked ? 'completed' : ($progress->status === 'not_started' ? 'in_progress' : $progress->status));
        $justCompleted = false;

        if ($newStatus === 'completed' && $progress->status !== 'completed') {
            $progress->completed_at = now();
            $progress->completed_by = $request->user()->id;
            $progress->checklist = array_fill(0, count($steps), true);
            $justCompleted = true;
        } elseif ($newStatus === 'in_progress' && $progress->status === 'not_started') {
            $progress->started_at = now();
        }

        $progress->status = $newStatus;
        $progress->save();

        if ($justCompleted) {
            $enrollment->unsetRelation('activityProgress');
            $enrollment->load('activityProgress');
            $this->advancePhase($enrollment, $activity->phase_id);

            app(StaffNotifier::class)->notifyStaff(
                'Training activity completed',
                "{$request->user()->displayName()} completed activity {$activity->code} – {$activity->title} on " . now()->format('M j, Y') . ".",
                '/monitor',
                'training'
            );
        }

        $audit->record(
            $request,
            'progress.activity_updated',
            'TraineeActivityProgress',
            $progress->id,
            $newStatus === 'completed' ? 'Activity completed.' : 'Progress updated.'
        );

        return response()->json([
            'progress' => $progress->fresh(),
            'message' => $newStatus === 'completed' ? 'Activity completed.' : 'Progress saved.',
        ]);
    }

    private function advancePhase(TraineeEnrollment $enrollment, int $completedPhaseId): void
    {
        $phase = ProgrammePhase::find($completedPhaseId);
        if (! $phase) return;

        $phaseActivities = $phase->activities()->where('is_active', true)->pluck('id');
        $allComplete = $phaseActivities->isNotEmpty()
            && $phaseActivities->every(fn ($id) => $enrollment->activityProgress->firstWhere('activity_id', $id)?->status === 'completed');

        if (! $allComplete) return;

        $phaseProgress = $enrollment->phaseProgress->firstWhere('phase_id', $phase->id);
        if ($phaseProgress && ! $phaseProgress->isCompleted()) {
            $phaseProgress->update([
                'status' => 'completed',
                'completed_at' => now(),
            ]);
        }

        $nextPhase = $enrollment->programme->phases()
            ->where('is_active', true)
            ->where('sort_order', '>', $phase->sort_order)
            ->orderBy('sort_order')
            ->first();

        if ($nextPhase) {
            $enrollment->update(['current_phase_id' => $nextPhase->id]);

            $nextPhaseProgress = $enrollment->phaseProgress->firstWhere('phase_id', $nextPhase->id);
            if ($nextPhaseProgress && $nextPhaseProgress->status === 'not_started') {
                $nextPhaseProgress->update([
                    'status' => 'in_progress',
                    'started_at' => now(),
                ]);
            }
        }

        // Check if all phases completed
        $allPhases = $enrollment->programme->phases()->where('is_active', true)->pluck('id');
        $allPhaseComplete = $allPhases->isNotEmpty()
            && $allPhases->every(fn ($id) => $enrollment->phaseProgress->firstWhere('phase_id', $id)?->isCompleted());

        if ($allPhaseComplete && $enrollment->status !== 'completed') {
            $enrollment->update([
                'status' => 'pending_review',
                'submitted_for_review_at' => now(),
            ]);
        }
    }

    // ==================== TRAINEE PORTAL ====================

    public function mySidebar(Request $request)
    {
        $trainee = $this->traineeFor($request);

        $enrollment = TraineeEnrollment::where('trainee_id', $trainee->id)
            ->whereIn('status', ['enrolled', 'ongoing'])
            ->with(['programme.phases.activities.schedules', 'activityProgress'])
            ->latest()
            ->first();

        // A trainee without an active enrolment still has a valid (empty)
        // navigation state; the sidebar should render instead of receiving a
        // 404 from this endpoint.
        if (! $enrollment) {
            return response()->json([
                'day' => 0,
                'days_total' => 0,
                'current_activity_id' => null,
                'journal_due' => false,
                'assessments_pending' => 0,
                'cohort' => null,
                'has_enrollment' => false,
            ]);
        }

        $modules = $this->getScheduledActivities($enrollment);
        $assignments = $enrollment->activityProgress->keyBy('activity_id');
        $day = $this->getCurrentDay($modules, $assignments);

        return response()->json([
            'day' => $day,
            'days_total' => $enrollment->programme->total_training_days,
            'current_activity_id' => $modules->first(fn ($m) => ($assignments[$m->id]->status ?? 'not_started') !== 'completed')?->id,
            'cohort' => $this->getCohortInfo($enrollment, $day),
        ]);
    }

    public function myDashboard(Request $request, ProgressCalculator $calculator)
    {
        $trainee = $this->traineeFor($request);

        $enrollment = TraineeEnrollment::where('trainee_id', $trainee->id)
            ->whereIn('status', ['enrolled', 'ongoing'])
            ->with([
                'programme.phases.activities.schedules',
                'programme.phases.activities.materials',
                'programme.phases.activities.processOwner:id,name',
                'programme.phases.activities.assessments',
                'activityProgress',
                'phaseProgress',
                'dailyJournals',
                'assessmentAttempts.assessment',
                'competencyEvaluations',
            ])
            ->latest()
            ->first();

        abort_unless($enrollment, 404, 'No active enrolment found.');

        $modules = $this->getScheduledActivities($enrollment);
        $assignments = $enrollment->activityProgress->keyBy('activity_id');
        $day = $this->getCurrentDay($modules, $assignments);
        $progress = $calculator->forEnrollment($enrollment);

        $currentModule = $modules->first(fn ($m) => ($assignments[$m->id]->status ?? 'not_started') !== 'completed');
        $completedActivities = $modules->filter(fn ($m) => ($assignments[$m->id]->status ?? 'not_started') === 'completed')->count();
        $todayJournal = $enrollment->dailyJournals->firstWhere('training_day', $day);

        // Consecutive submitted/reviewed journal days up to the current day.
        $journalStreak = 0;
        for ($d = 1; $d <= $day; $d++) {
            $status = $enrollment->dailyJournals->firstWhere('training_day', $d)?->status;
            if (in_array($status, ['submitted', 'reviewed'], true)) {
                $journalStreak++;
            } else {
                break;
            }
        }

        $startDate = \Carbon\Carbon::parse($enrollment->started_at ?? $enrollment->enrolled_at ?? now())->startOfDay();

        // Build a live task queue from pending activities, assessments and journals.
        $taskQueue = $modules
            ->filter(fn ($m) => ($assignments[$m->id]->status ?? 'not_started') !== 'completed')
            ->take(8)
            ->map(function ($module) use ($assignments, $startDate) {
                $assignment = $assignments[$module->id] ?? null;
                $scheduleDay = $module->schedules[0]->training_day ?? null;

                return [
                    'id' => 'activity-' . $module->id,
                    'type' => $module->activity_type ?? 'activity',
                    'title' => $module->title,
                    'code' => $module->code,
                    'context' => $module->phase?->display_name,
                    'due_date' => $scheduleDay ? $startDate->copy()->addDays($scheduleDay - 1)->toDateString() : null,
                    'status' => $assignment?->status ?? 'not_started',
                    'href' => '/trainee/activities/' . $module->id,
                    'action' => 'Open',
                ];
            })
            ->values()
            ->all();

        foreach ($enrollment->assessmentAttempts as $attempt) {
            if ($attempt->status === 'evaluated' || $attempt->assessment?->is_published === false) {
                continue;
            }
            $taskQueue[] = [
                'id' => 'assessment-' . $attempt->assessment_id,
                'type' => 'assessment',
                'title' => $attempt->assessment?->title ?? 'Assessment',
                'code' => null,
                'context' => null,
                'due_date' => $attempt->assessment?->available_from?->toDateString(),
                'status' => in_array($attempt->status, ['submitted', 'pending'], true) ? 'in_progress' : 'due_soon',
                'href' => '/trainee/assessments',
                'action' => 'Open',
            ];
        }

        if (! in_array($todayJournal?->status, ['submitted', 'reviewed'], true)) {
            array_unshift($taskQueue, [
                'id' => 'journal-' . $day,
                'type' => 'journal',
                'title' => "Daily Journal — Day {$day}",
                'code' => null,
                'context' => $enrollment->programme->name,
                'due_date' => $startDate->copy()->addDays(max(0, $day - 1))->toDateString(),
                'status' => $todayJournal?->status ?? 'not_started',
                'href' => '/trainee/journals',
                'action' => 'Log Journal',
            ]);
        }

        $selfRated = $enrollment->competencyEvaluations
            ->whereNotNull('self_rating')
            ->unique('module_competency_id')
            ->count();
        $competenciesTotal = $progress['competencies_total'] ?? 0;

        $trainee->loadMissing('user');
        $traineeName = trim(($trainee->first_name ?? '') . ' ' . ($trainee->last_name ?? '')) ?: $trainee->user?->name;

        return response()->json([
            'trainee' => array_merge($trainee->toArray(), [
                'name' => $traineeName,
                'user' => $trainee->user?->only(['id', 'name', 'email']),
            ]),
            'enrollment' => $this->enrollmentSummary($enrollment),
            'cohort' => $this->getCohortInfo($enrollment, $day),
            'progress' => $progress,
            'current_module' => $currentModule ? $this->formatModule($currentModule, $assignments) : null,
            'task_queue' => $taskQueue,
            'counts' => [
                'activities_completed' => $completedActivities,
                'activities_total' => $modules->count(),
                'journals_submitted' => $enrollment->dailyJournals->whereIn('status', ['submitted', 'reviewed'])->count(),
                'journals_total' => $enrollment->programme->total_training_days,
                'journal_streak' => $journalStreak,
                'assessments_passed' => $progress['assessments_passed'] ?? 0,
                'assessments_total' => $progress['assessments_total'] ?? 0,
                'self_rated' => $selfRated,
                'competencies_total' => $competenciesTotal,
            ],
            'today_journal' => [
                'day' => $day,
                'status' => $todayJournal?->status ?? 'not_started',
                'prompt' => 'What did you accomplish today, what did you learn, and which challenges do you need support with?',
                'submitted_at' => $todayJournal?->submitted_at,
            ],
            'evaluation' => [
                'self_rated' => $selfRated,
                'total' => $competenciesTotal,
                'review_session' => null,
            ],
            'latest_feedback' => null,
            'recent_journals' => $enrollment->dailyJournals
                ->sortByDesc('training_day')
                ->take(5)
                ->map(fn ($journal) => [
                    'training_day' => $journal->training_day,
                    'status' => $journal->status,
                    'submitted_at' => $journal->submitted_at,
                ])
                ->values(),
        ]);
    }

    public function myProgram(Request $request, ProgressCalculator $calculator)
    {
        $trainee = $this->traineeFor($request);

        $enrollment = TraineeEnrollment::where('trainee_id', $trainee->id)
            ->whereIn('status', ['enrolled', 'ongoing', 'completed', 'pending_review'])
            ->with([
                'programme.phases.activities.schedules',
                'programme.phases.activities.processOwner:id,name',
                'activityProgress',
                'phaseProgress',
                'dailyJournals',
            ])
            ->latest()
            ->first();

        abort_unless($enrollment, 404, 'No enrolment found.');

        $programme = $enrollment->programme;
        $assignments = $enrollment->activityProgress->keyBy('activity_id');
        $modules = $this->getScheduledActivities($enrollment);
        $day = $this->getCurrentDay($modules, $assignments);
        $startDate = $this->enrollmentStartDate($enrollment);

        $phases = $programme->phases
            ->where('is_active', true)
            ->values()
            ->map(function ($phase) use ($assignments, $startDate, $enrollment) {
                $phaseModules = $phase->activities
                    ->where('is_active', true)
                    ->sortBy([['schedules.0.training_day', 'asc'], ['sort_order', 'asc']])
                    ->values()
                    ->map(function ($activity) use ($assignments, $startDate) {
                        $progress = $assignments->get($activity->id);
                        $schedule = $activity->schedules->first();
                        $scheduledDays = $activity->schedules
                            ->pluck('training_day')
                            ->map(fn ($value) => (int) $value)
                            ->unique()
                            ->sort()
                            ->values()
                            ->all();
                        $trainingDay = $schedule?->training_day;
                        $stepsTotal = count($activity->activity_steps ?? []);
                        $stepsCompleted = count(array_filter($progress?->checklist ?? []));
                        $completionPercent = $progress?->status === 'completed'
                            ? 100
                            : ($stepsTotal > 0 ? round(($stepsCompleted / $stepsTotal) * 100, 1) : 0);

                        return [
                            'id' => $activity->id,
                            'code' => $activity->code,
                            'title' => $activity->title,
                            'description' => $activity->description,
                            'training_day' => $trainingDay,
                            'scheduled_days' => $scheduledDays,
                            'activity_type' => $activity->activity_type,
                            'activity_status' => $progress?->status ?? 'not_started',
                            'is_completed' => $progress?->status === 'completed',
                            'completion_percent' => $completionPercent,
                            'duration_hours' => $activity->duration_hours,
                            'process_owner' => $activity->processOwner?->only(['id', 'name']),
                            'due_date' => $trainingDay
                                ? $startDate->copy()->addDays($trainingDay - 1)->toDateString()
                                : null,
                            'steps_total' => $stepsTotal,
                            'steps_completed' => $stepsCompleted,
                        ];
                    })
                    ->values();

                $phaseDays = collect($phaseModules->all())
                    ->flatMap(fn ($module) => $module['scheduled_days'] ?? [])
                    ->unique()
                    ->sort()
                    ->values();
                $completedModules = $phaseModules->where('is_completed', true)->count();

                return [
                    'id' => $phase->id,
                    'phase_number' => $phase->phase_number,
                    'programme_phase_number' => $phase->phase_number,
                    'name' => $phase->display_name,
                    'description' => $phase->description,
                    'start_day' => $phaseDays->first(),
                    'end_day' => $phaseDays->last(),
                    'training_days' => $phaseDays->all(),
                    'completed_modules' => $completedModules,
                    'is_completed' => $phaseModules->isNotEmpty() && $completedModules === $phaseModules->count(),
                    'status' => $enrollment->phaseProgress->firstWhere('phase_id', $phase->id)?->status ?? 'not_started',
                    'modules' => $phaseModules->all(),
                ];
            })
            ->values();

        $days = collect(range(1, $programme->total_training_days))->map(function ($dayNumber) use ($modules, $assignments, $day) {
            $dayModules = $modules
                ->filter(fn ($module) => $module->schedules->contains('training_day', $dayNumber))
                ->values();
            $completed = $dayModules
                ->filter(fn ($module) => ($assignments[$module->id]->status ?? 'not_started') === 'completed')
                ->count();

            return [
                'day' => $dayNumber,
                'activities_total' => $dayModules->count(),
                'activities_completed' => $completed,
                'is_complete' => $dayModules->count() > 0 && $completed === $dayModules->count(),
                'is_current' => $dayNumber === $day,
                'activity_ids' => $dayModules->pluck('id')->values()->all(),
            ];
        });

        $progress = $calculator->forEnrollment($enrollment);
        $progress['current_phase'] = $this->resolveCurrentPhase($enrollment)?->display_name;

        $completedActivities = $modules
            ->filter(fn ($module) => ($assignments[$module->id]->status ?? 'not_started') === 'completed')
            ->count();

        return response()->json([
            'trainee' => $trainee,
            'enrollment' => $this->enrollmentSummary($enrollment),
            'cohort' => $this->getCohortInfo($enrollment, $day),
            'phases' => $phases,
            'days' => $days,
            'current_day' => $day,
            'progress' => $progress,
            'summary' => [
                'activities_total' => $modules->count(),
                'activities_completed' => $completedActivities,
                'days_total' => $programme->total_training_days,
                'days_completed' => $days->where('is_complete', true)->count(),
                'phases_total' => $phases->count(),
            ],
        ]);
    }

    public function myActivity(Request $request, ProgrammeActivity $activity)
    {
        $trainee = $this->traineeFor($request);

        $enrollment = TraineeEnrollment::where('trainee_id', $trainee->id)
            ->whereIn('status', ['enrolled', 'ongoing', 'completed', 'pending_review'])
            ->with([
                'programme.phases.activities.schedules',
                'programme.phases.activities.processOwner:id,name',
                'activityProgress',
            ])
            ->latest()
            ->first();

        abort_unless($enrollment, 404, 'No enrolment found.');
        $this->authorizeTraineeActivity($activity, $enrollment);

        $activity->load([
            'schedules',
            'phase',
            'processOwner:id,name',
            'materials' => fn ($query) => $query->where('status', 'published'),
            'assessments' => fn ($query) => $query->where('is_published', true),
            'competencies',
        ]);

        $progress = TraineeActivityProgress::firstOrCreate(
            ['enrollment_id' => $enrollment->id, 'activity_id' => $activity->id],
            ['status' => 'not_started', 'checklist' => []]
        );

        $checklist = collect($progress->checklist ?? []);
        $steps = collect($activity->activity_steps ?? [])->values()->map(function ($step, $index) use ($checklist) {
            $title = is_array($step) ? ($step['title'] ?? null) : null;
            $description = is_array($step) ? ($step['description'] ?? null) : null;

            return [
                'index' => $index,
                'title' => $title ?? (is_string($step) && $step !== '' ? $step : 'Step ' . ($index + 1)),
                'description' => $description,
                'completed' => (bool) ($checklist[$index] ?? false),
            ];
        })->values()->all();

        $assessmentIds = $activity->assessments->pluck('id');
        $attempts = AssessmentAttempt::where('enrollment_id', $enrollment->id)
            ->whereIn('assessment_id', $assessmentIds)
            ->orderByDesc('attempt_number')
            ->get()
            ->map(fn ($attempt) => [
                'id' => $attempt->id,
                'assessment_id' => $attempt->assessment_id,
                'status' => $attempt->status,
                'score' => $attempt->score,
                'attempt_number' => $attempt->attempt_number,
                'started_at' => $attempt->started_at,
                'submitted_at' => $attempt->submitted_at,
            ])
            ->values()
            ->all();

        $modules = $this->getScheduledActivities($enrollment);
        $position = $modules->search(fn ($module) => $module->id === $activity->id);
        $schedule = $activity->schedules->sortBy('training_day')->first();
        $trainingDay = $schedule?->training_day;
        $startDate = $this->enrollmentStartDate($enrollment);

        return response()->json([
            'activity' => [
                'id' => $activity->id,
                'code' => $activity->code,
                'title' => $activity->title,
                'description' => $activity->description,
                'learning_objectives' => $activity->learning_objectives ?? [],
                'activity_type' => $activity->activity_type,
                'location' => $activity->location,
                'verification_method' => $activity->verification_method,
                'resource_link' => $activity->resource_link,
                'due_date' => $trainingDay
                    ? $startDate->copy()->addDays($trainingDay - 1)->toDateString()
                    : null,
                'estimated_minutes' => $activity->estimated_minutes,
                'duration_hours' => $activity->duration_hours,
                'remarks' => $activity->remarks,
                'phase_id' => $activity->phase_id,
                'materials' => $activity->materials->map(fn ($material) => [
                    'id' => $material->id,
                    'title' => $material->title,
                    'original_filename' => $material->original_filename,
                    'mime_type' => $material->mime_type,
                    'document_type' => $material->document_type,
                    'external_url' => $material->external_url,
                    'has_file' => (bool) $material->file_path,
                ])->values()->all(),
                'competencies' => $activity->competencies->map(fn ($competency) => [
                    'id' => $competency->id,
                    'code' => $competency->code,
                    'name' => $competency->name,
                ])->values()->all(),
                'assessments' => $activity->assessments->map(fn ($assessment) => [
                    'id' => $assessment->id,
                    'title' => $assessment->title,
                    'assessment_type' => $assessment->assessment_type,
                    'passing_score' => $assessment->passing_score,
                    'total_points' => $assessment->total_points,
                ])->values()->all(),
            ],
            'assignment' => $this->formatAssignment($progress),
            'steps' => $steps,
            'attempts' => $attempts,
            'programme' => [
                'day' => $trainingDay ?? $this->getCurrentDay($modules, $enrollment->activityProgress->keyBy('activity_id')),
                'days_total' => $enrollment->programme->total_training_days,
                'phase_number' => $activity->phase?->phase_number,
                'phase_name' => $activity->phase?->display_name,
                'process_owner' => $activity->processOwner?->name,
            ],
            'next_activity_id' => $position !== false ? $modules->get($position + 1)?->id : null,
            'previous_activity_id' => $position !== false && $position > 0 ? $modules->get($position - 1)?->id : null,
        ]);
    }

    public function updateMyActivity(Request $request, ProgrammeActivity $activity, AuditLogger $audit)
    {
        $trainee = $this->traineeFor($request);

        $enrollment = TraineeEnrollment::where('trainee_id', $trainee->id)
            ->whereIn('status', ['enrolled', 'ongoing', 'completed', 'pending_review'])
            ->with([
                'programme.phases.activities.schedules',
                'programme.phases.activities.processOwner:id,name',
                'activityProgress',
            ])
            ->latest()
            ->first();

        abort_unless($enrollment, 404, 'No enrolment found.');
        $this->authorizeTraineeActivity($activity, $enrollment);

        $data = $request->validate([
            'checklist' => ['sometimes', 'array'],
            'checklist.*' => ['boolean'],
            'complete' => ['sometimes', 'boolean'],
            'remarks' => ['nullable', 'string', 'max:5000'],
        ]);

        $progress = TraineeActivityProgress::firstOrCreate(
            ['enrollment_id' => $enrollment->id, 'activity_id' => $activity->id],
            ['status' => 'not_started', 'checklist' => []]
        );

        abort_if($progress->status === 'completed', 409, 'This activity has already been completed.');

        if (array_key_exists('checklist', $data)) {
            $allowed = count($activity->activity_steps ?? []);
            $progress->checklist = collect($data['checklist'])
                ->take($allowed)
                ->map(fn ($value) => (bool) $value)
                ->values()
                ->all();
        }

        if (array_key_exists('remarks', $data)) {
            $progress->remarks = $data['remarks'];
        }

        $steps = $activity->activity_steps ?? [];
        $checklist = $progress->checklist ?? [];
        $allChecked = count($steps) > 0
            && count($checklist) >= count($steps)
            && count(array_filter($checklist)) === count($steps);
        $shouldComplete = (bool) ($data['complete'] ?? false) || $allChecked;

        if ($shouldComplete) {
            $progress->status = 'completed';
            $progress->completed_at = now();
            $progress->completed_by = $request->user()->id;
            $progress->checklist = array_fill(0, count($steps), true);
        } elseif ($progress->status === 'not_started') {
            $progress->status = 'in_progress';
            $progress->started_at = now();
        }

        $progress->save();

        if ($shouldComplete) {
            $enrollment->unsetRelation('activityProgress');
            $enrollment->load('activityProgress');
            $this->advancePhase($enrollment, $activity->phase_id);

            app(StaffNotifier::class)->notifyStaff(
                'Training activity completed',
                "{$request->user()->displayName()} completed activity {$activity->code} – {$activity->title} on " . now()->format('M j, Y') . ".",
                '/monitor',
                'training'
            );
        }

        $audit->record(
            $request,
            'progress.activity_updated',
            'TraineeActivityProgress',
            $progress->id,
            $progress->status === 'completed' ? 'Activity completed.' : 'Progress updated.'
        );

        return response()->json([
            'assignment' => $this->formatAssignment($progress),
            'message' => $progress->status === 'completed' ? 'Activity completed.' : 'Progress saved.',
        ]);
    }

    private function authorizeTraineeActivity(ProgrammeActivity $activity, TraineeEnrollment $enrollment): void
    {
        abort_unless(
            $activity->programme_id === $enrollment->programme_id,
            403,
            'This activity is not part of your onboarding programme.'
        );
        abort_unless(
            $activity->is_active && $activity->phase?->is_active,
            404,
            'Activity not found.'
        );
    }

    private function formatAssignment(TraineeActivityProgress $progress): array
    {
        return [
            'id' => $progress->id,
            'status' => $progress->status,
            'checklist' => $progress->checklist ?? [],
            'started_at' => $progress->started_at,
            'completed_at' => $progress->completed_at,
            'remarks' => $progress->remarks,
        ];
    }

    private function enrollmentStartDate(TraineeEnrollment $enrollment): \Carbon\Carbon
    {
        $start = $enrollment->started_at ?? $enrollment->enrolled_at ?? $enrollment->created_at ?? now();

        return \Carbon\Carbon::parse($start)->startOfDay();
    }

    private function getScheduledActivities(TraineeEnrollment $enrollment)
    {
        return $enrollment->programme->activities()
            ->where('is_active', true)
            ->with(['schedules', 'phase', 'processOwner:id,name', 'materials' => fn ($q) => $q->where('status', 'published')])
            ->get()
            ->sortBy([['schedules.0.training_day', 'asc'], ['sort_order', 'asc']])
            ->values();
    }

    private function getCurrentDay($modules, $assignments): int
    {
        $module = $modules->first(fn ($m) => ($assignments[$m->id]->status ?? 'not_started') !== 'completed');
        return (int) ($module?->schedules[0]->training_day ?? 13);
    }

    private function formatModule($module, $assignments): array
    {
        $assignment = $assignments[$module->id] ?? null;
        $schedule = $module->schedules[0] ?? null;

        return [
            'id' => $module->id,
            'code' => $module->code,
            'title' => $module->title,
            'training_day' => $schedule?->training_day,
            'activity_type' => $module->activity_type,
            'status' => $assignment?->status ?? 'not_started',
            'phase' => $module->phase?->display_name,
            'process_owner' => $module->processOwner?->only(['id', 'name']),
            'due_date' => $schedule?->training_day ? now()->addDays($schedule->training_day - 1)->toDateString() : null,
        ];
    }

    private function getCohortInfo(TraineeEnrollment $enrollment, int $day): array
    {
        return [
            'programme' => $enrollment->programme->name,
            'version' => $enrollment->programme->code,
            'mentor' => $enrollment->trainer?->name ?? $enrollment->supervisor?->name,
            'supervisor' => $enrollment->supervisor?->name,
            'phase' => $this->resolveCurrentPhase($enrollment)?->display_name,
            'day' => $day,
            'days_total' => $enrollment->programme->total_training_days,
            'week' => (int) ceil($day / 5),
            'weeks_total' => ceil($enrollment->programme->total_training_days / 5),
            'started_at' => $enrollment->started_at,
        ];
    }

    private function enrollmentSummary(TraineeEnrollment $enrollment): array
    {
        return [
            'id' => $enrollment->id,
            'enrollment_number' => $enrollment->enrollment_number,
            'status' => $enrollment->status,
            'enrolled_at' => $enrollment->enrolled_at,
            'started_at' => $enrollment->started_at,
            'completed_at' => $enrollment->completed_at,
            'programme' => $enrollment->programme ? [
                'id' => $enrollment->programme->id,
                'code' => $enrollment->programme->code,
                'name' => $enrollment->programme->name,
                'description' => $enrollment->programme->description,
                'total_training_days' => $enrollment->programme->total_training_days,
            ] : null,
        ];
    }

    // ==================== START ONBOARDING & SCHEDULE ====================

    public function startOnboarding(Request $request, AuditLogger $audit)
    {
        $trainee = $this->traineeFor($request);

        // Find admitted trainee with no active enrollment
        $admissionQuery = TraineeAdmission::where('trainee_id', $trainee->id)
            ->where('status', 'admitted')
            ->with('programme.phases.activities.schedules')
            ->latest();

        if ($request->filled('programme_id')) {
            $admissionQuery->where('programme_id', $request->integer('programme_id'));
        }

        $admission = $admissionQuery->first();

        abort_unless($admission, 404, 'No admission found. Please contact your supervisor.');

        // Check if already enrolled
        $existingEnrollment = TraineeEnrollment::where('admission_id', $admission->id)
            ->whereIn('status', ['enrolled', 'ongoing'])
            ->first();

        if ($existingEnrollment) {
            return response()->json([
                'message' => 'Onboarding already started.',
                'enrollment' => $existingEnrollment->load('programme'),
                'schedule' => $this->calculateSchedule($existingEnrollment),
            ]);
        }

        $startDate = $request->input('start_date') ? \Carbon\Carbon::parse($request->input('start_date')) : now()->startOfDay();

        $enrollment = DB::transaction(function () use ($admission, $startDate, $request, $audit) {
            $existing = $admission->enrollment;
            $enrollment = $this->openEnrollment(
                $admission,
                $startDate,
                $existing?->assigned_trainer_id,
                $existing?->assigned_supervisor_id
            );

            $audit->record($request, 'onboarding.started', 'TraineeEnrollment', $enrollment->id, 'Trainee started onboarding.');

            return $enrollment;
        });

        return response()->json([
            'message' => 'Onboarding started successfully.',
            'enrollment' => $enrollment->load('programme'),
            'schedule' => $this->calculateSchedule($enrollment->fresh()),
        ], 201);
    }

    public function mySchedule(Request $request)
    {
        $trainee = $this->traineeFor($request);

        $enrollment = TraineeEnrollment::where('trainee_id', $trainee->id)
            ->whereIn('status', ['enrolled', 'ongoing', 'completed', 'pending_review'])
            ->with([
                'programme.phases.activities.schedules',
                'programme.phases.activities.materials',
                'activityProgress',
                'phaseProgress',
                'dailyJournals',
            ])
            ->latest()
            ->first();

        abort_unless($enrollment, 404, 'No enrolment found.');

        return response()->json([
            'enrollment' => $this->enrollmentSummary($enrollment),
            'schedule' => $this->calculateSchedule($enrollment),
        ]);
    }

    private function calculateSchedule(TraineeEnrollment $enrollment): array
    {
        $programme = $enrollment->programme;
        $scheduleStart = $enrollment->started_at ?? $enrollment->enrolled_at ?? $enrollment->created_at ?? now();
        $startDate = \Carbon\Carbon::parse($scheduleStart)->startOfDay();
        $totalDays = $programme->total_training_days;
        $activities = $this->getScheduledActivities($enrollment);
        $assignments = $enrollment->activityProgress->keyBy('activity_id');
        $phaseProgress = $enrollment->phaseProgress->keyBy('phase_id');
        $journals = $enrollment->dailyJournals->keyBy('training_day');

        // Get holidays/non-training days from settings or a separate table
        $holidays = $this->getHolidays($startDate, $startDate->copy()->addDays($totalDays * 2));

        $schedule = [];
        $currentDay = 1;
        $date = $startDate->copy();

        // Calculate expected completion date accounting for non-training days
        $expectedCompletionDate = $this->calculateExpectedCompletionDate($startDate, $totalDays) ?? $startDate->copy();

        while ($currentDay <= $totalDays) {
            // Skip non-training days
            while ($this->isNonTrainingDay($date, $holidays)) {
                $date->addDay();
            }

            $dayActivities = $activities->where('schedules.0.training_day', $currentDay)->values();
            $dayModules = $dayActivities->map(function ($activity) use ($assignments, $journals, $currentDay, $enrollment, $date) {
                $assignment = $assignments->get($activity->id);
                $journal = $journals->get($currentDay);
                $schedule = $activity->schedules->first();

                $status = $assignment?->status ?? 'not_started';
                $isLocked = $this->isDayLocked($enrollment, $currentDay, $assignments);
                $isOverdue = $date->isPast() && $status !== 'completed' && $activity->is_required;

                return [
                    'id' => $activity->id,
                    'code' => $activity->code,
                    'title' => $activity->title,
                    'description' => $activity->description,
                    'duration_hours' => $activity->duration_hours,
                    'activity_type' => $activity->activity_type,
                    'location' => $activity->location,
                    'resource_link' => $activity->resource_link,
                    'status' => $status,
                    'completion_percent' => $assignment?->completion_percent ?? 0,
                    'is_required' => $activity->is_required,
                    'is_locked' => $isLocked,
                    'is_overdue' => $isOverdue,
                    'completed_at' => $assignment?->completed_at,
                    'materials' => $activity->materials->map(fn ($m) => [
                        'id' => $m->id,
                        'title' => $m->title,
                        'document_type' => $m->document_type,
                        'status' => $m->status,
                    ])->values(),
                    'phase' => $activity->phase?->display_name,
                ];
            })->values();

            $completedRequired = $dayModules->where('is_required', true)->where('status', 'completed')->count();
            $totalRequired = $dayModules->where('is_required', true)->count();
            $dayComplete = $totalRequired > 0 && $completedRequired === $totalRequired;
            $dayOverdue = $date->isPast() && ! $dayComplete;

            $journalEntry = $journals->get($currentDay);
            $journalStatus = $journalEntry?->status ?? 'not_started';
            $journalRequired = true; // Daily journal is always required
            $journalComplete = in_array($journalStatus, ['submitted', 'reviewed']);
            $journalOverdue = $date->isPast() && ! $journalComplete;

            $schedule[] = [
                'day' => $currentDay,
                'date' => $date->toDateString(),
                'day_name' => $date->format('l'),
                'is_training_day' => ! $this->isNonTrainingDay($date, $holidays),
                'activities' => $dayModules,
                'activities_total' => $dayModules->count(),
                'activities_completed' => $dayModules->where('status', 'completed')->count(),
                'required_completed' => $completedRequired,
                'required_total' => $totalRequired,
                'is_complete' => $dayComplete,
                'is_current' => $currentDay === $this->getCurrentDay($activities, $assignments),
                'is_locked' => $this->isDayLocked($enrollment, $currentDay, $assignments),
                'is_overdue' => $dayOverdue,
                'journal' => [
                    'status' => $journalStatus,
                    'is_required' => $journalRequired,
                    'is_complete' => $journalComplete,
                    'is_overdue' => $journalOverdue,
                    'submitted_at' => $journalEntry?->submitted_at,
                ],
            ];

            $currentDay++;
            $date->addDay();
        }

        // Current phase info — derive from phase progress so historical
        // enrolments with a stale current_phase_id still show the real phase.
        $currentPhase = $this->resolveCurrentPhase($enrollment);
        $currentPhaseProgress = $phaseProgress->get($currentPhase?->id);

        return [
            'programme' => [
                'id' => $programme->id,
                'name' => $programme->name,
                'code' => $programme->code,
                'total_training_days' => $totalDays,
            ],
            'enrollment' => [
                'id' => $enrollment->id,
                'enrollment_number' => $enrollment->enrollment_number,
                'status' => $enrollment->status,
                'started_at' => $enrollment->started_at ?? $enrollment->enrolled_at,
                'expected_completion_date' => $expectedCompletionDate->toDateString(),
                'original_expected_completion_date' => $startDate
                    ? $startDate->copy()->addDays($totalDays - 1)->toDateString()
                    : null,
            ],
            'current_day' => $this->getCurrentDay($activities, $assignments),
            'current_phase' => $currentPhase ? [
                'id' => $currentPhase->id,
                'phase_number' => $currentPhase->phase_number,
                'name' => $currentPhase->display_name,
                'progress_status' => $currentPhaseProgress?->status ?? 'not_started',
            ] : null,
            'schedule' => $schedule,
            'summary' => [
                'total_days' => $totalDays,
                'days_completed' => collect($schedule)->where('is_complete', true)->count(),
                'days_overdue' => collect($schedule)->where('is_overdue', true)->count(),
                'overall_progress' => $this->calculateOverallProgress($enrollment),
            ],
        ];
    }

    private function calculateExpectedCompletionDate($startDate, int $totalDays): ?\Carbon\Carbon
    {
        if (! $startDate || $totalDays < 1) {
            return null;
        }

        $start = \Carbon\Carbon::parse($startDate)->startOfDay();
        $holidays = $this->getHolidays($start, $start->copy()->addDays($totalDays * 3));
        $date = $start->copy();
        $trainingDaysCounted = 0;

        while ($trainingDaysCounted < $totalDays) {
            if (! $this->isNonTrainingDay($date, $holidays)) {
                $trainingDaysCounted++;
            }
            if ($trainingDaysCounted < $totalDays) {
                $date->addDay();
            }
        }

        return $date;
    }

    private function isNonTrainingDay(\Carbon\Carbon $date, array $holidays): bool
    {
        // Weekend check (Saturday = 6, Sunday = 0 in Carbon)
        if ($date->isWeekend()) {
            return true;
        }

        // Holiday check
        $dateString = $date->toDateString();
        return in_array($dateString, $holidays);
    }

    private function getHolidays(\Carbon\Carbon $start, \Carbon\Carbon $end): array
    {
        // Get from settings table or a holidays table
        // For now, return empty - can be extended
        $holidaySettings = \App\Models\Setting::where('key', 'non_training_days')
            ->where('group', 'onboarding')
            ->first();

        if ($holidaySettings && is_array($holidaySettings->value)) {
            return array_filter($holidaySettings->value, function ($d) use ($start, $end) {
                $dt = \Carbon\Carbon::parse($d);
                return $dt->between($start, $end);
            });
        }

        return [];
    }

    private function isDayLocked(TraineeEnrollment $enrollment, int $dayNumber, $assignments): bool
    {
        if ($dayNumber === 1) return false;

        $previousDay = $dayNumber - 1;
        $previousDayActivities = $enrollment->programme->activities()
            ->where('is_active', true)
            ->whereHas('schedules', fn ($q) => $q->where('training_day', $previousDay))
            ->where('is_required', true)
            ->get();

        // If no required activities on previous day, check further back
        if ($previousDayActivities->isEmpty()) {
            return $this->isDayLocked($enrollment, $previousDay, $assignments);
        }

        return $previousDayActivities->contains(function ($activity) use ($assignments) {
            return ($assignments[$activity->id]->status ?? 'not_started') !== 'completed';
        });
    }

    private function calculateOverallProgress(TraineeEnrollment $enrollment): float
    {
        $activities = $this->getScheduledActivities($enrollment)->where('is_required', true);
        if ($activities->isEmpty()) return 0;

        $assignments = $enrollment->activityProgress->keyBy('activity_id');
        $completed = $activities->filter(fn ($a) => ($assignments[$a->id]->status ?? 'not_started') === 'completed')->count();

        return round(($completed / $activities->count()) * 100, 1);
    }

    // ==================== SUPERVISOR MONITORING ====================

    public function monitorProgress(Request $request)
    {
        $user = $request->user();
        abort_unless($user->can('trainees.view'), 403);

        $query = TraineeEnrollment::query()
            ->with([
                'trainee:id,user_id,trainee_number,first_name,last_name',
                'trainee.user:id,name,email',
                'programme:id,code,name,total_training_days',
                'programme.phases:id,programme_id,phase_number,name,name_source,custom_name,sort_order,is_active',
                'currentPhase:id,programme_id,phase_number,name,name_source,custom_name',
                'trainer:id,name',
                'supervisor:id,name',
                'activityProgress.activity:id,is_required,is_active',
                'phaseProgress.phase:id,programme_id,phase_number,name,name_source,custom_name',
                'dailyJournals',
            ])
            ->when($request->filled('programme_id'), fn ($q) => $q->where('programme_id', $request->programme_id))
            ->when($request->filled('supervisor_id'), fn ($q) => $q->where('assigned_supervisor_id', $request->supervisor_id))
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->status))
            ->when($request->filled('search'), function ($q) use ($request) {
                $s = $request->search;
                $q->where(function ($search) use ($s) {
                    $search->whereHas('trainee.user', fn ($u) => $u->whereLike('name', "%{$s}%", caseSensitive: false)
                        ->orWhereLike('email', "%{$s}%", caseSensitive: false))
                        ->orWhereHas('trainee', fn ($t) => $t->whereLike('trainee_number', "%{$s}%", caseSensitive: false));
                });
            });

        $paginator = $query->orderByDesc('started_at')->paginate(20);

        $paginator->getCollection()->transform(function ($enrollment) {
            $programme = $enrollment->programme;
            $programmeDays = $programme?->total_training_days ?? 13;
            $activities = $enrollment->activityProgress;
            $totalRequired = $programme
                ? $programme->activities()->where('is_active', true)->where('is_required', true)->count()
                : 0;
            $completedRequired = $activities->filter(
                fn ($progress) => $progress->status === 'completed'
                    && $progress->activity
                    && ! $progress->activity->trashed()
                    && $progress->activity->is_required
                    && $progress->activity->is_active
            )->count();

            $journals = $enrollment->dailyJournals;
            $journalsSubmitted = $journals->whereIn('status', ['submitted', 'reviewed'])->count();

            $startDate = $enrollment->started_at ?? $enrollment->enrolled_at ?? $enrollment->created_at;
            $expectedCompletion = $this->calculateExpectedCompletionDate($startDate, $programmeDays);
            $isOverdue = $expectedCompletion?->isPast()
                && ! in_array($enrollment->status, ['completed', 'withdrawn', 'transferred', 'suspended', 'on_hold'], true);

            $currentDay = $this->getCurrentDayFromEnrollment($enrollment);
            $currentPhase = $this->resolveCurrentPhase($enrollment);

            return [
                'id' => $enrollment->id,
                'enrollment_number' => $enrollment->enrollment_number,
                'trainee' => [
                    'id' => $enrollment->trainee?->id,
                    'name' => $enrollment->trainee?->user?->name,
                    'trainee_number' => $enrollment->trainee?->trainee_number,
                    'email' => $enrollment->trainee?->user?->email,
                ],
                'programme' => $programme?->only(['id', 'code', 'name']),
                'trainer' => $enrollment->trainer?->only(['id', 'name']),
                'supervisor' => $enrollment->supervisor?->only(['id', 'name']),
                'status' => $enrollment->status,
                'started_at' => $enrollment->started_at,
                'expected_completion_date' => $expectedCompletion?->toDateString(),
                'current_day' => $currentDay,
                'days_total' => $programmeDays,
                'progress_percent' => $totalRequired > 0 ? round(($completedRequired / $totalRequired) * 100, 1) : 0,
                'activities_completed' => $completedRequired,
                'activities_total' => $totalRequired,
                'journals_submitted' => $journalsSubmitted,
                'journals_total' => $programmeDays,
                'is_overdue' => (bool) $isOverdue,
                'current_phase' => $currentPhase?->display_name,
            ];
        });

        return $paginator;
    }

    public function traineeDetail(TraineeEnrollment $enrollment, Request $request)
    {
        $user = $request->user();
        abort_unless($user->can('trainees.view'), 403);

        $enrollment->load([
            'trainee.user',
            'programme.phases.activities.schedules',
            'programme.phases.activities.materials',
            'programme.phases.activities.processOwner:id,name',
            'currentPhase',
            'trainer:id,name',
            'supervisor:id,name',
            'activityProgress.activity',
            'phaseProgress.phase',
            'dailyJournals',
            'assessmentAttempts.assessment',
            'competencyEvaluations.competency',
        ]);

        return response()->json([
            'enrollment' => $enrollment,
            'schedule' => $this->calculateSchedule($enrollment),
            'progress' => app(ProgressCalculator::class)->forEnrollment($enrollment),
        ]);
    }

    public function adjustSchedule(Request $request, TraineeEnrollment $enrollment, AuditLogger $audit)
    {
        $user = $request->user();
        abort_unless($user->can('trainees.update'), 403);

        $data = $request->validate([
            'day' => ['required', 'integer', 'min:1'],
            'action' => ['required', 'in:add_off_day,remove_off_day,shift'],
            'new_date' => ['sometimes', 'required', 'date'],
            'reason' => ['required', 'string', 'max:500'],
        ]);

        // Store schedule adjustments in a separate table or settings
        // For now, log the adjustment
        $audit->record($request, 'schedule.adjusted', 'TraineeEnrollment', $enrollment->id,
            "Schedule adjustment for day {$data['day']}: {$data['action']}. Reason: {$data['reason']}");

        return response()->json([
            'message' => 'Schedule adjustment recorded.',
            'schedule' => $this->calculateSchedule($enrollment->fresh()),
        ]);
    }

    // ==================== LEARNING MATERIALS ====================

    public function activityMaterials(ProgrammeActivity $activity)
    {
        $materials = TrainingMaterial::where('programme_activity_id', $activity->id)
            ->where('status', 'published')
            ->orderByDesc('created_at')
            ->get();

        return response()->json(['materials' => $materials]);
    }

    public function storeActivityMaterial(Request $request, ProgrammeActivity $activity, AuditLogger $audit)
    {
        if (isset($_FILES['file']) && is_array($_FILES['file']) && in_array($_FILES['file']['error'] ?? UPLOAD_ERR_OK, [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true)) {
            $limit = ini_get('upload_max_filesize') ?: 'server limit';
            throw \Illuminate\Validation\ValidationException::withMessages([
                'file' => ["The file exceeds the server upload limit ({$limit}). Please upload a smaller file or increase PHP's upload_max_filesize."],
            ]);
        }

        $data = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'document_type' => ['required', 'in:pdf,doc,docx,ppt,pptx,xls,xlsx,url,guide'],
            'file' => $request->input('document_type') === 'url' ? ['nullable'] : ['required', 'file', 'max:20480', 'mimes:pdf,doc,docx,ppt,pptx,xls,xlsx,png,jpg,jpeg,webp,mp4,txt'],
            'external_url' => $request->input('document_type') === 'url' ? ['required', 'url', 'max:500'] : ['nullable', 'url', 'max:500'],
        ]);

        $material = DB::transaction(function () use ($data, $activity, $request, $audit) {
            $fileData = [];
            if ($request->hasFile('file')) {
                $file = $request->file('file');
                $path = $file->store("programme-materials/{$activity->programme_id}/activities/{$activity->id}", 'local');
                if ($path === false) {
                    throw new \RuntimeException('Failed to store the uploaded file.');
                }
                $fileData = [
                    'file_path' => $path,
                    'original_filename' => $file->getClientOriginalName(),
                    'mime_type' => $file->getClientMimeType() ?: $file->getMimeType(),
                    'file_size' => $file->getSize(),
                ];
            }

            $material = TrainingMaterial::create([
                'programme_id' => $activity->programme_id,
                'programme_phase_id' => $activity->phase_id,
                'programme_activity_id' => $activity->id,
                'title' => $data['title'],
                'description' => $data['description'] ?? null,
                'document_type' => $data['document_type'],
                'status' => 'published',
                'external_url' => $data['external_url'] ?? null,
                'uploaded_by' => $request->user()->id,
                ...$fileData,
            ]);

            $audit->record($request, 'material.uploaded', 'TrainingMaterial', $material->id, 'Learning material uploaded for activity.');

            return $material;
        });

        return response()->json(['message' => 'Material uploaded.', 'material' => $material], 201);
    }

    public function updateActivityMaterial(Request $request, TrainingMaterial $material, AuditLogger $audit)
    {
        $data = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'document_type' => ['sometimes', 'in:pdf,doc,docx,ppt,pptx,xls,xlsx,url,guide'],
            'file' => ['nullable', 'file', 'max:20480'],
            'external_url' => ['nullable', 'url', 'max:500'],
        ]);

        if ($request->hasFile('file')) {
            if ($material->file_path) {
                \Illuminate\Support\Facades\Storage::disk('local')->delete($material->file_path);
            }
            $file = $request->file('file');
            $path = $file->store("programme-materials/{$material->programme_id}/activities/{$material->programme_activity_id}", 'local');
            $material->file_path = $path;
            $material->original_filename = $file->getClientOriginalName();
            $material->mime_type = $file->getClientMimeType();
            $material->file_size = $file->getSize();
        }

        $material->update(array_filter($data));
        $audit->record($request, 'material.updated', 'TrainingMaterial', $material->id, 'Learning material updated.');

        return response()->json(['message' => 'Material updated.', 'material' => $material->fresh()]);
    }

    public function destroyActivityMaterial(TrainingMaterial $material, AuditLogger $audit)
    {
        if ($material->file_path) {
            \Illuminate\Support\Facades\Storage::disk('local')->delete($material->file_path);
        }
        $material->delete();
        $audit->record(request(), 'material.deleted', 'TrainingMaterial', $material->id, 'Learning material deleted.');

        return response()->json(['message' => 'Material deleted.']);
    }

    /**
     * Determine the trainee's current phase from phase progress records,
     * falling back to the stored current_phase_id if no progress exists.
     */
    private function resolveCurrentPhase(TraineeEnrollment $enrollment): ?ProgrammePhase
    {
        $phases = $enrollment->programme
            ? ($enrollment->relationLoaded('programme') && $enrollment->programme->relationLoaded('phases')
                ? $enrollment->programme->phases
                : $enrollment->programme->phases()->get())
            : collect();

        if ($phases->isEmpty()) {
            return $enrollment->currentPhase;
        }

        $progressByPhase = $enrollment->relationLoaded('phaseProgress')
            ? $enrollment->phaseProgress->keyBy('phase_id')
            : $enrollment->phaseProgress()->get()->keyBy('phase_id');

        if ($progressByPhase->isEmpty()) {
            return $enrollment->currentPhase ?? $phases->first();
        }

        $incomplete = $phases->first(function ($phase) use ($progressByPhase) {
            $status = $progressByPhase->get($phase->id)?->status ?? 'not_started';
            return ! in_array($status, ['completed', 'approved'], true);
        });

        return $incomplete ?? $phases->last();
    }

    // Helper to get current day from enrollment data
    private function getCurrentDayFromEnrollment(TraineeEnrollment $enrollment): int
    {
        if (! $enrollment->programme) {
            return 1;
        }

        $activities = $enrollment->programme->activities()
            ->where('is_active', true)
            ->with('schedules')
            ->get()
            ->sortBy([['schedules.0.training_day', 'asc'], ['sort_order', 'asc']])
            ->values();

        $assignments = $enrollment->activityProgress->keyBy('activity_id');

        $module = $activities->first(fn ($m) => ($assignments[$m->id]->status ?? 'not_started') !== 'completed');
        return (int) ($module?->schedules[0]->training_day ?? $enrollment->programme->total_training_days ?? 13);
    }
}