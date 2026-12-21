<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class TraineeAdmission extends Model
{
    protected $fillable = [
        'trainee_id',
        'programme_id',
        'admitted_by',
        'admission_date',
        'status',
        'remarks',
        'admitted_at',
    ];

    protected function casts(): array
    {
        return [
            'admission_date' => 'date',
            'admitted_at' => 'datetime',
        ];
    }

    public function trainee(): BelongsTo
    {
        return $this->belongsTo(Trainee::class);
    }

    public function programme(): BelongsTo
    {
        return $this->belongsTo(Programme::class);
    }

    public function admittedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'admitted_by');
    }

    public function enrollment(): HasOne
    {
        return $this->hasOne(TraineeEnrollment::class, 'admission_id');
    }

    public function isAdmitted(): bool
    {
        return $this->status === 'admitted';
    }

    public function isPending(): bool
    {
        return $this->status === 'pending';
    }
}