<?php

namespace Tests\Feature;

use App\Models\Programme;
use App\Models\ProgrammeActivity;
use App\Models\ProgrammeActivitySchedule;
use App\Models\ProgrammePhase;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class TraineeProgrammePortalTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    private function traineeUser(): User
    {
        return User::where('email', 'trainee.ana@cdrrmd.gov.ph')->firstOrFail();
    }

    public function test_trainee_program_returns_full_phase_module_and_day_structure(): void
    {
        Sanctum::actingAs($this->traineeUser());

        $response = $this->getJson('/api/v1/my/program');

        $response->assertOk()
            ->assertJsonCount(8, 'phases')
            ->assertJsonCount(13, 'days')
            ->assertJsonStructure([
                'trainee',
                'enrollment' => ['id', 'enrollment_number', 'status', 'programme' => ['id', 'code', 'name', 'total_training_days']],
                'cohort' => ['day', 'days_total', 'programme', 'phase', 'week', 'weeks_total'],
                'phases' => [[
                    'id',
                    'phase_number',
                    'programme_phase_number',
                    'name',
                    'description',
                    'start_day',
                    'end_day',
                    'completed_modules',
                    'is_completed',
                    'modules' => [[
                        'id',
                        'code',
                        'title',
                        'training_day',
                        'activity_type',
                        'activity_status',
                        'is_completed',
                        'steps_total',
                        'steps_completed',
                        'due_date',
                        'process_owner',
                    ]],
                ]],
                'days' => [[
                    'day',
                    'activities_total',
                    'activities_completed',
                    'is_complete',
                    'is_current',
                    'activity_ids',
                ]],
                'current_day',
                'progress' => ['progress', 'modules_completed', 'modules_total'],
                'summary' => [
                    'activities_total',
                    'activities_completed',
                    'days_total',
                    'days_completed',
                    'phases_total',
                ],
            ]);

        $phases = collect($response->json('phases'));
        $this->assertCount(87, $phases->flatMap(fn ($phase) => $phase['modules']));
        $this->assertTrue($phases->every(fn ($phase) => is_array($phase['modules'])));
        $this->assertTrue($phases->every(fn ($phase) => ! empty($phase['modules'])));
        $this->assertSame(87, $response->json('summary.activities_total'));
        $this->assertSame(13, $response->json('summary.days_total'));
        $this->assertSame(9, $response->json('current_day'));
        $this->assertSame('Emergency Telecommunicator Onboarding Programme', $response->json('enrollment.programme.name'));

        $phaseOne = $phases->firstWhere('phase_number', 1);
        $this->assertSame(1, $phaseOne['start_day']);
        $this->assertSame(3, $phaseOne['end_day']);
        $this->assertSame(17, count($phaseOne['modules']));

        $dayOne = collect($response->json('days'))->firstWhere('day', 1);
        $this->assertNotEmpty($dayOne['activity_ids']);
        $this->assertTrue($dayOne['is_complete']);
        $this->assertFalse($dayOne['is_current']);

        $dayNine = collect($response->json('days'))->firstWhere('day', 9);
        $this->assertNotEmpty($dayNine['activity_ids']);
        $this->assertTrue($dayNine['is_current']);
        $this->assertFalse($dayNine['is_complete']);
    }

    public function test_trainee_activity_details_include_activity_assignment_materials_and_navigation(): void
    {
        Sanctum::actingAs($this->traineeUser());

        $activity = ProgrammeActivity::where('code', 'M-003')->firstOrFail();

        $response = $this->getJson("/api/v1/my/activities/{$activity->id}");

        $response->assertOk()
            ->assertJsonStructure([
                'activity' => [
                    'id',
                    'code',
                    'title',
                    'description',
                    'learning_objectives',
                    'activity_type',
                    'location',
                    'verification_method',
                    'due_date',
                    'estimated_minutes',
                    'remarks',
                    'materials' => [['id', 'title', 'original_filename', 'mime_type', 'document_type']],
                    'competencies',
                    'assessments',
                ],
                'assignment' => ['id', 'status', 'checklist', 'started_at', 'completed_at', 'remarks'],
                'steps',
                'attempts',
                'programme' => ['day', 'days_total', 'phase_number', 'phase_name', 'process_owner'],
                'next_activity_id',
                'previous_activity_id',
            ])
            ->assertJsonPath('activity.id', $activity->id)
            ->assertJsonPath('activity.code', 'M-003')
            ->assertJsonPath('programme.day', 1)
            ->assertJsonPath('programme.phase_name', 'Organizational Familiarization')
            ->assertJsonPath('assignment.status', 'completed');

        $this->assertNotEmpty($response->json('activity.materials'));
        $this->assertIsArray($response->json('activity.materials'));
        $this->assertIsArray($response->json('activity.competencies'));
        $this->assertIsArray($response->json('activity.assessments'));
        $this->assertIsArray($response->json('steps'));
        $this->assertIsArray($response->json('attempts'));
    }

    public function test_trainee_can_update_checklist_and_complete_an_activity(): void
    {
        Sanctum::actingAs($this->traineeUser());

        $programme = Programme::where('code', 'ETC-ONB-2026')->firstOrFail();
        $phase = ProgrammePhase::where('programme_id', $programme->id)->where('phase_number', 7)->firstOrFail();

        $activity = ProgrammeActivity::create([
            'programme_id' => $programme->id,
            'phase_id' => $phase->id,
            'code' => 'TEST-STEP-001',
            'title' => 'Temporary step-based activity',
            'description' => 'Used to verify trainee activity checklist updates.',
            'activity_steps' => ['Confirm radio channel', 'Log incident reference'],
            'activity_type' => 'deployment',
            'location' => 'Dispatch Operations Floor',
            'verification_method' => 'Mentor sign-off',
            'sort_order' => 99,
            'is_required' => true,
            'is_active' => true,
        ]);
        ProgrammeActivitySchedule::create([
            'programme_id' => $programme->id,
            'activity_id' => $activity->id,
            'training_day' => 13,
            'sort_order' => 99,
        ]);

        $detail = $this->getJson("/api/v1/my/activities/{$activity->id}");
        $detail->assertOk()
            ->assertJsonCount(2, 'steps')
            ->assertJsonPath('steps.0.title', 'Confirm radio channel')
            ->assertJsonPath('steps.0.completed', false)
            ->assertJsonPath('assignment.status', 'not_started');

        $partial = $this->putJson("/api/v1/my/activities/{$activity->id}", [
            'checklist' => [true, false],
        ]);
        $partial->assertOk()
            ->assertJsonPath('assignment.status', 'in_progress')
            ->assertJsonPath('assignment.checklist', [true, false]);

        $updated = $this->getJson("/api/v1/my/activities/{$activity->id}");
        $updated->assertOk()
            ->assertJsonPath('steps.0.completed', true)
            ->assertJsonPath('steps.1.completed', false)
            ->assertJsonPath('assignment.status', 'in_progress');

        $completed = $this->putJson("/api/v1/my/activities/{$activity->id}", [
            'complete' => true,
            'checklist' => [true, true],
        ]);
        $completed->assertOk()
            ->assertJsonPath('assignment.status', 'completed')
            ->assertJsonPath('assignment.checklist', [true, true]);

        $this->assertNotNull($completed->json('assignment.completed_at'));

        // Completed activities are locked from further trainee edits.
        $this->putJson("/api/v1/my/activities/{$activity->id}", [
            'checklist' => [false, false],
        ])->assertStatus(409);
    }

    public function test_trainee_cannot_access_activity_from_another_programme(): void
    {
        Sanctum::actingAs($this->traineeUser());
        $admin = User::where('email', 'admin@cdrrmd.gov.ph')->firstOrFail();

        $otherProgramme = Programme::create([
            'code' => 'OTHER-PROG-001',
            'name' => 'Other Programme',
            'total_training_days' => 13,
            'status' => 'active',
            'is_active' => true,
            'created_by' => $admin->id,
        ]);
        $otherPhase = ProgrammePhase::create([
            'programme_id' => $otherProgramme->id,
            'phase_number' => 1,
            'name' => 'Other Phase',
            'sort_order' => 1,
            'is_active' => true,
        ]);
        $otherActivity = ProgrammeActivity::create([
            'programme_id' => $otherProgramme->id,
            'phase_id' => $otherPhase->id,
            'code' => 'OTHER-ACT-001',
            'title' => 'Other programme activity',
            'activity_type' => 'training',
            'sort_order' => 1,
            'is_required' => true,
            'is_active' => true,
        ]);
        ProgrammeActivitySchedule::create([
            'programme_id' => $otherProgramme->id,
            'activity_id' => $otherActivity->id,
            'training_day' => 1,
            'sort_order' => 1,
        ]);

        $this->getJson("/api/v1/my/activities/{$otherActivity->id}")->assertForbidden();
        $this->putJson("/api/v1/my/activities/{$otherActivity->id}", [
            'complete' => true,
        ])->assertForbidden();
    }

    public function test_unauthenticated_requests_to_trainee_activity_routes_are_rejected(): void
    {
        $activity = ProgrammeActivity::where('code', 'M-003')->firstOrFail();

        $this->getJson('/api/v1/my/program')->assertUnauthorized();
        $this->getJson("/api/v1/my/activities/{$activity->id}")->assertUnauthorized();
        $this->putJson("/api/v1/my/activities/{$activity->id}", ['complete' => true])->assertUnauthorized();
        $this->getJson('/api/v1/my/activities/999999')->assertUnauthorized();
    }
}
