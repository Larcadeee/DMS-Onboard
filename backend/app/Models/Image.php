<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Image extends Model
{
    protected $fillable = [
        'user_id',
        'title',
        'path',
        'mime_type',
    ];

    protected $casts = [
        'user_id' => 'integer',
    ];

    /** @append */
    public function getUrlAttribute()
    {
        // Generate public URL for the image
        // Assuming public storage disk is configured
        $url = asset('storage/' . $this->path);
        
        // Add cache-busting query parameter
        return $url . '?v=' . substr(md5($this->id . $this->created_at), 0, 8);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
