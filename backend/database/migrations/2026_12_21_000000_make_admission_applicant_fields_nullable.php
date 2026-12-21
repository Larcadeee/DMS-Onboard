<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('trainee_admissions', function (Blueprint $table) {
            // Pending applications are submitted by trainees before any
            // administrator/supervisor admits or rejects them.
            $table->foreignId('admitted_by')->nullable()->change();
            $table->date('admission_date')->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('trainee_admissions', function (Blueprint $table) {
            $table->foreignId('admitted_by')->nullable(false)->change();
            $table->date('admission_date')->nullable(false)->change();
        });
    }
};
