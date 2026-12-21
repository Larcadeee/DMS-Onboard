<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class DailyJournal extends Model
{
    protected $fillable = [
        'enrollment_id',
        'enrollment_type',
        'training_day',
        'journal_date',
        'accomplishments',
        'activities_attended',
        'lessons_learned',
        'challenges',
        'reflections',
        'remarks',
        'status',
        'reviewed_by',
        'submitted_at',
        'reviewed_at',
        'supervisor_feedback',
    ];

    protected function casts(): array
    {
        return ['journal_date' => 'date', 'submitted_at' => 'datetime', 'reviewed_at' => 'datetime'];
    }

    public function enrollment(): BelongsTo
    {
        return $this->belongsTo(Enrollment::class);
    }

    public function programmeEnrollment(): BelongsTo
    {
        return $this->belongsTo(TraineeEnrollment::class, 'enrollment_id');
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    public function attachments(): HasMany
    {
        return $this->hasMany(DailyJournalAttachment::class, 'daily_journal_id')->orderBy('id');
    }
}
