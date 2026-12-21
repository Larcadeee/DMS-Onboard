<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TrainingModule extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'curriculum_phase_id',
        'code',
        'title',
        'description',
        'remarks',
        'learning_objectives',
        'activity_steps',
        'training_day',
        'activity_type',
        'location',
        'verification_method',
        'due_date',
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
            'due_date' => 'date',
            'is_required' => 'boolean',
            'is_active' => 'boolean',
        ];
    }

    public function curriculumPhase(): BelongsTo
    {
        return $this->belongsTo(CurriculumPhase::class);
    }

    public function assessments()
{
    return $this->hasMany(Assessment::class);
}

public function sessions()
{
    return $this->hasMany(TrainingSession::class);
}

public function competencies()
{
    return $this->hasMany(ModuleCompetency::class);
}

public function processOwner(): BelongsTo
{
    return $this->belongsTo(User::class, 'process_owner_id');
}

public function materials()
{
    return $this->hasMany(TrainingMaterial::class, 'training_module_id');
}

public function assignments()
{
    return $this->hasMany(ActivityAssignment::class, 'training_module_id');
}
}
