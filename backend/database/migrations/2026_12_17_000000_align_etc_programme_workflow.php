<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('curriculum_phases', 'programme_phase_number')) {
            Schema::table('curriculum_phases', function (Blueprint $table) {
                $table->unsignedInteger('programme_phase_number')->nullable()->after('phase_number');
            });
        }

        if (! Schema::hasColumn('training_modules', 'training_day')) {
            Schema::table('training_modules', function (Blueprint $table) {
                $table->unsignedInteger('training_day')->nullable()->index()->after('curriculum_phase_id');
            });
        }

        if (! Schema::hasColumn('training_modules', 'process_owner_id')) {
            Schema::table('training_modules', function (Blueprint $table) {
                $table->foreignId('process_owner_id')->nullable()->after('training_day')->constrained('users')->nullOnDelete();
            });
        }

        if (! Schema::hasColumn('training_modules', 'remarks')) {
            Schema::table('training_modules', function (Blueprint $table) {
                $table->text('remarks')->nullable()->after('description');
            });
        }

        if (! Schema::hasTable('activity_assignments')) {
            Schema::create('activity_assignments', function (Blueprint $table) {
                $table->id();
                $table->foreignId('enrollment_id')->constrained()->cascadeOnDelete();
                $table->foreignId('training_module_id')->constrained()->restrictOnDelete();
                $table->string('status')->default('not_started');
                $table->timestamp('started_at')->nullable();
                $table->timestamp('completed_at')->nullable();
                $table->foreignId('completed_by')->nullable()->constrained('users')->nullOnDelete();
                $table->text('remarks')->nullable();
                $table->timestamps();
                $table->unique(['enrollment_id', 'training_module_id']);
                $table->index(['enrollment_id', 'status']);
            });
        }

        if (! Schema::hasTable('daily_journals')) {
            Schema::create('daily_journals', function (Blueprint $table) {
                $table->id();
                $table->foreignId('enrollment_id')->constrained()->cascadeOnDelete();
                $table->unsignedInteger('training_day');
                $table->date('journal_date')->nullable();
                $table->text('accomplishments')->nullable();
                $table->text('activities_attended')->nullable();
                $table->text('lessons_learned')->nullable();
                $table->text('challenges')->nullable();
                $table->text('reflections')->nullable();
                $table->text('remarks')->nullable();
                $table->string('status')->default('draft');
                $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamp('submitted_at')->nullable();
                $table->timestamp('reviewed_at')->nullable();
                $table->text('supervisor_feedback')->nullable();
                $table->timestamps();
                $table->unique(['enrollment_id', 'training_day']);
                $table->index(['enrollment_id', 'status']);
            });
        }

        if (
            Schema::hasTable('enrollments')
            && Schema::hasTable('training_modules')
            && Schema::hasTable('curriculum_phases')
            && Schema::hasTable('module_completions')
        ) {
            DB::table('enrollments')->orderBy('id')->chunkById(100, function ($enrollments): void {
                foreach ($enrollments as $enrollment) {
                    $moduleIds = DB::table('training_modules')
                        ->join('curriculum_phases', 'curriculum_phases.id', '=', 'training_modules.curriculum_phase_id')
                        ->where('curriculum_phases.curriculum_version_id', $enrollment->curriculum_version_id)
                        ->pluck('training_modules.id');
                    $completed = DB::table('module_completions')
                        ->where('enrollment_id', $enrollment->id)
                        ->get()
                        ->keyBy('training_module_id');

                    foreach ($moduleIds as $moduleId) {
                        $completion = $completed->get($moduleId);
                        DB::table('activity_assignments')->updateOrInsert(
                            ['enrollment_id' => $enrollment->id, 'training_module_id' => $moduleId],
                            [
                                'status' => $completion?->completed_at ? 'completed' : 'not_started',
                                'completed_at' => $completion?->completed_at,
                                'completed_by' => $completion?->completed_by,
                                'remarks' => $completion?->remarks,
                                'created_at' => now(),
                                'updated_at' => now(),
                            ],
                        );
                    }
                }
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('daily_journals');
        Schema::dropIfExists('activity_assignments');

        if (Schema::hasColumn('training_modules', 'process_owner_id')) {
            Schema::table('training_modules', function (Blueprint $table) {
                $table->dropConstrainedForeignId('process_owner_id');
            });
        }
        if (Schema::hasColumn('training_modules', 'training_day')) {
            Schema::table('training_modules', function (Blueprint $table) {
                $table->dropIndex(['training_day']);
                $table->dropColumn('training_day');
            });
        }
        if (Schema::hasColumn('training_modules', 'remarks')) {
            Schema::table('training_modules', function (Blueprint $table) {
                $table->dropColumn('remarks');
            });
        }
        if (Schema::hasColumn('curriculum_phases', 'programme_phase_number')) {
            Schema::table('curriculum_phases', function (Blueprint $table) {
                $table->dropColumn('programme_phase_number');
            });
        }
    }
};
