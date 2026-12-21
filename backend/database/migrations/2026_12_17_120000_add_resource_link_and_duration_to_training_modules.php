<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Skip - columns already exist or we're using new programme tables
        if (!Schema::hasColumn('training_modules', 'resource_link')) {
            Schema::table('training_modules', function (Blueprint $table) {
                $table->string('resource_link', 200)->nullable()->after('verification_method');
            });
        }
        if (!Schema::hasColumn('training_modules', 'duration_hours')) {
            Schema::table('training_modules', function (Blueprint $table) {
                $table->decimal('duration_hours', 5, 2)->nullable()->after('resource_link');
            });
        }
    }

    public function down(): void
    {
        // No-op for conditional migrations
    }
};
