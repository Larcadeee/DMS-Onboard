<?php

namespace Database\Seeders;

use App\Models\Programme;
use App\Models\ProgrammePhase;
use App\Models\ProgrammeActivity;
use App\Models\ProgrammeActivitySchedule;
use App\Models\User;
use App\Models\Role;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class OnboardingProgrammeSeeder extends Seeder
{
    /**
     * The official 13-day ETC onboarding programme schedule.
     * Each entry: [day, phase_number, title, duration_hours, resource_link, activity_type, location, verification_method, sort_order]
     */
    private array $schedule = [
        // DAY 1
        [1, 1, 'Courtesy call with the Chief of Office and respective Division Chiefs and Section Heads', 0.5, null, 'training', 'CDRRMD Training Room', 'Attendance', 1],
        [1, 1, 'Department onboarding orientation (DRRMD and Administrative concerns)', 1.5, null, 'training', 'CDRRMD Training Room', 'Attendance', 2],
        [1, 2, 'Department Overview - Organizational Structure Functional Chart', 1, 'ORG STRUCTURE', 'training', 'CDRRMD Training Room', 'Attendance', 3],
        [1, 2, 'Department Overview - Mission and Vision', null, 'MISSION / VISION', 'training', 'CDRRMD Training Room', 'Attendance', 4],
        [1, 2, 'Department Overview - Virtues', null, 'ALIMAT CARES', 'training', 'CDRRMD Training Room', 'Attendance', 5],
        [1, 2, 'Department Overview - General Protocols and Best Practices', null, null, 'training', 'CDRRMD Training Room', 'Attendance', 6],
        [1, 1, 'Payroll Process and Requirements (ATM, SSS, PhilHealth, PAG-IBIG, BIR 1701-A)', 0.75, null, 'training', 'CDRRMD Training Room', 'Attendance', 7],
        [1, 1, 'CTO / Leave Applications', 1, null, 'training', 'CDRRMD Training Room', 'Attendance', 8],
        [1, 1, 'Introduction to Strategic Performance Management System', 0.75, 'SPMS', 'training', 'CDRRMD Training Room', 'Attendance', 9],
        [1, 1, 'Salient Features of Quality Management System', 0.75, null, 'training', 'CDRRMD Training Room', 'Attendance', 10],
        [1, 3, 'Introduction and Setting of Expectations on Onboarding Process', null, 'THIS DOCUMENT', 'training', 'CDRRMD Training Room', 'Attendance', 11],
        [1, 8, 'Knowledge Check (Short Quiz)', null, null, 'assessment', 'CDRRMD Assessment Room', 'Evaluator sign-off', 12],
        [1, 5, 'Daily Journal Completion', 0.5, 'DAILY JOURNAL', 'briefing', 'CDRRMD Training Room', 'Attendance', 13],

        // DAY 2
        [2, 2, 'Division and Section Function', 1, 'DIV & SEC FUNCTION', 'training', 'CDRRMD Training Room', 'Attendance', 1],
        [2, 2, 'Job Description Discussion', 1, 'JOB DESCRIPTION', 'training', 'CDRRMD Training Room', 'Attendance', 2],
        [2, 2, 'Core Roles, Responsibilities, and Competencies of Emergency Telecommunicators', 1.5, 'CORE ROLES', 'training', 'CDRRMD Training Room', 'Attendance', 3],
        [2, 1, 'PER Discussion and PER Rating', 1.5, 'PER', 'training', 'CDRRMD Training Room', 'Attendance', 4],
        [2, 1, 'Attendance and Biometrics Orientation', 1.5, 'GUIDELINES FOR TARDINESS AND ABSENCES', 'training', 'CDRRMD Training Room', 'Attendance', 5],
        [2, 1, 'Schedule Swap/Change Process', null, 'SCHEDULE SWAP', 'training', 'CDRRMD Training Room', 'Attendance', 6],
        [2, 1, 'Pass Slip Orientation', null, 'PASS SLIP', 'training', 'CDRRMD Training Room', 'Attendance', 7],
        [2, 1, 'Uniform and Dress Code', null, null, 'training', 'CDRRMD Training Room', 'Attendance', 8],
        [2, 1, 'Accomplishment Reports, PER and IPCR Processing Timeline', null, null, 'training', 'CDRRMD Training Room', 'Attendance', 9],
        [2, 1, 'Events Requiring 100% Attendance', null, null, 'training', 'CDRRMD Training Room', 'Attendance', 10],
        [2, 1, '5S (Office Cleanliness and Orderliness)', null, '5S FORM', 'training', 'CDRRMD Training Room', 'Attendance', 11],
        [2, 1, 'HRIS Monthly Updating', null, null, 'training', 'CDRRMD Training Room', 'Attendance', 12],
        [2, 8, 'Knowledge Check (Short Quiz)', 0.5, null, 'assessment', 'CDRRMD Assessment Room', 'Evaluator sign-off', 13],
        [2, 5, 'Daily Journal Completion', null, 'DAILY JOURNAL', 'briefing', 'CDRRMD Training Room', 'Attendance', 14],

        // DAY 3
        [3, 3, 'Introduction to Telecommunication Essentials / Equipment', 2, null, 'training', 'CDRRMD Training Room', 'Attendance', 1],
        [3, 1, 'Call Sign Assignment', 0.25, null, 'training', 'CDRRMD Training Room', 'Attendance', 2],
        [3, 1, 'Updating of Personnel Directory', 0.25, 'HMD - Directories .xlsx', 'training', 'CDRRMD Training Room', 'Attendance', 3],
        [3, 3, 'Response Metrics Discussion', 0.5, 'RESPONSE MECHANISM DIAGRAM', 'training', 'CDRRMD Training Room', 'Attendance', 4],
        [3, 3, 'Introduction to SOP (Preliminaries)', 2, 'SOP PRELIMINARIES', 'training', 'CDRRMD Training Room', 'Attendance', 5],
        [3, 4, 'Unified Form Discussion', 1, 'UNIFIED DISPATCH FORM', 'training', 'CDRRMD Training Room', 'Attendance', 6],
        [3, 3, 'Introduction to ALIMAT Incident Management System', 1, 'AIMS PROPER', 'training', 'CDRRMD Training Room', 'Attendance', 7],
        [3, 3, 'Introduction to ALIMAT Incident Management System', 1, 'AIMS DATA ENTRY', 'training', 'CDRRMD Training Room', 'Attendance', 8],
        [3, 8, 'Knowledge Check (Short Quiz)', 0.5, null, 'assessment', 'CDRRMD Assessment Room', 'Evaluator sign-off', 9],
        [3, 5, 'Daily Journal Completion', null, 'DAILY JOURNAL', 'briefing', 'CDRRMD Training Room', 'Attendance', 10],

        // DAY 4
        [4, 4, 'Trauma Incidents Discussion Based on SOP', 2.5, 'TRAUMA INCIDENTS', 'training', 'CDRRMD Training Room', 'Attendance', 1],
        [4, 4, 'Medical Incidents Discussion Based on SOP', 2.5, 'MEDICAL INCIDENTS', 'training', 'CDRRMD Training Room', 'Attendance', 2],
        [4, 8, 'Knowledge Check (Short Quiz)', 0.5, null, 'assessment', 'CDRRMD Assessment Room', 'Evaluator sign-off', 3],
        [4, 5, 'Daily Journal Completion', null, 'DAILY JOURNAL', 'briefing', 'CDRRMD Training Room', 'Attendance', 4],

        // DAY 5
        [5, 4, 'Traffic and PNP Related Incidents Discussion Based on SOP', 3, 'TRAFFIC AND PNP', 'training', 'CDRRMD Training Room', 'Attendance', 1],
        [5, 4, 'Fire and BFP Related Incidents Discussion Based on SOP', 3, 'FIRE AND BFP', 'training', 'CDRRMD Training Room', 'Attendance', 2],
        [5, 8, 'Knowledge Check (Short Quiz)', 0.5, null, 'assessment', 'CDRRMD Assessment Room', 'Evaluator sign-off', 3],
        [5, 5, 'Daily Journal Completion', null, 'DAILY JOURNAL', 'briefing', 'CDRRMD Training Room', 'Attendance', 4],

        // DAY 6
        [6, 4, 'Other Incidents Requiring Technical Services', 1, 'TECHNICAL ASSISTANCE', 'training', 'CDRRMD Training Room', 'Attendance', 1],
        [6, 4, 'Interfacility Transfer Within Area of Responsibility', 1.5, 'IFT WITHIN AOR', 'training', 'CDRRMD Training Room', 'Attendance', 2],
        [6, 4, 'Interfacility Transfer Outside Area of Responsibility', 1.5, 'IFT OUTSIDE AOR', 'training', 'CDRRMD Training Room', 'Attendance', 3],
        [6, 3, 'Documentation Process Discussion', 2, null, 'training', 'CDRRMD Training Room', 'Attendance', 4],
        [6, 3, 'Daily Report Discussion', 1, 'DAILY SUMMARY REPORT FORM', 'training', 'CDRRMD Training Room', 'Attendance', 5],
        [6, 8, 'Knowledge Check (Short Quiz)', 0.5, null, 'assessment', 'CDRRMD Assessment Room', 'Evaluator sign-off', 6],
        [6, 5, 'Daily Journal Completion', null, 'DAILY JOURNAL', 'briefing', 'CDRRMD Training Room', 'Attendance', 7],

        // DAY 7
        [7, 4, 'Call Management Course', 4, null, 'training', 'CDRRMD Training Room', 'Attendance', 1],
        [7, 4, 'Basics on Call Handling', null, 'BASICS ON EMERGENCY CALL HANDLING', 'training', 'CDRRMD Training Room', 'Attendance', 2],
        [7, 4, 'Handling Trauma-Related Calls Exercise (Algorithm)', null, 'UNIFIED DISPATCH FORM', 'training', 'CDRRMD Training Room', 'Attendance', 3],
        [7, 4, 'Handling Medical-Related Calls Exercise (Algorithm)', null, 'UNIFIED DISPATCH FORM', 'training', 'CDRRMD Training Room', 'Attendance', 4],
        [7, 4, 'Handling IFT Related Calls', null, 'UNIFIED DISPATCH FORM', 'training', 'CDRRMD Training Room', 'Attendance', 5],
        [7, 4, 'IFT Outside AOR Process', null, null, 'training', 'CDRRMD Training Room', 'Attendance', 6],
        [7, 6, 'Call Taking Exercise (Scenario Based) - Trauma Incident', 2, null, 'deployment', 'CDRRMD Dispatch Operations Floor', 'Evaluator sign-off', 7],
        [7, 8, 'Knowledge Check (Short Quiz)', 0.5, null, 'assessment', 'CDRRMD Assessment Room', 'Evaluator sign-off', 8],
        [7, 5, 'Daily Journal Completion', null, 'DAILY JOURNAL', 'briefing', 'CDRRMD Training Room', 'Attendance', 9],
        [7, 6, 'Personnel Personality Classification (Bird\'s Test)', 0.75, null, 'assessment', 'CDRRMD Training Room', 'Evaluator sign-off', 10],

        // DAY 8
        [8, 7, 'Immersion - Observation and Familiarization of Processes', 2, null, 'deployment', 'Dispatch Operations Floor', 'Mentor sign-off', 1],
        [8, 7, 'Immersion - Onboard in a Response Team Deployment', 2, null, 'deployment', 'Dispatch Operations Floor', 'Mentor sign-off', 2],
        [8, 6, 'Call Taking Exercise (Scenario Based) - Medical Incident', 3, null, 'deployment', 'CDRRMD Dispatch Operations Floor', 'Evaluator sign-off', 3],
        [8, 8, 'Knowledge Check (Short Quiz)', 0.5, null, 'assessment', 'CDRRMD Assessment Room', 'Evaluator sign-off', 4],
        [8, 5, 'Daily Journal Completion', null, 'DAILY JOURNAL', 'briefing', 'CDRRMD Training Room', 'Attendance', 5],

        // DAY 9
        [9, 7, 'Immersion - Observation and Familiarization of Processes', 4, null, 'deployment', 'Dispatch Operations Floor', 'Mentor sign-off', 1],
        [9, 7, 'Immersion - Onboard in a Response Team Deployment', null, null, 'deployment', 'Dispatch Operations Floor', 'Mentor sign-off', 2],
        [9, 5, 'Call Taking Exercise (Scenario Based) - Interfacility Transfer', 3, null, 'deployment', 'CDRRMD Dispatch Operations Floor', 'Evaluator sign-off', 3],
        [9, 8, 'Knowledge Check (Short Quiz)', 0.5, null, 'assessment', 'CDRRMD Assessment Room', 'Evaluator sign-off', 4],
        [9, 5, 'Daily Journal Completion', null, 'DAILY JOURNAL', 'briefing', 'CDRRMD Training Room', 'Attendance', 5],

        // DAY 10
        [10, 7, 'Immersion - Observation and Familiarization of Processes', 4, null, 'deployment', 'Dispatch Operations Floor', 'Mentor sign-off', 1],
        [10, 7, 'Immersion - Onboard in a Response Team Deployment', null, null, 'deployment', 'Dispatch Operations Floor', 'Mentor sign-off', 2],
        [10, 5, 'Call Taking Exercise (Scenario Based) - Technical Assistance', 3, null, 'deployment', 'CDRRMD Dispatch Operations Floor', 'Evaluator sign-off', 3],
        [10, 8, 'Knowledge Check (Short Quiz)', 0.5, null, 'assessment', 'CDRRMD Assessment Room', 'Evaluator sign-off', 4],
        [10, 5, 'Daily Journal Completion', null, 'DAILY JOURNAL', 'briefing', 'CDRRMD Training Room', 'Attendance', 5],

        // DAY 11
        [11, 7, 'Immersion - Hands-on (Documentation in AIMS, Briefers, Dispatch Forms, E-Logs)', 4, null, 'deployment', 'Dispatch Operations Floor', 'Mentor sign-off', 1],
        [11, 5, 'Call Taking Exercise (Scenario Based) - PNP and BFP Related Incidents', 3, null, 'deployment', 'CDRRMD Dispatch Operations Floor', 'Evaluator sign-off', 2],
        [11, 8, 'Knowledge Check (Short Quiz)', 0.5, null, 'assessment', 'CDRRMD Assessment Room', 'Evaluator sign-off', 3],
        [11, 5, 'Daily Journal Completion', null, 'DAILY JOURNAL', 'briefing', 'CDRRMD Training Room', 'Attendance', 4],

        // DAY 12
        [12, 7, 'Immersion - Hands-on (Documentation in AIMS, Briefers, Dispatch Forms, E-Logs)', 6, null, 'deployment', 'Dispatch Operations Floor', 'Mentor sign-off', 1],
        [12, 8, 'Knowledge Check (Short Quiz)', 0.5, null, 'assessment', 'CDRRMD Assessment Room', 'Evaluator sign-off', 2],
        [12, 5, 'Daily Journal Completion', null, 'DAILY JOURNAL', 'briefing', 'CDRRMD Training Room', 'Attendance', 3],

        // DAY 13
        [13, 7, 'Immersion - Hands-on (Documentation in AIMS, Briefers, Dispatch Forms, E-Logs)', 6, null, 'deployment', 'Dispatch Operations Floor', 'Mentor sign-off', 1],
        [13, 8, 'Knowledge Check (Short Quiz)', 0.5, null, 'assessment', 'CDRRMD Assessment Room', 'Evaluator sign-off', 2],
        [13, 5, 'Daily Journal Completion', null, 'DAILY JOURNAL', 'briefing', 'CDRRMD Training Room', 'Attendance', 3],
    ];

    /**
     * Phase definitions matching the official 8 phases
     */
    private array $phases = [
        1 => ['name' => 'Administrative Orientation', 'description' => 'Administrative onboarding requirements, agency mandate, policies and code of conduct.'],
        2 => ['name' => 'Organizational Familiarization', 'description' => 'Organizational structure, section functions and dispatch operations overview.'],
        3 => ['name' => 'Systems and Equipment Training', 'description' => 'Radio, telephony, CAD/AIMS systems, forms and records management.'],
        4 => ['name' => 'Emergency Communications and Dispatch Training', 'description' => 'Call handling, prioritization, multi-agency coordination and documentation.'],
        5 => ['name' => 'Practical Exercises and Simulations', 'description' => 'Scenario-based dispatch practice under realistic operational pressure.', 'name_source' => 'preset', 'custom_name' => 'Phase 5 - Simulations'],
        6 => ['name' => 'Practical Exercises and Simulations', 'description' => 'Advanced scenario-based dispatch practice with mentor evaluation.', 'name_source' => 'custom', 'custom_name' => 'Phase 6 - Advanced Simulations'],
        7 => ['name' => 'Supervised Operational Deployment', 'description' => 'Supervised live dispatch and operational documentation under mentor oversight.'],
        8 => ['name' => 'Competency Assessment and Evaluation', 'description' => 'Written and practical competency assessments with evaluator sign-off.'],
    ];

    public function run(): void
    {
        $roles = Role::pluck('id', 'slug');
        $admin = User::where('email', 'admin@cdrrmd.gov.ph')->first();
        $supervisor = User::where('email', 'supervisor@cdrrmd.gov.ph')->first();
        $trainer = User::where('email', 'trainer@cdrrmd.gov.ph')->first();

        // Create the main onboarding programme
        $programme = Programme::updateOrCreate(
            ['code' => 'ETC-ONB-2026'],
            [
                'name' => 'Emergency Telecommunicator Onboarding Programme',
                'description' => 'A thirteen-day, eight-phase onboarding programme preparing newly hired Emergency Telecommunicators for independent dispatch duty.',
                'objectives' => 'Produce operationally ready Emergency Telecommunicators who demonstrate safe, accurate and professional dispatch practice.',
                'target_participants' => 'Newly hired Emergency Telecommunicators of the CDRRMD Dispatch Management Section.',
                'total_training_days' => 13,
                'start_date' => now()->subDays(4)->toDateString(),
                'end_date' => now()->addDays(8)->toDateString(),
                'status' => 'active',
                'is_active' => true,
                'created_by' => $admin?->id,
            ]
        );

        // Create the 8 phases
        $phaseModels = [];
        foreach ($this->phases as $phaseNumber => $phaseData) {
            $phaseModels[$phaseNumber] = ProgrammePhase::updateOrCreate(
                ['programme_id' => $programme->id, 'phase_number' => $phaseNumber],
                [
                    'name' => $phaseData['name'],
                    'description' => $phaseData['description'],
                    'name_source' => $phaseData['name_source'] ?? 'preset',
                    'custom_name' => $phaseData['custom_name'] ?? null,
                    'sort_order' => $phaseNumber,
                    'is_active' => true,
                ]
            );
        }

        // Create activities and schedules
        $activityCodeCounter = 0;
        foreach ($this->schedule as [$day, $phaseNumber, $title, $duration, $resourceLink, $activityType, $location, $verification, $sortOrder]) {
            $phase = $phaseModels[$phaseNumber];
            if (! $phase) {
                continue;
            }

            $activityCodeCounter++;
            $moduleCode = 'M-' . str_pad((string) $activityCodeCounter, 3, '0', STR_PAD_LEFT);

            // Determine process owner based on phase
            $processOwner = match ($phaseNumber) {
                1, 2, 6, 8 => $supervisor?->id,
                3, 4, 5, 7 => $trainer?->id,
                default => null,
            };

            $activity = ProgrammeActivity::updateOrCreate(
                ['code' => $moduleCode],
                [
                    'programme_id' => $programme->id,
                    'phase_id' => $phase->id,
                    'title' => $title,
                    'description' => "{$title} — Day {$day} ({$phase->name}).",
                    'resource_link' => $resourceLink,
                    'activity_type' => $activityType,
                    'location' => $location,
                    'verification_method' => $verification,
                    'duration_hours' => $duration,
                    'process_owner_id' => $processOwner,
                    'estimated_minutes' => $duration ? (int) round($duration * 60) : 120,
                    'sort_order' => $sortOrder,
                    'is_required' => true,
                    'is_active' => true,
                ]
            );

            // Create schedule entry for this day
            ProgrammeActivitySchedule::updateOrCreate(
                ['programme_id' => $programme->id, 'activity_id' => $activity->id, 'training_day' => $day],
                [
                    'sort_order' => $sortOrder,
                ]
            );
        }

        // Create default learning materials for key activities
        $this->createLearningMaterials($programme, $phaseModels);

        $this->command->info('Onboarding programme seeded successfully.');
        $this->command->info("Programme: {$programme->code} — {$programme->name}");
        $this->command->info('Phases: ' . count($phaseModels));
        $this->command->info('Activities: ' . $activityCodeCounter);
    }

    private function createLearningMaterials(Programme $programme, array $phaseModels): void
    {
        if (! $trainer = User::where('email', 'trainer@cdrrmd.gov.ph')->first()) {
            return;
        }

        $keyActivities = ProgrammeActivity::where('programme_id', $programme->id)
            ->whereIn('code', [
                'M-003', 'M-004', 'M-005', 'M-006', // Day 1 Phase 2
                'M-017', 'M-018', 'M-019', // Day 3 Phase 3
                'M-020', 'M-021', // Day 3 Phase 4
                'M-022', 'M-023', // Day 3 ALIMAT
                'M-024', 'M-025', // Day 4
                'M-030', 'M-031', // Day 7 Call Management
            ])
            ->get();

        foreach ($keyActivities as $activity) {
            $phase = $phaseModels[$activity->phase->phase_number] ?? null;
            if (! $phase) continue;

            \App\Models\TrainingMaterial::updateOrCreate(
                ['title' => "{$activity->title} Learning Guide", 'programme_activity_id' => $activity->id],
                [
                    'programme_id' => $programme->id,
                    'programme_phase_id' => $phase->id,
                    'description' => "Reference reading and participant guide for {$activity->title}.",
                    'document_type' => 'guide',
                    'status' => 'published',
                    'uploaded_by' => $trainer->id,
                ]
            );
        }
    }
}