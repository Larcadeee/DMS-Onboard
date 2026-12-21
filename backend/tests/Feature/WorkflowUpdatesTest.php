<?php

namespace Tests\Feature;

use App\Models\Assessment;
use App\Models\DailyJournal;
use App\Models\DailyJournalAttachment;
use App\Models\AssessmentAttempt;
use App\Models\Notification;
use App\Models\Program;
use App\Models\TrainingMaterial;
use App\Models\Programme;
use App\Models\ProgrammeActivity;
use App\Models\Role;
use App\Models\Trainee;
use App\Models\TraineeAdmission;
use App\Models\TraineeEnrollment;
use App\Models\User;
use App\Services\TraineeProfileService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class WorkflowUpdatesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    private function user(string $email): User
    {
        return User::where('email', $email)->firstOrFail();
    }

    /**
     * @return array{0: User, 1: Trainee}
     */
    private function bareTrainee(string $email = 'workflow.trainee@cdrrmd.gov.ph'): array
    {
        $role = Role::where('slug', 'etc_trainee')->firstOrFail();

        $user = User::create([
            'name' => 'Workflow Trainee',
            'first_name' => 'Workflow',
            'last_name' => 'Trainee',
            'email' => $email,
            'password' => Hash::make('Trainee@12345'),
            'role_id' => $role->id,
            'account_status' => User::STATUS_ACTIVE,
            'is_active' => true,
            'must_change_password' => false,
        ]);

        return [$user, app(TraineeProfileService::class)->forUser($user)];
    }

    private function enrol(User $user): TraineeEnrollment
    {
        $programme = Programme::where('code', 'ETC-ONB-2026')->firstOrFail();
        $supervisor = $this->user('supervisor@cdrrmd.gov.ph');

        Sanctum::actingAs($supervisor);

        $admissionId = $this->postJson('/api/v1/admissions', [
            'trainee_id' => $user->trainee->id,
            'programme_id' => $programme->id,
            'admission_date' => now()->toDateString(),
        ])->assertCreated()->json('admission.id');

        return TraineeEnrollment::where('admission_id', $admissionId)->firstOrFail();
    }

    public function test_admin_can_reopen_an_admission_and_the_enrollment_is_suspended(): void
    {
        [$user, $trainee] = $this->bareTrainee();
        $programme = Programme::where('code', 'ETC-ONB-2026')->firstOrFail();
        $supervisor = $this->user('supervisor@cdrrmd.gov.ph');
        $admin = $this->user('admin@cdrrmd.gov.ph');

        Sanctum::actingAs($supervisor);
        $admissionId = $this->postJson('/api/v1/admissions', [
            'trainee_id' => $trainee->id,
            'programme_id' => $programme->id,
            'admission_date' => now()->toDateString(),
        ])->assertCreated()->json('admission.id');

        $enrollmentId = TraineeEnrollment::where('admission_id', $admissionId)->value('id');
        $this->assertSame('admitted', $trainee->fresh()->trainee_status);

        // Supervisors cannot reopen an admission.
        $this->postJson("/api/v1/admissions/{$admissionId}/reset")->assertForbidden();

        Sanctum::actingAs($admin);
        $this->postJson("/api/v1/admissions/{$admissionId}/reset")
            ->assertOk()
            ->assertJsonPath('admission.status', 'pending');

        $this->assertSame('registered', $trainee->fresh()->trainee_status);
        $this->assertSame('suspended', TraineeEnrollment::find($enrollmentId)?->status);
        $this->assertDatabaseHas('trainee_admissions', [
            'id' => $admissionId,
            'status' => 'pending',
            'admitted_by' => null,
            'admitted_at' => null,
        ]);

        // Re-approval reactivates the same enrollment instead of duplicating it.
        $this->postJson("/api/v1/admissions/{$admissionId}/approve")->assertOk();

        $this->assertSame('admitted', $trainee->fresh()->trainee_status);
        $this->assertSame('ongoing', TraineeEnrollment::find($enrollmentId)?->status);
        $this->assertSame(1, TraineeEnrollment::where('admission_id', $admissionId)->count());
    }

    public function test_journal_draft_is_saved_and_submission_requires_content_and_notifies_staff(): void
    {
        [$user] = $this->bareTrainee('journal.workflow@cdrrmd.gov.ph');
        $this->enrol($user);
        Sanctum::actingAs($user);

        $this->putJson('/api/v1/my/daily-journals/1', [
            'lessons_learned' => 'Half-written thought.',
            'submit' => false,
        ])->assertOk()->assertJsonPath('journal.status', 'draft');

        $this->putJson('/api/v1/my/daily-journals/1', ['submit' => true])
            ->assertStatus(422)
            ->assertJsonValidationErrors('accomplishments');

        $supervisor = $this->user('supervisor@cdrrmd.gov.ph');
        $admin = $this->user('admin@cdrrmd.gov.ph');
        $before = Notification::whereIn('user_id', [$supervisor->id, $admin->id])->where('type', 'journal')->count();

        $this->putJson('/api/v1/my/daily-journals/1', [
            'accomplishments' => 'Completed the radio handling drill.',
            'reflections' => 'Clearer on escalation order.',
            'submit' => true,
        ])->assertOk()->assertJsonPath('journal.status', 'submitted');

        $after = Notification::whereIn('user_id', [$supervisor->id, $admin->id])->where('type', 'journal')->count();
        $this->assertSame($before + 2, $after);
    }

    public function test_admin_and_supervisor_can_upload_materials(): void
    {
        Storage::fake('local');
        $program = Program::firstOrFail();

        foreach (['admin@cdrrmd.gov.ph', 'supervisor@cdrrmd.gov.ph'] as $email) {
            $user = $this->user($email);
            Sanctum::actingAs($user);

            $response = $this->postJson('/api/v1/materials', [
                'title' => 'Training Guide',
                'description' => 'A PDF training guide.',
                'programme_id' => $program->id,
                'document_type' => 'guide',
                'status' => 'published',
                'file' => UploadedFile::fake()->create('guide.pdf', 100, 'application/pdf'),
            ])->assertCreated();

            $materialId = $response->json('material.id');
            $material = TrainingMaterial::find($materialId);
            $this->assertNotNull($material);
            $this->assertNotNull($material->file_path);
            Storage::disk('public')->assertExists($material->file_path);
            $this->assertSame('application/pdf', $material->mime_type);
            $this->assertSame('guide.pdf', $material->original_filename);

            $this->getJson("/api/v1/materials/{$material->id}/view")
                ->assertOk()
                ->assertHeader('Content-Type', 'application/pdf');
        }
    }

    public function test_material_upload_rejects_unsupported_file(): void
    {
        $program = Program::firstOrFail();
        $admin = $this->user('admin@cdrrmd.gov.ph');
        Sanctum::actingAs($admin);

        $this->postJson('/api/v1/materials', [
            'title' => 'Bad File',
            'programme_id' => $program->id,
            'document_type' => 'guide',
            'status' => 'draft',
            'file' => UploadedFile::fake()->create('malware.exe', 10, 'application/octet-stream'),
        ])->assertUnprocessable()->assertJsonValidationErrors('file');
    }

    public function test_trainee_can_upload_journal_attachments(): void
    {
        Storage::fake('local');
        [$user] = $this->bareTrainee('journal.attach@cdrrmd.gov.ph');
        $this->enrol($user);
        Sanctum::actingAs($user);

        $response = $this->postJson('/api/v1/my/daily-journals/1', [
            'accomplishments' => 'Completed the radio handling drill.',
            'submit' => true,
            'attachments' => [
                UploadedFile::fake()->create('notes.pdf', 10, 'application/pdf'),
            ],
        ])->assertOk()->assertJsonPath('journal.status', 'submitted');

        $journalId = $response->json('journal.id');
        $attachment = DailyJournalAttachment::where('daily_journal_id', $journalId)->firstOrFail();
        $this->assertSame('notes.pdf', $attachment->original_filename);
        Storage::disk('local')->assertExists($attachment->file_path);
    }

    public function test_trainee_cannot_upload_unsupported_journal_attachment(): void
    {
        [$user] = $this->bareTrainee('journal.bad@cdrrmd.gov.ph');
        $this->enrol($user);
        Sanctum::actingAs($user);

        $this->postJson('/api/v1/my/daily-journals/1', [
            'accomplishments' => 'Completed the radio handling drill.',
            'submit' => true,
            'attachments' => [
                UploadedFile::fake()->create('malware.exe', 10, 'application/octet-stream'),
            ],
        ])->assertUnprocessable()->assertJsonValidationErrors('attachments.0');
    }

    public function test_activity_completion_notifies_admin_and_supervisor(): void
    {
        [$user] = $this->bareTrainee('activity.workflow@cdrrmd.gov.ph');
        $enrollment = $this->enrol($user);
        $activity = ProgrammeActivity::where('programme_id', $enrollment->programme_id)
            ->where('is_active', true)
            ->firstOrFail();

        $supervisor = $this->user('supervisor@cdrrmd.gov.ph');
        $admin = $this->user('admin@cdrrmd.gov.ph');
        $before = Notification::whereIn('user_id', [$supervisor->id, $admin->id])->where('type', 'training')->count();

        Sanctum::actingAs($user);
        $this->putJson("/api/v1/my/activities/{$activity->id}", ['complete' => true])->assertOk();

        $after = Notification::whereIn('user_id', [$supervisor->id, $admin->id])->where('type', 'training')->count();
        $this->assertSame($before + 2, $after);
        $this->assertDatabaseHas('trainee_activity_progress', [
            'enrollment_id' => $enrollment->id,
            'activity_id' => $activity->id,
            'status' => 'completed',
        ]);
    }

    public function test_assessment_availability_window_and_time_limit_are_enforced(): void
    {
        [$user] = $this->bareTrainee('assessment.workflow@cdrrmd.gov.ph');
        $enrollment = $this->enrol($user);
        $activity = ProgrammeActivity::where('programme_id', $enrollment->programme_id)
            ->where('is_active', true)
            ->firstOrFail();

        $assessment = Assessment::create([
            'title' => 'Availability check',
            'assessment_type' => 'written',
            'total_points' => 10,
            'passing_score' => 5,
            'attempts_allowed' => 2,
            'time_limit_minutes' => 30,
            'is_published' => true,
            'available_from' => now()->addDay(),
            'available_to' => now()->addDays(2),
        ]);
        $assessment->forceFill(['programme_activity_id' => $activity->id])->save();

        Sanctum::actingAs($user);

        $this->postJson("/api/v1/my/assessments/{$assessment->id}/attempts")
            ->assertStatus(422)
            ->assertJsonPath('message', fn ($message) => str_contains($message, 'not available yet'));

        $assessment->update(['available_from' => now()->subDays(2), 'available_to' => now()->subDay()]);

        $this->postJson("/api/v1/my/assessments/{$assessment->id}/attempts")
            ->assertStatus(422)
            ->assertJsonPath('message', fn ($message) => str_contains($message, 'no longer available'));

        $assessment->update(['available_from' => now()->subHour(), 'available_to' => now()->addDay()]);

        $attempt = AssessmentAttempt::create([
            'assessment_id' => $assessment->id,
            'enrollment_id' => $enrollment->id,
            'attempt_number' => 1,
            'started_at' => now()->subHours(2),
            'status' => 'in_progress',
        ]);

        $this->getJson("/api/v1/my/assessment-attempts/{$attempt->id}")
            ->assertStatus(422)
            ->assertJsonPath('message', fn ($message) => str_contains($message, 'expired'));

        $this->assertSame('submitted', $attempt->fresh()->status);
    }

    public function test_profile_photo_upload_stores_and_returns_the_avatar(): void
    {
        Storage::fake('local');
        $admin = $this->user('admin@cdrrmd.gov.ph');
        Sanctum::actingAs($admin);

        $response = $this->postJson('/api/v1/profile', [
            'first_name' => $admin->first_name ?? 'Admin',
            'last_name' => $admin->last_name ?? 'User',
            'email' => $admin->email,
            'contact_number' => '',
            'profile_photo' => UploadedFile::fake()->image('avatar.png', 120, 120),
        ]);

        $response->assertOk();
        $this->assertNotNull($response->json('user.avatar_url'));

        $admin->refresh();
        $this->assertNotNull($admin->profile_photo_path);
        Storage::disk('public')->assertExists($admin->profile_photo_path);
    }
}
