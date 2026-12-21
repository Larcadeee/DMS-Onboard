<?php

namespace Tests\Feature;

use App\Models\DailyJournal;
use App\Models\Programme;
use App\Models\Role;
use App\Models\TraineeAdmission;
use App\Models\TraineeEnrollment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Trainee portal endpoints must serve programme-workflow trainees (not only
 * the legacy Enrollment records) and must answer with empty payloads instead
 * of 404s when a trainee has no records yet.
 */
class TraineePortalEndpointsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    private function traineeUser(string $email = 'portal.trainee@cdrrmd.gov.ph'): User
    {
        $role = Role::where('slug', 'etc_trainee')->firstOrFail();

        return User::create([
            'name' => 'Portal Trainee',
            'first_name' => 'Portal',
            'last_name' => 'Trainee',
            'email' => $email,
            'password' => Hash::make('Trainee@12345'),
            'role_id' => $role->id,
            'account_status' => User::STATUS_ACTIVE,
            'is_active' => true,
            'must_change_password' => false,
        ]);
    }

    private function enrol(User $user): TraineeEnrollment
    {
        $programme = Programme::where('code', 'ETC-ONB-2026')->firstOrFail();

        Sanctum::actingAs($user);
        $this->postJson("/api/v1/programmes/{$programme->id}/apply")->assertCreated();

        $supervisor = User::where('email', 'supervisor@cdrrmd.gov.ph')->firstOrFail();
        Sanctum::actingAs($supervisor);

        $admission = TraineeAdmission::where('trainee_id', $user->fresh()->trainee->id)->firstOrFail();
        $this->postJson("/api/v1/admissions/{$admission->id}/approve")->assertOk();

        return TraineeEnrollment::where('admission_id', $admission->id)->firstOrFail();
    }

    public function test_programme_trainee_portal_endpoints_return_expected_payloads(): void
    {
        $user = $this->traineeUser();
        $enrollment = $this->enrol($user);

        DailyJournal::create([
            'enrollment_id' => $enrollment->id,
            'training_day' => 1,
            'journal_date' => now()->toDateString(),
            'accomplishments' => 'Completed the orientation activity.',
            'status' => 'submitted',
            'submitted_at' => now(),
        ]);

        Sanctum::actingAs($user->fresh());

        $this->getJson('/api/v1/my/sidebar')
            ->assertOk()
            ->assertJsonStructure(['day', 'days_total', 'current_activity_id', 'cohort']);

        $this->getJson('/api/v1/my/evaluation')
            ->assertOk()
            ->assertJsonStructure([
                'enrollment' => ['id', 'enrollment_number', 'status', 'programme'],
                'cohort' => ['programme', 'day', 'days_total'],
                'criteria',
                'readiness' => ['practical_completed', 'practical_total', 'assessments_passed', 'assessments_total', 'self_rated', 'criteria_total', 'mentor_rated'],
                'review_session',
            ]);

        $this->getJson('/api/v1/my/competencies')
            ->assertOk()
            ->assertJsonStructure(['evaluations']);

        $this->getJson('/api/v1/my/assessments')
            ->assertOk()
            ->assertJsonStructure([
                'assessments',
                'summary' => ['total', 'passed', 'pending', 'average_score', 'passing_threshold', 'next_due'],
            ]);

        $this->getJson('/api/v1/my/daily-journals')
            ->assertOk()
            ->assertJsonStructure([
                'journals',
                'summary' => ['current_day', 'submitted', 'reviewed', 'total', 'streak', 'due_today', 'today_status', 'this_week_submitted', 'prompt', 'latest_feedback'],
                'cohort' => ['programme', 'mentor', 'phase', 'day', 'days_total'],
                'days',
            ])
            ->assertJsonFragment(['accomplishments' => 'Completed the orientation activity.']);

        $this->getJson('/api/v1/my/history')
            ->assertOk()
            ->assertJsonStructure(['history' => [['enrollment_id', 'program', 'status', 'progress']]]);

        $this->getJson('/api/v1/my/attendance')
            ->assertOk()
            ->assertJsonStructure(['attendance', 'summary' => ['total', 'present', 'absent', 'late', 'excused']]);

        $this->getJson('/api/v1/my/materials')
            ->assertOk()
            ->assertJsonStructure(['materials']);
    }

    public function test_programme_trainee_can_save_and_submit_a_daily_journal(): void
    {
        $user = $this->traineeUser('journal.writer@cdrrmd.gov.ph');
        $this->enrol($user);

        Sanctum::actingAs($user->fresh());

        $this->putJson('/api/v1/my/daily-journals/1', [
            'accomplishments' => 'Handled a simulated dispatch call.',
            'lessons_learned' => 'Radio protocol order matters.',
            'submit' => true,
        ])->assertOk()
            ->assertJsonPath('journal.status', 'submitted');

        $this->getJson('/api/v1/my/daily-journals')
            ->assertOk()
            ->assertJsonFragment(['accomplishments' => 'Handled a simulated dispatch call.'])
            ->assertJsonPath('summary.submitted', 1);
    }

    public function test_trainee_without_records_gets_empty_payloads_instead_of_404(): void
    {
        $user = $this->traineeUser('no.records.trainee@cdrrmd.gov.ph');
        Sanctum::actingAs($user);

        $this->getJson('/api/v1/my/sidebar')
            ->assertOk()
            ->assertJsonPath('current_activity_id', null);

        $this->getJson('/api/v1/my/evaluation')
            ->assertOk()
            ->assertJsonPath('criteria', [])
            ->assertJsonPath('readiness.criteria_total', 0);

        $this->getJson('/api/v1/my/competencies')
            ->assertOk()
            ->assertJsonPath('evaluations', []);

        $this->getJson('/api/v1/my/assessments')
            ->assertOk()
            ->assertJsonPath('assessments', [])
            ->assertJsonPath('summary.total', 0);

        $this->getJson('/api/v1/my/daily-journals')
            ->assertOk()
            ->assertJsonPath('journals', []);

        $this->getJson('/api/v1/my/history')
            ->assertOk()
            ->assertJsonPath('history', []);
    }

    public function test_portal_records_are_scoped_to_the_authenticated_trainee(): void
    {
        $owner = $this->traineeUser('portal.owner@cdrrmd.gov.ph');
        $enrollment = $this->enrol($owner);

        DailyJournal::create([
            'enrollment_id' => $enrollment->id,
            'training_day' => 2,
            'journal_date' => now()->toDateString(),
            'accomplishments' => 'Owner-only journal entry.',
            'status' => 'submitted',
            'submitted_at' => now(),
        ]);

        $other = $this->traineeUser('portal.other@cdrrmd.gov.ph');
        Sanctum::actingAs($other);

        $this->getJson('/api/v1/my/daily-journals')
            ->assertOk()
            ->assertJsonPath('journals', [])
            ->assertJsonMissing(['accomplishments' => 'Owner-only journal entry.']);

        $this->getJson('/api/v1/my/competencies')
            ->assertOk()
            ->assertJsonPath('evaluations', []);
    }
}
