<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class TraineeEnrollment extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'enrollment_number',
        'admission_id',
        'trainee_id',
        'programme_id',
        'current_phase_id',
        'assigned_trainer_id',
        'assigned_supervisor_id',
        'status',
        'enrolled_at',
        'started_at',
        'completed_at',
        'submitted_for_review_at',
        'final_approved_at',
        'final_approved_by',
        'remarks',
    ];

    protected function casts(): array
    {
        return [
            'enrolled_at' => 'date',
            'started_at' => 'date',
            'completed_at' => 'date',
            'submitted_for_review_at' => 'datetime',
            'final_approved_at' => 'datetime',
        ];
    }

    public function admission(): BelongsTo
    {
        return $this->belongsTo(TraineeAdmission::class, 'admission_id');
    }

    public function trainee(): BelongsTo
    {
        return $this->belongsTo(Trainee::class);
    }

    public function programme(): BelongsTo
    {
        return $this->belongsTo(Programme::class)->withTrashed();
    }

    public function currentPhase(): BelongsTo
    {
        return $this->belongsTo(ProgrammePhase::class, 'current_phase_id')->withTrashed();
    }

    public function trainer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_trainer_id');
    }

    public function supervisor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_supervisor_id');
    }

    public function finalApprover(): BelongsTo
    {
        return $this->belongsTo(User::class, 'final_approved_by');
    }

    public function activityProgress(): HasMany
    {
        return $this->hasMany(TraineeActivityProgress::class, 'enrollment_id');
    }

    public function phaseProgress(): HasMany
    {
        return $this->hasMany(TraineePhaseProgress::class, 'enrollment_id');
    }

    public function dailyJournals(): HasMany
    {
        return $this->hasMany(DailyJournal::class, 'enrollment_id');
    }

    public function attendances(): HasMany
    {
        return $this->hasMany(SessionAttendance::class, 'enrollment_id');
    }

    public function assessmentAttempts(): HasMany
    {
        return $this->hasMany(AssessmentAttempt::class, 'enrollment_id');
    }

    public function competencyEvaluations(): HasMany
    {
        return $this->hasMany(CompetencyEvaluation::class, 'enrollment_id');
    }

    public function isOngoing(): bool
    {
        return in_array($this->status, ['enrolled', 'ongoing'], true);
    }

    public function isCompleted(): bool
    {
        return $this->status === 'completed';
    }

    public function getProgressPercentAttribute(): float
    {
        $total = $this->activityProgress()->count();
        if ($total === 0) return 0;
        $completed = $this->activityProgress()->where('status', 'completed')->count();
        return round(($completed / $total) * 100, 1);
    }

    public function getCurrentDayAttribute(): int
    {
        $nextActivity = $this->activityProgress()
            ->where('status', '!=', 'completed')
            ->join('programme_activities', 'programme_activities.id', '=', 'trainee_activity_progress.activity_id')
            ->join('programme_activity_schedules', 'programme_activity_schedules.activity_id', '=', 'programme_activities.id')
            ->select('programme_activity_schedules.training_day')
            ->orderBy('programme_activity_schedules.training_day')
            ->first();

        return $nextActivity?->training_day ?? 13;
    }
}