<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ProgrammeActivity extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'programme_id',
        'phase_id',
        'code',
        'title',
        'description',
        'remarks',
        'learning_objectives',
        'activity_steps',
        'activity_type',
        'location',
        'verification_method',
        'resource_link',
        'duration_hours',
        'process_owner_id',
        'estimated_minutes',
        'sort_order',
        'is_required',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'learning_objectives' => 'array',
            'activity_steps' => 'array',
            'duration_hours' => 'decimal:2',
            'is_required' => 'boolean',
            'is_active' => 'boolean',
            'sort_order' => 'integer',
        ];
    }

    public function programme(): BelongsTo
    {
        return $this->belongsTo(Programme::class);
    }

    public function phase(): BelongsTo
    {
        return $this->belongsTo(ProgrammePhase::class);
    }

    public function schedules(): HasMany
    {
        return $this->hasMany(ProgrammeActivitySchedule::class, 'activity_id')->orderBy('training_day')->orderBy('sort_order');
    }

    public function processOwner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'process_owner_id');
    }

    public function materials(): HasMany
    {
        return $this->hasMany(TrainingMaterial::class, 'programme_activity_id');
    }

    public function sessions(): HasMany
    {
        return $this->hasMany(TrainingSession::class, 'programme_activity_id');
    }

    public function assessments(): HasMany
    {
        return $this->hasMany(Assessment::class, 'programme_activity_id');
    }

    public function competencies(): HasMany
    {
        return $this->hasMany(ModuleCompetency::class, 'programme_activity_id');
    }

    public function progress(): HasMany
    {
        return $this->hasMany(TraineeActivityProgress::class, 'activity_id');
    }

    public function getScheduledDaysAttribute(): array
    {
        if ($this->relationLoaded('schedules')) {
            $days = $this->schedules->pluck('training_day');
        } else {
            $days = $this->schedules()->pluck('training_day');
        }

        return $days
            ->map(fn ($day) => (int) $day)
            ->unique()
            ->sort()
            ->values()
            ->all();
    }

    public function getFirstScheduledDayAttribute(): ?int
    {
        return $this->schedules()->min('training_day');
    }

    public function getLastScheduledDayAttribute(): ?int
    {
        return $this->schedules()->max('training_day');
    }

    public function getHasDurationAttribute(): bool
    {
        return $this->duration_hours !== null;
    }
}