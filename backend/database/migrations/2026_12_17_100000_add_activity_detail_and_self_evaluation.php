<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Skip - columns already exist or we're using new programme tables
        if (!Schema::hasColumn('training_modules', 'activity_type')) {
            Schema::table('training_modules', function (Blueprint $table) {
                $table->string('activity_type', 40)->default('training')->after('training_day');
                $table->string('location', 150)->nullable()->after('activity_type');
                $table->string('verification_method', 100)->nullable()->after('location');
                $table->date('due_date')->nullable()->after('verification_method');
                $table->jsonb('activity_steps')->nullable()->after('learning_objectives');
            });
        } else {
            // Columns exist, check each individually
            if (!Schema::hasColumn('training_modules', 'location')) {
                Schema::table('training_modules', function (Blueprint $table) {
                    $table->string('location', 150)->nullable()->after('activity_type');
                });
            }
            if (!Schema::hasColumn('training_modules', 'verification_method')) {
                Schema::table('training_modules', function (Blueprint $table) {
                    $table->string('verification_method', 100)->nullable()->after('location');
                });
            }
            if (!Schema::hasColumn('training_modules', 'due_date')) {
                Schema::table('training_modules', function (Blueprint $table) {
                    $table->date('due_date')->nullable()->after('verification_method');
                });
            }
            if (!Schema::hasColumn('training_modules', 'activity_steps')) {
                Schema::table('training_modules', function (Blueprint $table) {
                    $table->jsonb('activity_steps')->nullable()->after('learning_objectives');
                });
            }
        }

        if (Schema::hasTable('activity_assignments') && !Schema::hasColumn('activity_assignments', 'checklist')) {
            Schema::table('activity_assignments', function (Blueprint $table) {
                $table->jsonb('checklist')->nullable()->after('status');
            });
        }

        if (Schema::hasTable('competency_evaluations') && !Schema::hasColumn('competency_evaluations', 'self_rating')) {
            Schema::table('competency_evaluations', function (Blueprint $table) {
                $table->unsignedSmallInteger('self_rating')->nullable()->after('rating');
                $table->timestamp('self_rated_at')->nullable()->after('self_rating');
            });
        }
    }

    public function down(): void
    {
        // No-op for conditional migrations
    }
};
