<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Onboarding Programmes (the top-level container)
        Schema::create('programmes', function (Blueprint $table) {
            $table->id();
            $table->string('code')->unique();
            $table->string('name');
            $table->text('description')->nullable();
            $table->text('objectives')->nullable();
            $table->text('target_participants')->nullable();
            $table->integer('total_training_days')->default(13);
            $table->date('start_date')->nullable();
            $table->date('end_date')->nullable();
            $table->enum('status', ['draft', 'active', 'archived'])->default('draft');
            $table->boolean('is_active')->default(true);
            $table->foreignId('created_by')->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();
        });

        // 2. Programme Phases (8 fixed phases)
        Schema::create('programme_phases', function (Blueprint $table) {
            $table->id();
            $table->foreignId('programme_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('phase_number'); // 1-8
            $table->string('name'); // e.g., "Administrative Orientation"
            $table->text('description')->nullable();
            $table->enum('name_source', ['preset', 'custom'])->default('preset'); // to handle duplicate "Practical Exercises" names
            $table->string('custom_name')->nullable(); // for disambiguation
            $table->integer('sort_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            $table->unique(['programme_id', 'phase_number']);
        });

        // 3. Programme Activities (training topics/activities under each phase)
        Schema::create('programme_activities', function (Blueprint $table) {
            $table->id();
            $table->foreignId('programme_id')->constrained()->cascadeOnDelete();
            $table->foreignId('phase_id')->constrained('programme_phases')->cascadeOnDelete();
            $table->string('code')->unique(); // e.g., "M-101"
            $table->string('title');
            $table->text('description')->nullable();
            $table->text('remarks')->nullable();
            $table->json('learning_objectives')->nullable();
            $table->json('activity_steps')->nullable();
            $table->string('activity_type')->default('training'); // training, assessment, deployment, briefing
            $table->string('location')->nullable();
            $table->string('verification_method')->nullable(); // attendance, evaluator_signoff, etc.
            $table->string('resource_link')->nullable(); // reference document identifier
            $table->decimal('duration_hours', 5, 2)->nullable(); // e.g., 1.5, null if unspecified
            $table->foreignId('process_owner_id')->nullable()->constrained('users')->nullOnDelete();
            $table->integer('estimated_minutes')->nullable();
            $table->integer('sort_order')->default(0);
            $table->boolean('is_required')->default(true);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            $table->softDeletes();
        });

        // 4. Programme Activity Schedule (links activities to specific training days 1-13)
        Schema::create('programme_activity_schedules', function (Blueprint $table) {
            $table->id();
            $table->foreignId('programme_id')->constrained()->cascadeOnDelete();
            $table->foreignId('activity_id')->constrained('programme_activities')->cascadeOnDelete();
            $table->unsignedInteger('training_day'); // 1-13
            $table->integer('sort_order')->default(0); // order within the day
            $table->timestamps();
            $table->unique(['programme_id', 'activity_id', 'training_day']);
            $table->index(['programme_id', 'training_day']);
        });

        // 5. Trainee Admissions (separate from enrollment - formal start trigger)
        Schema::create('trainee_admissions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('trainee_id')->constrained()->cascadeOnDelete();
            $table->foreignId('programme_id')->constrained()->cascadeOnDelete();
            $table->foreignId('admitted_by')->constrained('users')->nullOnDelete(); // Supervisor
            $table->date('admission_date'); // official start date
            $table->enum('status', ['pending', 'admitted', 'rejected'])->default('pending');
            $table->text('remarks')->nullable();
            $table->timestamp('admitted_at')->nullable();
            $table->timestamps();
            $table->unique(['trainee_id', 'programme_id']);
        });

        // 6. Trainee Enrollments (linked to admission, tracks individual progress)
        Schema::create('trainee_enrollments', function (Blueprint $table) {
            $table->id();
            $table->string('enrollment_number')->unique();
            $table->foreignId('admission_id')->constrained('trainee_admissions')->cascadeOnDelete();
            $table->foreignId('trainee_id')->constrained()->cascadeOnDelete();
            $table->foreignId('programme_id')->constrained()->cascadeOnDelete();
            $table->foreignId('current_phase_id')->nullable()->constrained('programme_phases')->nullOnDelete();
            $table->foreignId('assigned_trainer_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('assigned_supervisor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->enum('status', ['enrolled', 'ongoing', 'pending_review', 'completed', 'transferred', 'withdrawn', 'suspended', 'on_hold'])->default('enrolled');
            $table->date('enrolled_at')->nullable();
            $table->date('started_at')->nullable(); // = admission_date
            $table->date('completed_at')->nullable();
            $table->timestamp('submitted_for_review_at')->nullable();
            $table->timestamp('final_approved_at')->nullable();
            $table->foreignId('final_approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->text('remarks')->nullable();
            $table->timestamps();
            $table->softDeletes();
        });

        // 7. Trainee Activity Progress (individual trainee progress on each activity)
        Schema::create('trainee_activity_progress', function (Blueprint $table) {
            $table->id();
            $table->foreignId('enrollment_id')->constrained('trainee_enrollments')->cascadeOnDelete();
            $table->foreignId('activity_id')->constrained('programme_activities')->cascadeOnDelete();
            $table->enum('status', ['not_started', 'in_progress', 'completed', 'pending_evaluation', 'needs_improvement', 'reassessment_required'])->default('not_started');
            $table->json('checklist')->nullable(); // step completion tracking
            $table->timestamp('started_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->foreignId('completed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->text('remarks')->nullable();
            $table->timestamps();
            $table->unique(['enrollment_id', 'activity_id']);
            $table->index(['enrollment_id', 'status']);
        });

        // 8. Trainee Phase Progress (tracks phase completion)
        Schema::create('trainee_phase_progress', function (Blueprint $table) {
            $table->id();
            $table->foreignId('enrollment_id')->constrained('trainee_enrollments')->cascadeOnDelete();
            $table->foreignId('phase_id')->constrained('programme_phases')->cascadeOnDelete();
            $table->enum('status', ['not_started', 'in_progress', 'completed', 'pending_review', 'approved'])->default('not_started');
            $table->timestamp('started_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamp('reviewed_at')->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->text('feedback')->nullable();
            $table->timestamps();
            $table->unique(['enrollment_id', 'phase_id']);
        });

        // 9. Add foreign keys to existing tables for new relationships
        Schema::table('training_sessions', function (Blueprint $table) {
            $table->foreignId('programme_activity_id')->nullable()->after('training_module_id')->constrained('programme_activities')->nullOnDelete();
        });

        Schema::table('training_materials', function (Blueprint $table) {
            $table->foreignId('programme_activity_id')->nullable()->after('training_module_id')->constrained('programme_activities')->nullOnDelete();
            $table->foreignId('programme_phase_id')->nullable()->after('curriculum_phase_id')->constrained('programme_phases')->nullOnDelete();
        });

        Schema::table('assessments', function (Blueprint $table) {
            $table->foreignId('programme_activity_id')->nullable()->after('training_module_id')->constrained('programme_activities')->nullOnDelete();
        });

        Schema::table('module_competencies', function (Blueprint $table) {
            $table->foreignId('programme_activity_id')->nullable()->after('training_module_id')->constrained('programme_activities')->nullOnDelete();
        });

        // 10. Daily Journals - add programme_activity_id for linking
        Schema::table('daily_journals', function (Blueprint $table) {
            $table->foreignId('programme_activity_id')->nullable()->after('enrollment_id')->constrained('programme_activities')->nullOnDelete();
        });

        // 11. Activity Assignments - add programme_activity_id
        Schema::table('activity_assignments', function (Blueprint $table) {
            $table->foreignId('programme_activity_id')->nullable()->after('training_module_id')->constrained('programme_activities')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('activity_assignments', function (Blueprint $table) {
            $table->dropConstrainedForeignId('programme_activity_id');
        });
        Schema::table('daily_journals', function (Blueprint $table) {
            $table->dropConstrainedForeignId('programme_activity_id');
        });
        Schema::table('module_competencies', function (Blueprint $table) {
            $table->dropConstrainedForeignId('programme_activity_id');
        });
        Schema::table('assessments', function (Blueprint $table) {
            $table->dropConstrainedForeignId('programme_activity_id');
        });
        Schema::table('training_materials', function (Blueprint $table) {
            $table->dropConstrainedForeignId('programme_activity_id');
            $table->dropConstrainedForeignId('programme_phase_id');
        });
        Schema::table('training_sessions', function (Blueprint $table) {
            $table->dropConstrainedForeignId('programme_activity_id');
        });
        Schema::dropIfExists('trainee_phase_progress');
        Schema::dropIfExists('trainee_activity_progress');
        Schema::dropIfExists('trainee_enrollments');
        Schema::dropIfExists('trainee_admissions');
        Schema::dropIfExists('programme_activity_schedules');
        Schema::dropIfExists('programme_activities');
        Schema::dropIfExists('programme_phases');
        Schema::dropIfExists('programmes');
    }
};