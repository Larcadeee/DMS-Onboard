<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        DB::statement('ALTER TABLE trainee_enrollments DROP CONSTRAINT IF EXISTS trainee_enrollments_status_check');
        DB::statement("ALTER TABLE trainee_enrollments ADD CONSTRAINT trainee_enrollments_status_check CHECK (status::text = ANY (ARRAY['enrolled'::character varying, 'ongoing'::character varying, 'pending_review'::character varying, 'completed'::character varying, 'transferred'::character varying, 'withdrawn'::character varying, 'suspended'::character varying, 'on_hold'::character varying]::text[]))");
    }

    public function down(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        DB::statement('ALTER TABLE trainee_enrollments DROP CONSTRAINT IF EXISTS trainee_enrollments_status_check');
        DB::statement("ALTER TABLE trainee_enrollments ADD CONSTRAINT trainee_enrollments_status_check CHECK (status::text = ANY (ARRAY['enrolled'::character varying, 'ongoing'::character varying, 'pending_review'::character varying, 'completed'::character varying, 'transferred'::character varying, 'withdrawn'::character varying]::text[]))");
    }
};
