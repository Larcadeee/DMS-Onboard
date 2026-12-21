<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TraineePhaseProgress extends Model
{
    protected $fillable = [
        'enrollment_id',
        'phase_id',
        'status',
        'started_at',
        'completed_at',
        'reviewed_at',
        'reviewed_by',
        'feedback',
    ];

    protected function casts(): array
    {
        return [
            'started_at' => 'datetime',
            'completed_at' => 'datetime',
            'reviewed_at' => 'datetime',
        ];
    }

    public function enrollment(): BelongsTo
    {
        return $this->belongsTo(TraineeEnrollment::class, 'enrollment_id');
    }

    public function phase(): BelongsTo
    {
        return $this->belongsTo(ProgrammePhase::class, 'phase_id')->withTrashed();
    }

    public function reviewedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    public function isCompleted(): bool
    {
        return $this->status === 'completed';
    }

    public function isApproved(): bool
    {
        return $this->status === 'approved';
    }
}