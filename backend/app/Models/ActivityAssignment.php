<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ActivityAssignment extends Model
{
    protected $fillable = ['enrollment_id', 'training_module_id', 'status', 'checklist', 'started_at', 'completed_at', 'completed_by', 'remarks'];

    protected function casts(): array
    {
        return ['checklist' => 'array', 'started_at' => 'datetime', 'completed_at' => 'datetime'];
    }

    public function enrollment(): BelongsTo { return $this->belongsTo(Enrollment::class); }
    public function activity(): BelongsTo { return $this->belongsTo(TrainingModule::class, 'training_module_id'); }
    public function completer(): BelongsTo { return $this->belongsTo(User::class, 'completed_by'); }
}
