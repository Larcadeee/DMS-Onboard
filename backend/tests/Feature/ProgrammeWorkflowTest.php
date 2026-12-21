<?php

namespace Tests\Feature;

use App\Models\Programme;
use App\Models\ProgrammeActivity;
use App\Models\ProgrammePhase;
use App\Models\TraineeActivityProgress;
use App\Models\TraineeEnrollment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProgrammeWorkflowTest extends TestCase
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

    public function test_programme_show_returns_all_phases_days_and_activity_details(): void
    {
        Sanctum::actingAs($this->admin());
        $programme = Programme::where('code', 'ETC-ONB-2026')->firstOrFail();

        $response = $this->getJson("/api/v1/programmes/{$programme->id}");

        $response->assertOk()->assertJsonCount(8, 'phases');

        $phases = collect($response->json('phases'));
        $days = $phases->flatMap(fn ($phase) => $phase['training_days'])->unique()->sort()->values()->all();
        $this->assertSame(range(1, 13), $days);

        $activities = $phases->flatMap(fn ($phase) => $phase['activities']);
        $this->assertCount(87, $activities);

        $activity = $activities->firstWhere('code', 'M-003');
        $this->assertNotNull($activity);
        foreach ([
            'description', 'remarks', 'learning_objectives', 'activity_steps',
            'verification_method', 'resource_link', 'duration_hours',
            'estimated_minutes', 'is_active', 'scheduled_days', 'materials',
        ] as $key) {
            $this->assertArrayHasKey($key, $activity, "Missing activity field: {$key}");
        }
        $this->assertNotEmpty($activity['materials']);

        // Unspecified durations must be returned as null, never coerced to 0.
        $this->assertTrue($activities->contains(fn ($item) => $item['duration_hours'] === null));
        $this->assertFalse($activities->contains(fn ($item) => $item['duration_hours'] === 0));
    }

    public function test_monitor_endpoints_return_real_progress_for_admin_and_supervisor(): void
    {
        $enrollment = TraineeEnrollment::orderBy('id')->firstOrFail();

        foreach ([$this->admin(), $this->supervisor()] as $user) {
            Sanctum::actingAs($user);

            $list = $this->getJson('/api/v1/monitor/progress');
            $list->assertOk()->assertJsonCount(3, 'data');

            $row = collect($list->json('data'))->firstWhere('id', $enrollment->id);
            $this->assertNotNull($row);
            $this->assertSame('Ana Reyes', $row['trainee']['name']);
            $this->assertSame(9, $row['current_day']);
            $this->assertStringContainsString('Practical Exercises', $row['current_phase']);
            $this->assertNotNull($row['expected_completion_date']);
            $this->assertArrayHasKey('progress_percent', $row);
            $this->assertArrayHasKey('is_overdue', $row);

            $detail = $this->getJson("/api/v1/monitor/enrollments/{$enrollment->id}");
            $detail->assertOk();
            $detail->assertJsonCount(13, 'schedule.schedule');
            $detail->assertJsonPath('schedule.current_day', 9);
            $detail->assertJsonPath('schedule.current_phase.phase_number', 5);
            $detail->assertJsonStructure([
                'enrollment' => ['activity_progress', 'phase_progress'],
                'schedule' => ['schedule', 'summary'],
                'progress' => ['progress', 'modules_total', 'modules_completed', 'outstanding'],
            ]);

            // Filters must work on the same endpoint.
            $filtered = $this->getJson('/api/v1/monitor/progress?status=ongoing&search=Ana');
            $filtered->assertOk()->assertJsonCount(1, 'data');
        }
    }

    public function test_trainee_cannot_access_monitor_or_programme_write_routes(): void
    {
        Sanctum::actingAs(User::where('email', 'trainee.ana@cdrrmd.gov.ph')->firstOrFail());

        $this->getJson('/api/v1/monitor/progress')->assertForbidden();
        $this->postJson('/api/v1/programmes', [
            'code' => 'NOPE-001',
            'name' => 'Not allowed',
            'total_training_days' => 13,
        ])->assertForbidden();
    }

    public function test_activity_crud_archives_activity_without_deleting_progress_rows(): void
    {
        Sanctum::actingAs($this->admin());
        $phase = ProgrammePhase::where('phase_number', 1)->firstOrFail();
        $enrollment = TraineeEnrollment::orderBy('id')->firstOrFail();

        $created = $this->postJson("/api/v1/programme-phases/{$phase->id}/activities", [
            'code' => 'TEST-ACT-001',
            'title' => 'Temporary test activity',
            'description' => 'Created by automated test.',
            'remarks' => 'Test remark',
            'learning_objectives' => ['Objective one', 'Objective two'],
            'activity_steps' => ['Step one', 'Step two'],
            'activity_type' => 'training',
            'verification_method' => 'Attendance',
            'resource_link' => 'REFERENCE',
            'duration_hours' => null,
            'training_days' => [2, 3],
            'is_required' => true,
            'is_active' => true,
            'sort_order' => 99,
        ]);
        $created->assertCreated();
        $activityId = $created->json('activity.id');

        $this->assertDatabaseHas('programme_activities', [
            'id' => $activityId,
            'duration_hours' => null,
        ]);
        $this->assertDatabaseHas('programme_activity_schedules', [
            'activity_id' => $activityId,
            'training_day' => 2,
        ]);

        $updated = $this->putJson("/api/v1/programme-activities/{$activityId}", [
            'code' => 'TEST-ACT-001',
            'title' => 'Updated test activity',
            'description' => 'Updated description.',
            'remarks' => null,
            'learning_objectives' => ['Objective one'],
            'activity_steps' => ['Step one'],
            'activity_type' => 'training',
            'verification_method' => 'Attendance',
            'resource_link' => 'REFERENCE',
            'duration_hours' => null,
            'training_days' => [4],
            'is_required' => true,
            'is_active' => true,
            'sort_order' => 99,
        ]);
        $updated->assertOk();
        $this->assertDatabaseHas('programme_activity_schedules', [
            'activity_id' => $activityId,
            'training_day' => 4,
        ]);
        $this->assertDatabaseMissing('programme_activity_schedules', [
            'activity_id' => $activityId,
            'training_day' => 2,
        ]);

        $progress = TraineeActivityProgress::create([
            'enrollment_id' => $enrollment->id,
            'activity_id' => $activityId,
            'status' => 'in_progress',
            'checklist' => [],
        ]);

        $this->deleteJson("/api/v1/programme-activities/{$activityId}")->assertOk();

        $this->assertSoftDeleted('programme_activities', ['id' => $activityId]);
        $this->assertDatabaseHas('trainee_activity_progress', [
            'id' => $progress->id,
            'activity_id' => $activityId,
        ]);
        $this->assertSame('in_progress', $progress->fresh()->status);
    }

    public function test_programme_and_phase_archiving_preserves_historical_trainee_records(): void
    {
        Sanctum::actingAs($this->admin());
        $programme = Programme::where('code', 'ETC-ONB-2026')->firstOrFail();
        $phase = ProgrammePhase::where('phase_number', 1)->firstOrFail();

        $progressCount = TraineeActivityProgress::count();
        $phaseActivityIds = $phase->activities()->pluck('id')->all();

        $this->deleteJson("/api/v1/programme-phases/{$phase->id}")->assertOk();
        $this->assertSoftDeleted('programme_phases', ['id' => $phase->id]);
        foreach ($phaseActivityIds as $activityId) {
            $this->assertSoftDeleted('programme_activities', ['id' => $activityId]);
        }
        $this->assertSame($progressCount, TraineeActivityProgress::count());
        $this->assertSame(3, TraineeEnrollment::count());

        $this->deleteJson("/api/v1/programmes/{$programme->id}")->assertOk();
        $this->assertSoftDeleted('programmes', ['id' => $programme->id]);
        $this->assertSame(3, TraineeEnrollment::count());
        $this->assertSame($progressCount, TraineeActivityProgress::count());
        $this->assertNotNull(TraineeEnrollment::firstOrFail()->programme);
    }
}
