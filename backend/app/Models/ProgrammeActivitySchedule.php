<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ProgrammeActivitySchedule extends Model
{
    protected $fillable = [
        'programme_id',
        'activity_id',
        'training_day',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'training_day' => 'integer',
            'sort_order' => 'integer',
        ];
    }

    public function programme(): BelongsTo
    {
        return $this->belongsTo(Programme::class);
    }

    public function activity(): BelongsTo
    {
        return $this->belongsTo(ProgrammeActivity::class);
    }
}