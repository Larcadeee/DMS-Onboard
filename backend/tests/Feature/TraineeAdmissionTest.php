<?php

namespace Tests\Feature;

use App\Models\Programme;
use App\Models\Role;
use App\Models\Trainee;
use App\Models\TraineeAdmission;
use App\Models\TraineeEnrollment;
use App\Models\User;
use App\Services\TraineeProfileService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class TraineeAdmissionTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    private function supervisor(): User
    {
        return User::where('email', 'supervisor@cdrrmd.gov.ph')->firstOrFail();
    }

    /**
     * @return array{0: User, 1: Trainee}
     */
    private function bareTrainee(string $email = 'admission.trainee@cdrrmd.gov.ph'): array
    {
        $role = Role::where('slug', 'etc_trainee')->firstOrFail();

        $user = User::create([
            'name' => 'Admission Trainee',
            'first_name' => 'Admission',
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

    public function test_supervisor_can_admit_a_trainee_and_the_programme_workflow_activates(): void
    {
        [$user, $trainee] = $this->bareTrainee();
        $programme = Programme::where('code', 'ETC-ONB-2026')->firstOrFail();
        $supervisor = $this->supervisor();

        Sanctum::actingAs($supervisor);

        $response = $this->postJson('/api/v1/admissions', [
            'trainee_id' => $trainee->id,
            'programme_id' => $programme->id,
            'admission_date' => now()->toDateString(),
            'remarks' => 'Cleared for onboarding.',
        ]);

        $response->assertCreated()
            ->assertJsonPath('admission.status', 'admitted')
            ->assertJsonPath('admission.enrollment.status', 'ongoing');

        $admissionId = $response->json('admission.id');

        $this->assertDatabaseHas('trainee_admissions', [
            'id' => $admissionId,
            'trainee_id' => $trainee->id,
            'programme_id' => $programme->id,
            'status' => 'admitted',
            'admitted_by' => $supervisor->id,
        ]);

        $admission = TraineeAdmission::findOrFail($admissionId);
        $this->assertNotNull($admission->admitted_at);
        $this->assertNotNull($admission->admission_date);

        $this->assertSame('admitted', $trainee->fresh()->trainee_status);
        $this->assertDatabaseHas('trainee_enrollments', [
            'admission_id' => $admissionId,
            'trainee_id' => $trainee->id,
            'programme_id' => $programme->id,
            'status' => 'ongoing',
        ]);

        // The management list now reflects the programme-workflow enrolment.
        $row = collect($this->getJson('/api/v1/trainees?status=admitted')->json('data'))
            ->firstWhere('id', $trainee->id);
        $this->assertSame($programme->name, $row['program']);
        $this->assertSame('admitted', $row['status']);

        // The trainee can now use the programme workflow.
        Sanctum::actingAs($user->fresh());
        $this->getJson('/api/v1/my/program')->assertOk();
        $this->getJson('/api/v1/my/dashboard')->assertOk();
    }

    public function test_pending_admission_requires_supervisor_approval_before_enrollment(): void
    {
        [, $trainee] = $this->bareTrainee('pending.admission@cdrrmd.gov.ph');
        $programme = Programme::where('code', 'ETC-ONB-2026')->firstOrFail();

        $admission = TraineeAdmission::create([
            'trainee_id' => $trainee->id,
            'programme_id' => $programme->id,
            'admission_date' => now()->toDateString(),
            'status' => 'pending',
        ]);

        $this->assertSame(0, TraineeEnrollment::where('admission_id', $admission->id)->count());

        Sanctum::actingAs($this->supervisor());

        $this->postJson("/api/v1/admissions/{$admission->id}/approve")
            ->assertOk()
            ->assertJsonPath('admission.status', 'admitted')
            ->assertJsonPath('admission.enrollment.status', 'ongoing');

        $this->assertSame('admitted', $trainee->fresh()->trainee_status);
        $this->assertDatabaseHas('trainee_admissions', [
            'id' => $admission->id,
            'status' => 'admitted',
            'admitted_by' => $this->supervisor()->id,
        ]);
    }

    public function test_only_users_with_admission_permission_can_admit(): void
    {
        [, $trainee] = $this->bareTrainee('forbidden.admission@cdrrmd.gov.ph');
        $programme = Programme::where('code', 'ETC-ONB-2026')->firstOrFail();

        $payload = [
            'trainee_id' => $trainee->id,
            'programme_id' => $programme->id,
            'admission_date' => now()->toDateString(),
        ];

        foreach (['trainer@cdrrmd.gov.ph', 'trainee.ana@cdrrmd.gov.ph'] as $email) {
            Sanctum::actingAs(User::where('email', $email)->firstOrFail());
            $this->postJson('/api/v1/admissions', $payload)->assertForbidden();
        }

        $this->assertSame(0, TraineeEnrollment::where('trainee_id', $trainee->id)->count());
    }
}
