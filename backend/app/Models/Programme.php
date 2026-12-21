<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Programme extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'code',
        'name',
        'description',
        'objectives',
        'target_participants',
        'total_training_days',
        'start_date',
        'end_date',
        'status',
        'is_active',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'start_date' => 'date',
            'end_date' => 'date',
            'is_active' => 'boolean',
            'total_training_days' => 'integer',
        ];
    }

    public function phases(): HasMany
    {
        return $this->hasMany(ProgrammePhase::class)->orderBy('sort_order');
    }

    public function activities(): HasMany
    {
        return $this->hasMany(ProgrammeActivity::class)->orderBy('sort_order');
    }

    public function schedules(): HasMany
    {
        return $this->hasMany(ProgrammeActivitySchedule::class)->orderBy('training_day')->orderBy('sort_order');
    }

    public function admissions(): HasMany
    {
        return $this->hasMany(TraineeAdmission::class);
    }

    public function enrollments(): HasMany
    {
        return $this->hasMany(TraineeEnrollment::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function getTotalDurationHoursAttribute(): ?float
    {
        $durations = $this->activities()->whereNotNull('duration_hours')->sum('duration_hours');
        return $durations > 0 ? $durations : null;
    }
}