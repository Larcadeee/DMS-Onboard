<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Evaluation of trainees is limited to Supervisors and Administrators.
 * The Trainer / Evaluator role keeps training and assessment management but
 * loses the grading/evaluation permissions in existing databases (the
 * seeder alone only affects freshly seeded environments).
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('role_permissions') || ! Schema::hasTable('roles') || ! Schema::hasTable('permissions')) {
            return;
        }

        $trainerRoleIds = DB::table('roles')->where('slug', 'trainer_evaluator')->pluck('id');
        $evaluatePermissionIds = DB::table('permissions')
            ->whereIn('slug', ['competencies.evaluate', 'assessments.evaluate'])
            ->pluck('id');

        if ($trainerRoleIds->isEmpty() || $evaluatePermissionIds->isEmpty()) {
            return;
        }

        DB::table('role_permissions')
            ->whereIn('role_id', $trainerRoleIds)
            ->whereIn('permission_id', $evaluatePermissionIds)
            ->delete();
    }

    public function down(): void
    {
        // Evaluation access is intentionally not restored for the Trainer role.
    }
};
