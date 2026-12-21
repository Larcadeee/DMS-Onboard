<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TraineeActivityProgress extends Model
{
    protected $fillable = [
        'enrollment_id',
        'activity_id',
        'status',
        'checklist',
        'started_at',
        'completed_at',
        'completed_by',
        'remarks',
    ];

    protected function casts(): array
    {
        return [
            'checklist' => 'array',
            'started_at' => 'datetime',
            'completed_at' => 'datetime',
        ];
    }

    public function enrollment(): BelongsTo
    {
        return $this->belongsTo(TraineeEnrollment::class, 'enrollment_id');
    }

    public function activity(): BelongsTo
    {
        return $this->belongsTo(ProgrammeActivity::class, 'activity_id')->withTrashed();
    }

    public function completedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'completed_by');
    }

    public function isCompleted(): bool
    {
        return $this->status === 'completed';
    }

    public function isInProgress(): bool
    {
        return $this->status === 'in_progress';
    }

    public function getCompletionPercentAttribute(): float
    {
        $steps = $this->activity->activity_steps ?? [];
        if (empty($steps)) return $this->isCompleted() ? 100 : 0;

        $checked = array_filter($this->checklist ?? []);
        return round((count($checked) / count($steps)) * 100, 1);
    }
}