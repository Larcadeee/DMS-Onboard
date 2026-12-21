<?php

namespace Database\Seeders;

use App\Models\Programme;
use App\Models\Trainee;
use App\Models\TraineeAdmission;
use App\Models\TraineeEnrollment;
use App\Models\TraineeActivityProgress;
use App\Models\TraineePhaseProgress;
use App\Models\ProgrammeActivity;
use App\Models\ProgrammePhase;
use App\Models\User;
use App\Models\Role;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;

class TraineeOnboardingSeeder extends Seeder
{
    public function run(): void
    {
        $programme = Programme::where('code', 'ETC-ONB-2026')->first();
        abort_unless($programme, 'Programme ETC-ONB-2026 not found.');

        $supervisor = User::where('email', 'supervisor@cdrrmd.gov.ph')->first();
        $trainer = User::where('email', 'trainer@cdrrmd.gov.ph')->first();

        $trainees = Trainee::with('user')->get();

        foreach ($trainees as $trainee) {
            // Create admission
            $admission = TraineeAdmission::updateOrCreate(
                ['trainee_id' => $trainee->id, 'programme_id' => $programme->id],
                [
                    'admitted_by' => $supervisor?->id,
                    'admission_date' => now()->subDays(4)->toDateString(),
                    'status' => 'admitted',
                    'admitted_at' => now()->subDays(4),
                ]
            );

            // Create enrollment
            $firstPhase = $programme->phases()->where('is_active', true)->orderBy('sort_order')->first();

            $enrollment = TraineeEnrollment::updateOrCreate(
                ['admission_id' => $admission->id],
                [
                    'enrollment_number' => 'ENR-' . now()->format('Ymd') . '-' . str_pad((string) $trainee->id, 4, '0', STR_PAD_LEFT),
                    'trainee_id' => $trainee->id,
                    'programme_id' => $programme->id,
                    'current_phase_id' => $firstPhase?->id,
                    'assigned_trainer_id' => $trainer?->id,
                    'assigned_supervisor_id' => $supervisor?->id,
                    'status' => 'ongoing',
                    'enrolled_at' => now(),
                    'started_at' => now()->subDays(4),
                ]
            );

            // Initialize activity progress for all activities
            $programme->activities()
                ->where('is_active', true)
                ->get()
                ->each(function ($activity) use ($enrollment) {
                    TraineeActivityProgress::firstOrCreate(
                        ['enrollment_id' => $enrollment->id, 'activity_id' => $activity->id],
                        ['status' => 'not_started', 'checklist' => []]
                    );
                });

            // Initialize phase progress
            $programme->phases()
                ->where('is_active', true)
                ->get()
                ->each(function ($phase) use ($enrollment) {
                    TraineePhaseProgress::firstOrCreate(
                        ['enrollment_id' => $enrollment->id, 'phase_id' => $phase->id],
                        ['status' => 'not_started']
                    );
                });

            // Set first phase as in_progress
            if ($firstPhase) {
                TraineePhaseProgress::where('enrollment_id', $enrollment->id)
                    ->where('phase_id', $firstPhase->id)
                    ->update(['status' => 'in_progress', 'started_at' => now()]);
            }

            // Mark some activities as completed for demo purposes (Ana - day 8, Ben - day 22, Carla - day 26)
            $userEmail = $trainee->user->email;
            $completedDays = match ($userEmail) {
                'trainee.ana@cdrrmd.gov.ph' => 8,
                'trainee.ben@cdrrmd.gov.ph' => 22,
                'trainee.carla@cdrrmd.gov.ph' => 26,
                default => 0,
            };

            if ($completedDays > 0) {
                $completedDays = min($completedDays, $programme->total_training_days);
                $activities = $programme->activities()
                    ->where('is_active', true)
                    ->whereHas('schedules', fn ($q) => $q->where('training_day', '<=', $completedDays))
                    ->get();

                foreach ($activities as $activity) {
                    $progress = TraineeActivityProgress::where('enrollment_id', $enrollment->id)
                        ->where('activity_id', $activity->id)
                        ->first();

                    if ($progress) {
                        $progress->update([
                            'status' => 'completed',
                            'completed_at' => now()->subDays(random_int(1, 5)),
                            'completed_by' => $trainer?->id,
                            'checklist' => array_fill(0, count($activity->activity_steps ?? []), true),
                        ]);
                    }
                }

                // Update phase progress
                $phases = $programme->phases()
                    ->where('is_active', true)
                    ->whereHas('activities', fn ($q) => $q->whereHas('schedules', fn ($sq) => $sq->where('training_day', '<=', $completedDays)))
                    ->get();

                foreach ($phases as $phase) {
                    $phaseActivities = $phase->activities()->where('is_active', true)->pluck('id');
                    $allComplete = $phaseActivities->isNotEmpty()
                        && $phaseActivities->every(fn ($id) => TraineeActivityProgress::where('enrollment_id', $enrollment->id)
                            ->where('activity_id', $id)
                            ->where('status', 'completed')
                            ->exists());

                    if ($allComplete) {
                        TraineePhaseProgress::where('enrollment_id', $enrollment->id)
                            ->where('phase_id', $phase->id)
                            ->update([
                                'status' => 'completed',
                                'completed_at' => now()->subDays(random_int(1, 3)),
                            ]);
                    } elseif (! $allComplete && $phaseActivities->isNotEmpty()) {
                        TraineePhaseProgress::where('enrollment_id', $enrollment->id)
                            ->where('phase_id', $phase->id)
                            ->update([
                                'status' => 'in_progress',
                                'started_at' => now()->subDays(random_int(1, 10)),
                            ]);
                    }
                }

                // Update current phase to the first phase still in progress
                // (falls back to the final phase once everything is complete).
                $currentPhase = $programme->phases()
                    ->where('is_active', true)
                    ->orderBy('sort_order')
                    ->get()
                    ->first(function ($phase) use ($enrollment) {
                        $status = TraineePhaseProgress::where('enrollment_id', $enrollment->id)
                            ->where('phase_id', $phase->id)
                            ->value('status');

                        return ! in_array($status, ['completed', 'approved'], true);
                    });

                if ($currentPhase) {
                    $enrollment->update(['current_phase_id' => $currentPhase->id]);
                }
            }

            // Create daily journals for completed days
            for ($day = 1; $day <= min($completedDays, 13); $day++) {
                \App\Models\DailyJournal::updateOrCreate(
                    ['enrollment_id' => $enrollment->id, 'training_day' => $day],
                    [
                        'journal_date' => now()->subDays($completedDays - $day)->toDateString(),
                        'accomplishments' => "Completed the scheduled activities for Day {$day}.",
                        'activities_attended' => 'Programme activities for the day.',
                        'lessons_learned' => 'Reinforced the importance of procedure compliance, clear communication and accurate documentation.',
                        'challenges' => $day % 3 === 0 ? 'Maintained composure while handling overlapping scenario inputs.' : 'None significant.',
                        'reflections' => 'I am becoming more confident in following the dispatch workflow and escalating when required.',
                        'status' => 'reviewed',
                        'submitted_at' => now()->subDays($completedDays - $day)->setTime(8, 30),
                        'reviewed_by' => $supervisor?->id,
                        'reviewed_at' => now()->subDays($completedDays - $day)->setTime(9, 0),
                        'supervisor_feedback' => 'Clear and complete entry. Continue recording specific timestamps and reference numbers.',
                    ]
                );
            }
        }

        $this->command->info('Trainee onboarding data seeded successfully.');
    }
}