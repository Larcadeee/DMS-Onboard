<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('training_modules', function (Blueprint $table) {
            $table->string('activity_type', 40)->default('training')->after('training_day');
            $table->string('location', 150)->nullable()->after('activity_type');
            $table->string('verification_method', 100)->nullable()->after('location');
            $table->date('due_date')->nullable()->after('verification_method');
            $table->jsonb('activity_steps')->nullable()->after('learning_objectives');
        });

        Schema::table('activity_assignments', function (Blueprint $table) {
            $table->jsonb('checklist')->nullable()->after('status');
        });

        Schema::table('competency_evaluations', function (Blueprint $table) {
            $table->unsignedSmallInteger('self_rating')->nullable()->after('rating');
            $table->timestamp('self_rated_at')->nullable()->after('self_rating');
        });
    }

    public function down(): void
    {
        Schema::table('competency_evaluations', function (Blueprint $table) {
            $table->dropColumn(['self_rating', 'self_rated_at']);
        });

        Schema::table('activity_assignments', function (Blueprint $table) {
            $table->dropColumn('checklist');
        });

        Schema::table('training_modules', function (Blueprint $table) {
            $table->dropColumn(['activity_type', 'location', 'verification_method', 'due_date', 'activity_steps']);
        });
    }
};
