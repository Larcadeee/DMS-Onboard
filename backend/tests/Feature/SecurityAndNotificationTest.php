<?php

namespace Tests\Feature;

use App\Models\Notification;
use App\Models\Programme;
use App\Models\Role;
use App\Models\Trainee;
use App\Models\TraineeAdmission;
use App\Models\User;
use App\Services\TraineeProfileService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SecurityAndNotificationTest extends TestCase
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
    private function bareTrainee(string $email = 'security.trainee@cdrrmd.gov.ph'): array
    {
        $role = Role::where('slug', 'etc_trainee')->firstOrFail();

        $user = User::create([
            'name' => 'Security Trainee',
            'first_name' => 'Security',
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

    public function test_new_application_notifies_supervisors_and_admins_and_approval_notifies_the_trainee(): void
    {
        [$traineeUser, $trainee] = $this->bareTrainee();
        $programme = Programme::where('code', 'ETC-ONB-2026')->firstOrFail();
        $supervisor = $this->user('supervisor@cdrrmd.gov.ph');
        $admin = $this->user('admin@cdrrmd.gov.ph');

        Sanctum::actingAs($traineeUser);
        $this->postJson("/api/v1/programmes/{$programme->id}/apply")->assertCreated();

        foreach ([$supervisor, $admin] as $recipient) {
            $notification = Notification::where('user_id', $recipient->id)
                ->where('type', 'admission')
                ->where('message', 'like', "%{$trainee->trainee_number}%")
                ->latest('id')
                ->first();

            $this->assertNotNull($notification, "Missing admission notification for {$recipient->email}");
            $this->assertStringContainsString("programme={$programme->id}", $notification->link);
            $this->assertStringContainsString('tab=admissions', $notification->link);
        }

        $admission = TraineeAdmission::where('trainee_id', $trainee->id)->firstOrFail();

        Sanctum::actingAs($supervisor);
        $this->postJson("/api/v1/admissions/{$admission->id}/approve")->assertOk();

        $this->assertDatabaseHas('notifications', [
            'user_id' => $traineeUser->id,
            'title' => 'Application approved',
            'link' => '/trainee/onboarding',
        ]);
    }

    public function test_only_supervisors_and_admins_hold_evaluation_permissions(): void
    {
        $trainer = $this->user('trainer@cdrrmd.gov.ph');
        $supervisor = $this->user('supervisor@cdrrmd.gov.ph');
        $admin = $this->user('admin@cdrrmd.gov.ph');

        $this->assertFalse($trainer->hasPermission('competencies.evaluate'));
        $this->assertFalse($trainer->hasPermission('assessments.evaluate'));
        $this->assertTrue($supervisor->hasPermission('competencies.evaluate'));
        $this->assertTrue($admin->hasPermission('competencies.evaluate'));

        Sanctum::actingAs($trainer);
        $this->postJson('/api/v1/competency-evaluations', [])->assertForbidden();
    }

    public function test_trainee_self_evaluation_endpoint_is_no_longer_available(): void
    {
        [$traineeUser] = $this->bareTrainee('no.self.eval@cdrrmd.gov.ph');

        Sanctum::actingAs($traineeUser);

        // Evaluation writes are restricted to Supervisors/Admins through the
        // staff endpoints; the trainee self-evaluation route was removed.
        $this->putJson('/api/v1/my/evaluation/1', ['rating' => 4])->assertNotFound();
    }

    public function test_supervisor_lookup_only_returns_supervisor_accounts(): void
    {
        $supervisor = $this->user('supervisor@cdrrmd.gov.ph');
        $this->assertSame('training_supervisor', $supervisor->role?->slug);

        Sanctum::actingAs($this->user('admin@cdrrmd.gov.ph'));

        $ids = collect($this->getJson('/api/v1/lookups/users?role=training_supervisor')->assertOk()->json())
            ->pluck('id')
            ->sort()
            ->values();

        $expected = User::whereHas('role', fn ($query) => $query->where('slug', 'training_supervisor'))
            ->where('is_active', true)
            ->pluck('id')
            ->sort()
            ->values();

        $this->assertEquals($expected->all(), $ids->all());
        $this->assertFalse($ids->contains($this->user('admin@cdrrmd.gov.ph')->id));
        $this->assertFalse($ids->contains($this->user('trainee.ana@cdrrmd.gov.ph')->id));
    }
}
