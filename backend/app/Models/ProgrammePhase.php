<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasManyThrough;

class ProgrammePhase extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'programme_id',
        'phase_number',
        'name',
        'description',
        'name_source',
        'custom_name',
        'sort_order',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'phase_number' => 'integer',
            'sort_order' => 'integer',
        ];
    }

    public function programme(): BelongsTo
    {
        return $this->belongsTo(Programme::class);
    }

    public function activities(): HasMany
    {
        return $this->hasMany(ProgrammeActivity::class, 'phase_id')->orderBy('sort_order');
    }

    public function schedules(): HasManyThrough
    {
        return $this->hasManyThrough(
            ProgrammeActivitySchedule::class,
            ProgrammeActivity::class,
            'phase_id',
            'activity_id'
        );
    }

    public function getDisplayNameAttribute(): string
    {
        if ($this->name_source === 'custom' && $this->custom_name) {
            return "{$this->name} ({$this->custom_name})";
        }
        return $this->name;
    }

    public function getTotalDurationHoursAttribute(): ?float
    {
        $durations = $this->activities()->whereNotNull('duration_hours')->sum('duration_hours');
        return $durations > 0 ? $durations : null;
    }

    public function getTrainingDaysAttribute(): array
    {
        $activities = $this->relationLoaded('activities')
            ? $this->activities
            : $this->activities()->with('schedules')->get();

        $days = $activities
            ->flatMap(fn ($activity) => $activity->relationLoaded('schedules')
                ? $activity->schedules->pluck('training_day')
                : $activity->schedules()->pluck('training_day'));

        return $days
            ->map(fn ($day) => (int) $day)
            ->unique()
            ->sort()
            ->values()
            ->all();
    }
}