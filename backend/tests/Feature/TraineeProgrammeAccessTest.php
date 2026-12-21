<?php

namespace Tests\Feature;

use App\Models\Permission;
use App\Models\Programme;
use App\Models\Role;
use App\Models\Trainee;
use App\Models\TraineeAdmission;
use App\Models\TraineeEnrollment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class TraineeProgrammeAccessTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    private function admin(): User
    {
        return User::where('email', 'admin@cdrrmd.gov.ph')->firstOrFail();
    }

    private function supervisor(): User
    {
        return User::where('email', 'supervisor@cdrrmd.gov.ph')->firstOrFail();
    }

    private function programme(): Programme
    {
        return Programme::where('code', 'ETC-ONB-2026')->firstOrFail();
    }

    /**
     * Create a brand-new Trainee-role account with no pre-existing Trainee
     * profile, mirroring a user provisioned from the Users screen.
     */
    private function createBareTraineeUser(string $email = 'new.trainee@cdrrmd.gov.ph'): User
    {
        $role = Role::where('slug', 'etc_trainee')->firstOrFail();

        return User::create([
            'name' => 'New Trainee',
            'first_name' => 'New',
            'last_name' => 'Trainee',
            'email' => $email,
            'password' => Hash::make('Trainee@12345'),
            'role_id' => $role->id,
            'account_status' => User::STATUS_ACTIVE,
            'is_active' => true,
            'must_change_password' => false,
        ]);
    }

    public function test_login_provisions_missing_trainee_profile_for_existing_trainee_role_user(): void
    {
        $user = $this->createBareTraineeUser();
        $this->assertNull($user->trainee);

        $login = $this->postJson('/api/v1/login', [
            'email' => $user->email,
            'password' => 'Trainee@12345',
        ]);
        $login->assertOk();
        $this->assertNotNull($login->json('user.trainee_id'));

        $trainee = $user->fresh()->trainee;
        $this->assertNotNull($trainee);
        $this->assertSame('New', $trainee->first_name);
        $this->assertSame('Trainee', $trainee->last_name);
        $this->assertStringStartsWith('TRN-', $trainee->trainee_number);
    }

    public function test_new_trainee_can_browse_and_view_available_programmes_without_admin_access(): void
    {
        $traineeUser = $this->createBareTraineeUser();
        Sanctum::actingAs($traineeUser);

        $programme = $this->programme();

        // Login/portal access ensures the trainee profile exists.
        $this->getJson('/api/v1/my/program')->assertNotFound()
            ->assertJsonPath('message', 'No enrolment found.');
        $this->assertNotNull($traineeUser->fresh()->trainee);

        // Programme listing only exposes active programmes and no admission yet.
        $this->getJson('/api/v1/programmes')
            ->assertOk()
            ->assertJsonPath('data.0.id', $programme->id)
            ->assertJsonPath('data.0.my_admission', null);

        // Programme details include phases, activities, schedules and materials.
        $this->getJson("/api/v1/programmes/{$programme->id}")
            ->assertOk()
            ->assertJsonCount(8, 'phases')
            ->assertJsonStructure([
                'programme' => ['id', 'code', 'name'],
                'phases' => [['id', 'phase_number', 'name', 'display_name', 'activities' => [[
                    'id', 'code', 'title', 'scheduled_days', 'materials',
                ]]]],
                'my_admission',
            ]);

        // Trainee permissions are not escalated to administrative endpoints.
        $this->getJson('/api/v1/users')->assertForbidden();
        $this->postJson('/api/v1/programmes', [
            'code' => 'HACK-001',
            'name' => 'Unauthorised programme',
            'total_training_days' => 13,
        ])->assertForbidden();
    }

    public function test_trainee_can_apply_then_supervisor_approves_and_enrollment_is_provisioned(): void
    {
        $traineeUser = $this->createBareTraineeUser();
        $trainee = app(\App\Services\TraineeProfileService::class)->forUser($traineeUser);
        $programme = $this->programme();

        Sanctum::actingAs($traineeUser);

        $apply = $this->postJson("/api/v1/programmes/{$programme->id}/apply", [
            'remarks' => 'I would like to join this onboarding programme.',
        ]);
        $apply->assertCreated()
            ->assertJsonPath('admission.status', 'pending');

        $admissionId = $apply->json('admission.id');

        // Still no programme access until the application is reviewed.
        $this->getJson('/api/v1/my/program')->assertNotFound();
        $this->getJson('/api/v1/programmes')
            ->assertOk()
            ->assertJsonPath('data.0.my_admission.status', 'pending');

        // A trainee cannot approve their own application.
        $this->postJson("/api/v1/admissions/{$admissionId}/approve")->assertForbidden();

        // Supervisor reviews the pending queue and approves the application.
        Sanctum::actingAs($this->supervisor());

        $this->getJson('/api/v1/admissions/pending')
            ->assertOk()
            ->assertJsonFragment(['id' => $admissionId, 'status' => 'pending']);

        $this->postJson("/api/v1/admissions/{$admissionId}/approve")
            ->assertOk()
            ->assertJsonPath('admission.status', 'admitted')
            ->assertJsonPath('admission.enrollment.status', 'ongoing');

        $this->assertDatabaseHas('trainee_admissions', [
            'id' => $admissionId,
            'status' => 'admitted',
        ]);

        $enrollment = TraineeEnrollment::where('admission_id', $admissionId)->firstOrFail();
        $this->assertSame($trainee->id, $enrollment->trainee_id);
        $this->assertSame($programme->id, $enrollment->programme_id);
        $this->assertSame(87, $enrollment->activityProgress()->count());
        $this->assertSame(8, $enrollment->phaseProgress()->count());

        // Approved trainee now has access to the programme and workflow.
        Sanctum::actingAs($traineeUser->fresh());

        $programResponse = $this->getJson('/api/v1/my/program');
        $this->assertSame(200, $programResponse->status(), $programResponse->getContent());
        $programResponse
            ->assertJsonPath('enrollment.id', $enrollment->id)
            ->assertJsonPath('enrollment.programme.id', $programme->id)
            ->assertJsonCount(8, 'phases');

        $this->getJson('/api/v1/my/dashboard')->assertOk();
        $this->getJson('/api/v1/my/schedule')->assertOk();
    }

    public function test_rejected_application_can_be_reapplied_and_only_pending_can_be_reviewed(): void
    {
        $traineeUser = $this->createBareTraineeUser();
        $programme = $this->programme();

        Sanctum::actingAs($traineeUser);
        $admissionId = $this->postJson("/api/v1/programmes/{$programme->id}/apply")
            ->assertCreated()
            ->json('admission.id');

        // Duplicate pending application is rejected.
        $this->postJson("/api/v1/programmes/{$programme->id}/apply")->assertStatus(422);

        Sanctum::actingAs($this->supervisor());
        $this->postJson("/api/v1/admissions/{$admissionId}/reject", [
            'remarks' => 'Missing requirements.',
        ])->assertOk()
            ->assertJsonPath('admission.status', 'rejected');

        // Rejected applications cannot be approved/rejected again.
        $this->postJson("/api/v1/admissions/{$admissionId}/approve")->assertStatus(422);
        $this->postJson("/api/v1/admissions/{$admissionId}/reject")->assertStatus(422);

        // Trainee can re-apply, moving the application back to pending.
        Sanctum::actingAs($traineeUser);
        $this->postJson("/api/v1/programmes/{$programme->id}/apply")
            ->assertOk()
            ->assertJsonPath('admission.status', 'pending');

        $this->assertDatabaseHas('trainee_admissions', [
            'id' => $admissionId,
            'status' => 'pending',
        ]);
    }

    public function test_admin_created_trainee_user_is_provisioned_and_inactive_programme_stays_hidden(): void
    {
        $role = Role::where('slug', 'etc_trainee')->firstOrFail();
        $programme = $this->programme();

        $inactive = Programme::create([
            'code' => 'HIDDEN-001',
            'name' => 'Hidden Draft Programme',
            'total_training_days' => 5,
            'status' => 'draft',
            'is_active' => false,
            'created_by' => $this->admin()->id,
        ]);

        Sanctum::actingAs($this->admin());

        $created = $this->postJson('/api/v1/users', [
            'name' => 'Provisioned Trainee',
            'first_name' => 'Provisioned',
            'last_name' => 'Trainee',
            'email' => 'provisioned.trainee@cdrrmd.gov.ph',
            'role_id' => $role->id,
            'password' => 'Provisioned@12345',
            'password_confirmation' => 'Provisioned@12345',
        ]);
        $created->assertCreated();

        $newUser = User::where('email', 'provisioned.trainee@cdrrmd.gov.ph')->firstOrFail();
        $this->assertNotNull($newUser->trainee);

        // Admin-provisioned accounts must rotate their initial password first.
        $newUser->forceFill(['must_change_password' => false])->save();

        Sanctum::actingAs($newUser);

        $this->postJson("/api/v1/programmes/{$programme->id}/apply")->assertCreated();

        $this->getJson('/api/v1/programmes')
            ->assertOk()
            ->assertJsonFragment(['id' => $programme->id])
            ->assertJsonMissing(['id' => $inactive->id]);

        $this->getJson("/api/v1/programmes/{$inactive->id}")->assertForbidden();
        $this->postJson("/api/v1/programmes/{$inactive->id}/apply")
            ->assertStatus(422)
            ->assertJsonPath('message', 'This programme is not open for applications.');
    }

    public function test_trainee_can_browse_and_apply_without_the_programs_view_permission_row(): void
    {
        // Deployments keep their existing role_permissions rows; browsing must
        // not silently break when the stored permission set is out of date.
        $role = Role::where('slug', 'etc_trainee')->firstOrFail();
        $programsView = Permission::where('slug', 'programs.view')->value('id');
        $role->permissions()->detach($programsView);

        $traineeUser = $this->createBareTraineeUser('no-permission.trainee@cdrrmd.gov.ph');
        Sanctum::actingAs($traineeUser);

        $programme = $this->programme();

        $this->getJson('/api/v1/programmes')
            ->assertOk()
            ->assertJsonFragment(['id' => $programme->id]);

        $this->getJson("/api/v1/programmes/{$programme->id}")
            ->assertOk()
            ->assertJsonPath('programme.id', $programme->id);

        $this->postJson("/api/v1/programmes/{$programme->id}/apply")
            ->assertCreated()
            ->assertJsonPath('admission.status', 'pending');

        // No administrative capability leaks through the browsing policy.
        $this->getJson('/api/v1/users')->assertForbidden();
        $this->postJson('/api/v1/programmes', [
            'code' => 'HACK-002',
            'name' => 'Unauthorised programme',
            'total_training_days' => 13,
        ])->assertForbidden();
    }

    public function test_non_trainee_cannot_apply_to_a_programme(): void
    {
        $programme = $this->programme();

        foreach ([$this->supervisor(), $this->admin()] as $staff) {
            Sanctum::actingAs($staff);

            $this->postJson("/api/v1/programmes/{$programme->id}/apply")->assertForbidden();
        }
    }

    public function test_fresh_trainee_portal_endpoints_never_return_forbidden(): void
    {
        $traineeUser = $this->createBareTraineeUser('fresh.portal@cdrrmd.gov.ph');
        Sanctum::actingAs($traineeUser);

        $endpoints = [
            '/api/v1/user',
            '/api/v1/programmes',
            '/api/v1/my/sidebar',
            '/api/v1/my/dashboard',
            '/api/v1/my/program',
            '/api/v1/my/schedule',
            '/api/v1/my/materials',
            '/api/v1/my/assessments',
            '/api/v1/my/evaluation',
            '/api/v1/my/competencies',
            '/api/v1/my/attendance',
            '/api/v1/my/history',
            '/api/v1/my/daily-journals',
        ];

        foreach ($endpoints as $endpoint) {
            // Before admission the portal resources legitimately answer 404,
            // but a newly created trainee must never be refused with 403.
            $this->assertNotSame(403, $this->getJson($endpoint)->status(), "{$endpoint} returned 403");
        }
    }
}
