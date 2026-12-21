<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The programme workflow reuses the historical enrolment-owned tables
 * (daily journals, assessment attempts, competency evaluations, attendance)
 * with TraineeEnrollment ids, but their foreign keys still pointed at the
 * legacy `enrollments` table. That rejects writes for programme enrolments
 * and can silently attach rows to an unrelated legacy enrolment when ids
 * collide.
 *
 * The legacy foreign key is dropped (not repointed) so rows belonging to
 * either workflow keep resolving during the transition; application code
 * always scopes these records to the authenticated trainee.
 */
return new class extends Migration
{
    private array $tables = [
        'daily_journals',
        'assessment_attempts',
        'competency_evaluations',
        'session_attendances',
    ];

    public function up(): void
    {
        foreach ($this->tables as $table) {
            if (! Schema::hasTable($table)) {
                continue;
            }

            try {
                Schema::table($table, function (Blueprint $blueprint) {
                    $blueprint->dropForeign(['enrollment_id']);
                });
            } catch (\Throwable) {
                // Some databases (or already-migrated environments) may not
                // have the legacy constraint; there is nothing to drop then.
            }

            try {
                Schema::table($table, function (Blueprint $blueprint) {
                    $blueprint->index('enrollment_id', "{$table}_enrollment_id_lookup_index");
                });
            } catch (\Throwable) {
                // An equivalent index already exists.
            }
        }
    }

    public function down(): void
    {
        // Re-adding the legacy constraint could fail for programme-workflow
        // rows, so the transition leaves the foreign key removed.
    }
};
