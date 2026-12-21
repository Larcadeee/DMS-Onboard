<?php

namespace Database\Seeders;

use App\Models\ActivityAssignment;
use App\Models\Assessment;
use App\Models\AssessmentAttempt;
use App\Models\AssessmentResponse;
use App\Models\CompetencyEvaluation;
use App\Models\CurriculumPhase;
use App\Models\CurriculumVersion;
use App\Models\DailyJournal;
use App\Models\Enrollment;
use App\Models\ModuleCompetency;
use App\Models\ModuleCompletion;
use App\Models\Notification;
use App\Models\Program;
use App\Models\Role;
use App\Models\SessionAttendance;
use App\Models\Setting;
use App\Models\TrainingMaterial;
use App\Models\TrainingModule;
use App\Models\TrainingSession;
use App\Models\Trainee;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DemoDataSeeder extends Seeder
{
    /**
     * Canonical 13-day ETC onboarding programme schedule.
     * Each entry: [phase_number, title, resource_link, duration_hours]
     * The schedule is data, not application logic.
     */
    private array $schedule = [
        1 => [
            [1, 'Courtesy call with the Chief of Office and respective Division Chiefs and Section Heads', null, 0.5],
            [1, 'Department onboarding orientation (both DRRMD and Administrative concerns)', null, 1.5],
        ],
        2 => [
            [2, "Department Overview - Department's organizational structure functional chart", 'ORG STRUCTURE', 1],
            [2, "Department Overview - Mission and Vision", 'MISSION / VISION', null],
            [2, "Department Overview - Virtues", 'ALIMAT CARES', null],
            [2, 'Department Overview - General Protocols and best practices', null, null],
        ],
        3 => [
            [2, 'Payroll Process and Requirements: ATM account, SSS, PhilHealth, PAG-IBIG, BIR 1701-A', null, 0.75],
            [2, 'Everything about CTO / Leave Applications', null, 1],
            [2, 'Introduction to Strategic Performance Management System', 'SPMS', 0.75],
            [2, 'Salient Features of Quality Management System', null, 0.75],
        ],
        4 => [
            [3, 'Introduction and setting of expectations on Onboarding Process', 'THIS DOCUMENT', null],
        ],
        5 => [
            [6, 'Knowledge check (Short Quiz)', null, null],
            [5, 'Daily Journal Completion', 'DAILY JOURNAL', 0.5],
        ],
        6 => [
            [2, 'Division and Section Function', 'DIV & SEC FUNCTION', 1],
            [2, 'Job Description Discussion', 'JOB DESCRIPTION', 1],
            [2, 'CORE ROLES, RESPONSIBILITIES, AND COMPETENCIES OF EMERGENCY TELECOMMUNICATORS', 'CORE ROLES', 1.5],
            [1, 'PER Discussion and PER rating', 'PER', 1.5],
            [1, 'Attendance and biometrics orientation', 'GUIDELINES FOR TARDINESS AND ABSENCES', 1.5],
            [1, 'ATTENDANCE PROCESS', null, null],
            [1, 'Schedule Swap/Change Process', 'SCHEDULE SWAP', null],
            [1, 'Pass Slip Orientation', 'PASS SLIP', null],
            [1, 'Uniform and dresscode', null, null],
            [1, 'Accomplishment reports PER and IPCR processing timeline', null, null],
            [1, 'Events that requires 100% attendance', null, null],
            [1, '5S (Office cleanliness and orderliness)', '5S FORM', null],
            [1, '5S MEMORANDUM', null, null],
            [1, 'HRIS monthly updating', null, null],
        ],
        7 => [
            [6, 'Knowledge check (Short Quiz)', null, 0.5],
            [5, 'Daily Journal Completion', 'DAILY JOURNAL', null],
        ],
        8 => [
            [3, 'Introduction to Telecommunication Essentials / Equipments', null, 2],
            [1, 'Call Sign Assignment', null, 0.25],
            [1, 'Updating of Personnel Directory', 'HMD - Directories .xlsx', 0.25],
            [3, 'RESPONSE METRICS DISCUSSION', 'RESPONSE MECHANISM DIAGRAM', 0.5],
            [3, 'Introduction to SOP (preliminaries)', 'SOP PRELIMINARIES', 2],
            [4, 'UNIFIED FORM DISCUSSION', 'UNIFIED DISPATCH FORM', 1],
            [3, 'INTRODUCTION TO ALIMAT INCIDENT MANAGEMENT SYSTEM', 'AIMS PROPER', 1],
            [3, 'INTRODUCTION TO ALIMAT INCIDENT MANAGEMENT SYSTEM', 'AIMS DATA ENTRY', 1],
        ],
        9 => [
            [6, 'Knowledge check (Short Quiz)', null, 0.5],
            [5, 'Daily Journal Completion', 'DAILY JOURNAL', null],
        ],
        10 => [
            [4, 'Trauma Incidents Discussions based on SOP', 'TRAUMA INCIDENTS', 2.5],
            [4, 'Medical Incidents Discussions based on SOP', 'MEDICAL INCIDENTS', 2.5],
        ],
        11 => [
            [6, 'Knowledge check (Short Quiz)', null, 0.5],
            [5, 'Daily Journal Completion', 'DAILY JOURNAL', null],
        ],
        12 => [
            [4, 'Traffic and PNP Related Incidents Discussion based on SOP', 'TRAFFIC AND PNP', 3],
            [4, 'Fire and BFP Related Incidents Discussion based on SOP', 'FIRE AND BFP', 3],
        ],
        13 => [
            [6, 'Knowledge check (Short Quiz)', null, 0.5],
            [5, 'Daily Journal Completion', 'DAILY JOURNAL', null],
        ],
        14 => [
            [4, 'Other Incidents requiring technical services', 'TECHNICAL ASSISTANCE', 1],
            [4, 'Interfacility Transfer within Area of Responsibility', 'IFT WITHIN AOR', 1.5],
            [4, 'Interfacility Transfer outside Area of Responsibility', 'IFT OUTSIDE AOR', 1.5],
            [3, 'Documentation Process Discussion', null, 2],
            [3, 'Daily Report Discussion', 'DAILY SUMMARY REPORT FORM', 1],
        ],
        15 => [
            [6, 'Knowledge check (Short Quiz)', null, 0.5],
            [5, 'Daily Journal Completion', 'DAILY JOURNAL', null],
        ],
        16 => [
            [4, 'Call Management Course', null, 4],
            [4, 'Basics on Call Handling', 'BASICS ON EMERGENCY CALL HANDLING', null],
            [4, 'Handling Trauma-Related Calls Exercise (Algorithm)', 'UNIFIED DISPATCH FORM', null],
            [4, 'Handling Medical-Related Calls Exercise (Algorithm)', 'UNIFIED DISPATCH FORM', null],
            [4, 'Handling IFT Related Calls', 'UNIFIED DISPATCH FORM', null],
        ],
        17 => [
            [6, 'Knowledge check (Short Quiz)', null, 0.5],
            [5, 'Daily Journal Completion', 'DAILY JOURNAL', null],
            [6, 'Personality Personality Classification (Bird\'s Test)', null, 0.75],
        ],
        18 => [
            [7, 'Immersion - Observation and Familiarization of Processes', null, 2],
            [7, 'Immersion - Onboard in a Response Team Deployment', null, 2],
            [6, 'Call Taking Exercise (Scenario Based) - TRAUMA INCIDENT', null, 2],
            [6, 'Knowledge check (Short Quiz)', null, 0.5],
            [5, 'Daily Journal Completion', 'DAILY JOURNAL', null],
        ],
        19 => [
            [7, 'Immersion - Observation and Familiarization of Processes', null, 4],
            [7, 'Immersion - Onboard in a Response Team Deployment', null, null],
            [6, 'Call Taking Exercise (Scenario Based) - MEDICAL INCIDENT', null, 3],
            [6, 'Knowledge check (Short Quiz)', null, 0.5],
            [5, 'Daily Journal Completion', 'DAILY JOURNAL', null],
        ],
        20 => [
            [7, 'Immersion - Observation and Familiarization of Processes', null, 4],
            [7, 'Immersion - Onboard in a Response Team Deployment', null, null],
            [6, 'Call Taking Exercise (Scenario Based) - INTERFACILITY TRANSFER', null, 3],
            [6, 'Knowledge check (Short Quiz)', null, 0.5],
            [5, 'Daily Journal Completion', 'DAILY JOURNAL', null],
        ],
        21 => [
            [7, 'Immersion - Observation and Familiarization of Processes', null, 4],
            [7, 'Immersion - Onboard in a Response Team Deployment', null, null],
            [6, 'Call Taking Exercise (Scenario Based) - TECHNICAL ASSISTANCE', null, 3],
            [6, 'Knowledge check (Short Quiz)', null, 0.5],
            [5, 'Daily Journal Completion', 'DAILY JOURNAL', null],
        ],
        22 => [
            [7, 'Immersion - Hands-on (Documentation in AIMS, Briefers, Dispatch Forms, E-Logs)', null, 4],
            [6, 'Call Taking Exercise (Scenario Based) - PNP & BFP RELATED INCIDENTS', null, 3],
            [6, 'Knowledge check (Short Quiz)', null, 0.5],
            [5, 'Daily Journal Completion', 'DAILY JOURNAL', null],
        ],
        23 => [
            [7, 'Immersion - Hands-on (Documentation in AIMS, Briefers, Dispatch Forms, E-Logs)', null, 6],
            [6, 'Knowledge check (Short Quiz)', null, 0.5],
            [5, 'Daily Journal Completion', 'DAILY JOURNAL', null],
        ],
        24 => [
            [7, 'Immersion - Hands-on (Documentation in AIMS, Briefers, Dispatch Forms, E-Logs)', null, 6],
            [6, 'Knowledge check (Short Quiz)', null, 0.5],
            [5, 'Daily Journal Completion', 'DAILY JOURNAL', null],
        ],
    ];

    /**
     * Day-of-training mapping: which training day (1-13) each schedule block corresponds to.
     * We group contiguous schedule blocks into 13 training days.
     */
    private array $dayBlocks = [
        1  => [1],
        2  => [2, 3],
        3  => [4],
        4  => [5, 6],
        5  => [7, 8],
        6  => [9],
        7  => [10, 11],
        8  => [12, 13],
        9  => [14, 15],
        10 => [16],
        11 => [17],
        12 => [18, 19, 20],
        13 => [21, 22, 23, 24],
    ];

    private array $phaseCompetencies = [
        1 => ['code' => 'ETC-P1', 'module' => 'M-101', 'name' => 'Administrative Compliance and Professional Conduct', 'category' => 'Core Operations', 'description' => 'Completes onboarding requirements and demonstrates the conduct expected of an Emergency Telecommunicator.'],
        2 => ['code' => 'ETC-P2', 'module' => 'M-201', 'name' => 'Organizational and Dispatch Operations Awareness', 'category' => 'Core Operations', 'description' => 'Describes the organizational structure, section functions and dispatch operating model.'],
        3 => ['code' => 'ETC-P3', 'module' => 'M-301', 'name' => 'Communications Systems Proficiency', 'category' => 'Technical Proficiency', 'description' => 'Operates radio, telephony and CAD/AIMS systems accurately during routine and emergency traffic.'],
        4 => ['code' => 'ETC-P4', 'module' => 'M-401', 'name' => 'Emergency Call Handling and Triage', 'category' => 'Technical Proficiency', 'description' => 'Receives, prioritises and dispatches emergency calls using the standard call-handling procedure.'],
        5 => ['code' => 'ETC-P5', 'module' => 'M-501', 'name' => 'Scenario Dispatch Performance', 'category' => 'Technical Proficiency', 'description' => 'Applies dispatch procedures correctly across simulated multi-agency incidents.'],
        6 => ['code' => 'ETC-P6', 'module' => 'M-601', 'name' => 'Competency Assessment Performance', 'category' => 'Operational Readiness', 'description' => 'Achieves the required standard in written and practical competency assessments.'],
        7 => ['code' => 'ETC-P7', 'module' => 'M-701', 'name' => 'Supervised Operational Readiness', 'category' => 'Operational Readiness', 'description' => 'Performs live dispatch duties safely under direct mentor supervision.'],
        8 => ['code' => 'ETC-P8', 'module' => 'M-801', 'name' => 'Independent Dispatch Readiness', 'category' => 'Operational Readiness', 'description' => 'Demonstrates independent, accurate and professional dispatch practice before final sign-off.'],
    ];

    private array $phases = [
        ['Administrative Orientation', 'Administrative onboarding requirements, agency mandate, policies and code of conduct.'],
        ['Organizational Familiarization', 'Organizational structure, section functions and dispatch operations overview.'],
        ['Systems and Equipment Training', 'Radio, telephony, CAD/AIMS systems, forms and records management.'],
        ['Emergency Communications and Dispatch Training', 'Call handling, prioritization, multi-agency coordination and documentation.'],
        ['Practical Exercises and Simulations', 'Scenario-based dispatch practice under realistic operational pressure.'],
        ['Competency Assessment and Evaluation', 'Written and practical competency assessments with evaluator sign-off.'],
        ['Supervised Operational Deployment', 'Supervised live dispatch and operational documentation under mentor oversight.'],
        ['Completion and Final Evaluation', 'Final competency panel, programme completion and onboarding sign-off.'],
    ];

    public function run(): void
    {
        $roles = Role::pluck('id', 'slug');

        $keepCodes = collect($this->phaseCompetencies)->pluck('code');
        $staleIds = ModuleCompetency::whereNotIn('code', $keepCodes)->pluck('id');

        if ($staleIds->isNotEmpty()) {
            CompetencyEvaluation::whereIn('module_competency_id', $staleIds)->delete();
            ModuleCompetency::whereIn('id', $staleIds)->delete();
        }

        $admin = User::updateOrCreate(
            ['email' => 'admin@cdrrmd.gov.ph'],
            [
                'name' => 'System Administrator',
                'password' => Hash::make('Admin@123456'),
                'role_id' => $roles['admin_section_head'] ?? null,
                'is_active' => true,
                'must_change_password' => false,
            ]
        );

        $supervisor = User::updateOrCreate(
            ['email' => 'supervisor@cdrrmd.gov.ph'],
            [
                'name' => 'Maria Santos',
                'password' => Hash::make('Supervisor@12345'),
                'role_id' => $roles['training_supervisor'] ?? null,
                'is_active' => true,
                'must_change_password' => false,
            ]
        );

        $trainer = User::updateOrCreate(
            ['email' => 'trainer@cdrrmd.gov.ph'],
            [
                'name' => 'Jose Dela Cruz',
                'password' => Hash::make('Trainer@12345'),
                'role_id' => $roles['trainer_evaluator'] ?? null,
                'is_active' => true,
                'must_change_password' => false,
            ]
        );

        $program = Program::updateOrCreate(
            ['code' => 'ETC-ONB-2026'],
            [
                'name' => 'Emergency Telecommunicator Onboarding Programme',
                'description' => 'A thirteen-day, eight-phase onboarding programme preparing newly hired Emergency Telecommunicators for independent dispatch duty.',
                'objectives' => 'Produce operationally ready Emergency Telecommunicators who demonstrate safe, accurate and professional dispatch practice.',
                'target_participants' => 'Newly hired Emergency Telecommunicators of the CDRRMD Dispatch Management Section.',
                'duration_days' => 13,
                'start_date' => now()->subDays(4)->toDateString(),
                'end_date' => now()->addDays(8)->toDateString(),
                'status' => 'active',
                'is_active' => true,
                'created_by' => $admin->id,
            ]
        );

        $version = CurriculumVersion::updateOrCreate(
            ['program_id' => $program->id, 'version_number' => '1.0'],
            [
                'title' => '13-Day ETC Onboarding Curriculum 2026',
                'description' => 'Eight-phase, thirteen-day competency-based onboarding curriculum.',
                'effective_from' => now()->subDays(30)->toDateString(),
                'status' => 'published',
                'published_at' => now()->subDays(30),
            ]
        );

        $phaseModels = [];
        foreach ($this->phases as $index => [$name, $description]) {
            $phaseModels[$index + 1] = CurriculumPhase::updateOrCreate(
                ['curriculum_version_id' => $version->id, 'phase_number' => $index + 1],
                [
                    'programme_phase_number' => $index + 1,
                    'name' => $name,
                    'description' => $description,
                    'duration_days' => 0,
                    'sort_order' => $index + 1,
                ]
            );
        }

        $startDate = now()->subDays(4)->startOfDay();

        $modules = collect();

        foreach ($this->schedule as $blockIndex => $activities) {
            $trainingDay = null;
            foreach ($this->dayBlocks as $day => $blocks) {
                if (in_array($blockIndex, $blocks)) {
                    $trainingDay = $day;
                    break;
                }
            }

            foreach ($activities as $position => [$phaseNumber, $title, $resourceLink, $duration]) {
                $phase = $phaseModels[$phaseNumber];

                $moduleCode = 'M-' . str_pad((string) $blockIndex, 3, '0', STR_PAD_LEFT) . '-' . str_pad((string) ($position + 1), 2, '0', STR_PAD_LEFT);

                $module = TrainingModule::updateOrCreate(
                    ['code' => $moduleCode],
                    [
                        'curriculum_phase_id' => $phase->id,
                        'title' => $title,
                        'description' => "{$title} — Day {$trainingDay} ({$phase->name}).",
                        'remarks' => null,
                        'learning_objectives' => $this->objectives($title),
                        'activity_steps' => $this->steps($title),
                        'training_day' => $trainingDay,
                        'activity_type' => $this->activityType($phaseNumber),
                        'location' => $this->location($phaseNumber),
                        'verification_method' => $this->verification($phaseNumber),
                        'resource_link' => $resourceLink,
                        'duration_hours' => $duration,
                        'due_date' => $startDate->copy()->addDays($trainingDay - 1)->toDateString(),
                        'process_owner_id' => in_array($phaseNumber, [1, 2, 6, 8], true) ? $supervisor->id : $trainer->id,
                        'estimated_minutes' => $duration ? (int) round($duration * 60) : 120,
                        'sort_order' => $position + 1,
                        'is_required' => true,
                        'is_active' => true,
                    ]
                );

                $modules->put($moduleCode, $module);

                $competency = $this->phaseCompetencies[$phaseNumber] ?? null;

                if ($competency && $competency['module'] === $moduleCode) {
                    ModuleCompetency::updateOrCreate(
                        ['code' => $competency['code']],
                        [
                            'training_module_id' => $module->id,
                            'name' => $competency['name'],
                            'category' => $competency['category'],
                            'description' => $competency['description'],
                            'expected_performance' => 'Performs the required task accurately and independently under operational conditions.',
                            'evaluation_criteria' => 'Accuracy, procedure compliance, communication quality and timeliness.',
                            'is_required' => true,
                            'sort_order' => 1,
                        ]
                    );
                }

                TrainingMaterial::updateOrCreate(
                    ['title' => "{$title} Learning Guide", 'training_module_id' => $module->id],
                    [
                        'program_id' => $program->id,
                        'curriculum_phase_id' => $phase->id,
                        'description' => "Reference reading and participant guide for {$title}.",
                        'document_type' => 'guide',
                        'status' => 'published',
                        'uploaded_by' => $trainer->id,
                    ]
                );
            }
        }

        $this->seedAssessments($modules, $trainer);
        $this->seedSessions($modules);

        $traineeData = [
            ['Ana', 'Reyes', 'trainee.ana@cdrrmd.gov.ph', 'ETC-00001', 'ongoing', 8],
            ['Ben', 'Cruz', 'trainee.ben@cdrrmd.gov.ph', 'ETC-00002', 'pending_review', 22],
            ['Carla', 'Mendoza', 'trainee.carla@cdrrmd.gov.ph', 'ETC-00003', 'completed', 26],
        ];

        foreach ($traineeData as [$first, $last, $email, $number, $status, $completedModules]) {
            $user = User::updateOrCreate(
                ['email' => $email],
                [
                    'name' => "{$first} {$last}",
                    'password' => Hash::make('Trainee@12345'),
                    'role_id' => $roles['etc_trainee'] ?? null,
                    'is_active' => true,
                    'must_change_password' => false,
                ]
            );

            $trainee = Trainee::updateOrCreate(
                ['user_id' => $user->id],
                [
                    'trainee_number' => $number,
                    'first_name' => $first,
                    'last_name' => $last,
                    'contact_number' => '0917' . random_int(1000000, 9999999),
                    'address' => 'Butuan City',
                    'employment_status' => 'probationary',
                    'trainee_status' => $status === 'completed' ? 'completed' : 'active',
                ]
            );

            $selected = $modules->values()->take($completedModules);
            $currentDay = $modules->values()->get($completedModules)?->training_day ?? 13;
            $currentPhase = $phaseModels[$this->blockPhase($completedModules)];

            $enrollment = Enrollment::updateOrCreate(
                ['trainee_id' => $trainee->id, 'curriculum_version_id' => $version->id],
                [
                    'enrollment_number' => 'ENR-DEMO-' . str_pad((string) $trainee->id, 3, '0', STR_PAD_LEFT),
                    'assigned_by' => $supervisor->id,
                    'assigned_trainer_id' => $trainer->id,
                    'assigned_supervisor_id' => $supervisor->id,
                    'current_phase_id' => $currentPhase->id,
                    'status' => $status,
                    'enrolled_at' => $startDate->copy()->subDays(2),
                    'started_at' => $startDate,
                    'completed_at' => $status === 'completed' ? now()->subDay() : null,
                    'submitted_for_review_at' => $status !== 'ongoing' ? now()->subDay() : null,
                ]
            );

            ModuleCompletion::where('enrollment_id', $enrollment->id)->delete();
            foreach ($selected as $module) {
                ModuleCompletion::create([
                    'enrollment_id' => $enrollment->id,
                    'training_module_id' => $module->id,
                    'completed_at' => $startDate->copy()->addDays($module->training_day - 1)->setTime(8, 0),
                    'completed_by' => $trainer->id,
                ]);
            }

            ActivityAssignment::where('enrollment_id', $enrollment->id)->delete();
            foreach ($modules->values() as $module) {
                $isDone = $selected->contains('id', $module->id);
                $steps = collect($module->activity_steps ?? [])->map(fn () => $isDone)->all();

                ActivityAssignment::create([
                    'enrollment_id' => $enrollment->id,
                    'training_module_id' => $module->id,
                    'status' => $isDone ? 'completed' : ($module->training_day === $currentDay && $status === 'ongoing' ? 'in_progress' : 'not_started'),
                    'checklist' => $isDone ? $steps : array_fill(0, count($stepList = ($module->activity_steps ?? [])), false),
                    'started_at' => $isDone ? $startDate->copy()->addDays($module->training_day - 1)->setTime(0, 0) : null,
                    'completed_at' => $isDone ? $startDate->copy()->addDays($module->training_day - 1)->setTime(8, 0) : null,
                    'completed_by' => $isDone ? $trainer->id : null,
                ]);
            }

            $this->seedCompetencies($enrollment, $selected, $trainer, $supervisor, $first === 'Ana');
            $this->seedAttempts($enrollment, $completedModules, $trainer, $status);
            $this->seedJournals($enrollment, $status, $currentDay, $trainer, $supervisor);
        }

        foreach (TrainingSession::all() as $session) {
            foreach (Enrollment::all() as $enrollment) {
                SessionAttendance::updateOrCreate(
                    ['training_session_id' => $session->id, 'enrollment_id' => $enrollment->id],
                    [
                        'attendance_status' => $session->starts_at->isFuture() ? 'unmarked' : 'present',
                        'check_in_at' => $session->starts_at,
                        'check_out_at' => $session->ends_at,
                        'recorded_by' => $trainer->id,
                    ]
                );
            }
        }

        Setting::updateOrCreate(['key' => 'application_name'], ['group' => 'general', 'value' => 'CDRRMD Onboarding Management System']);
        Setting::updateOrCreate(['key' => 'organization_name'], ['group' => 'general', 'value' => 'Butuan City Disaster Risk Reduction and Management Department']);
        Setting::updateOrCreate(['key' => 'programme_duration_days'], ['group' => 'onboarding', 'value' => 13]);
        Setting::updateOrCreate(['key' => 'time_zone'], ['group' => 'general', 'value' => 'Asia/Manila']);
        Setting::updateOrCreate(['key' => 'date_format'], ['group' => 'onboarding', 'value' => 'Y-m-d']);
        Setting::updateOrCreate(['key' => 'attendance_threshold'], ['group' => 'onboarding', 'value' => 80]);
        Setting::updateOrCreate(['key' => 'auto_release_results'], ['group' => 'onboarding', 'value' => false]);
        Setting::updateOrCreate(['key' => 'max_upload_size_mb'], ['group' => 'files', 'value' => 20]);
        Setting::updateOrCreate(['key' => 'allowed_file_types'], ['group' => 'files', 'value' => ['pdf', 'docx', 'xlsx', 'pptx', 'png', 'jpg']]);
        Setting::updateOrCreate(['key' => 'notifications_enabled'], ['group' => 'notifications', 'value' => true]);

        foreach (User::all() as $user) {
            Notification::firstOrCreate(
                ['user_id' => $user->id, 'title' => 'Welcome to the Onboarding Management System'],
                [
                    'message' => 'Your onboarding portal is ready. Review your dashboard for assigned activities.',
                    'type' => 'info',
                    'link' => $user->role?->slug === 'etc_trainee' ? '/trainee/dashboard' : '/dashboard',
                ]
            );
        }
    }

    private function blockPhase(int $blockIndex): int
    {
        foreach ($this->schedule as $index => $activities) {
            if ($index === $blockIndex) {
                return $activities[0][0];
            }
        }
        return 1;
    }

    private function objectives(string $title): array
    {
        return [
            "Explain the key concepts and operational context of {$title}.",
            "Demonstrate the required procedure for {$title}.",
            'Document performance according to CDRRMD standards.',
        ];
    }

    private function steps(string $title): array
    {
        return [
            ['title' => 'Review the procedure and safety requirements', 'description' => "Confirm the checklist, equipment and safety controls for {$title}."],
            ['title' => 'Perform the task under supervision', 'description' => 'Execute each step in sequence while the process owner observes.'],
            ['title' => 'Record results and supporting evidence', 'description' => 'Capture readings, timestamps and observations in the activity log.'],
            ['title' => 'Obtain mentor sign-off', 'description' => 'Review the outcome with the process owner and confirm completion.'],
        ];
    }

    private function location(int $phaseNumber): string
    {
        return match ($phaseNumber) {
            6 => 'CDRRMD Assessment Room',
            7 => 'Dispatch Operations Floor',
            8 => 'CDRRMD Conference Room',
            default => 'CDRRMD Training Room',
        };
    }

    private function verification(int $phaseNumber): string
    {
        return match ($phaseNumber) {
            6, 7 => 'Evaluator or mentor sign-off',
            default => 'Attendance and participation',
        };
    }

    private function activityType(int $phaseNumber): string
    {
        return match ($phaseNumber) {
            6 => 'assessment',
            7 => 'deployment',
            8 => 'briefing',
            default => 'training',
        };
    }

    private function seedAssessments($modules, User $trainer): void
    {
        $definitions = [
            [
                'title' => 'Orientation and Governance Quiz',
                'code' => 'M-102-01',
                'type' => 'written',
                'total' => 10,
                'passing' => 8,
                'minutes' => 15,
                'release' => true,
                'questions' => [
                    ['Which document defines the mandate of the CDRRMD?', ['Republic Act 10121', 'Republic Act 6713', 'Republic Act 7160', 'Republic Act 9485'], 'Republic Act 10121', 4],
                    ['What is the primary purpose of the code of conduct?', ['Guide professional behaviour and accountability', 'Define salary grades', 'Set vehicle assignments', 'List office supplies'], 'Guide professional behaviour and accountability', 3],
                    ['Who is responsible for reporting a conflict of interest?', ['The employee concerned', 'The client', 'The supplier', 'The records officer'], 'The employee concerned', 3],
                ],
            ],
            [
                'title' => 'Radio Communications Procedures Examination',
                'code' => 'M-301-01',
                'type' => 'written',
                'total' => 100,
                'passing' => 75,
                'minutes' => 60,
                'release' => true,
                'questions' => [
                    ['What is the standard phonetic alphabet word for the letter "A"?', ['Alpha', 'Apple', 'Able', 'Anvil'], 'Alpha', 20],
                    ['Which call type generally receives the highest dispatch priority?', ['Structural fire with trapped occupants', 'Minor traffic collision', 'Noise complaint', 'Animal rescue'], 'Structural fire with trapped occupants', 40],
                    ['When should a dispatcher request additional information from a caller?', ['When it does not delay the emergency response', 'Never', 'Only after dispatch', 'Only for medical calls'], 'When it does not delay the emergency response', 40],
                ],
            ],
            [
                'title' => 'Emergency Call Handling Knowledge Check',
                'code' => 'M-401-01',
                'type' => 'written',
                'total' => 20,
                'passing' => 16,
                'minutes' => 20,
                'release' => true,
                'questions' => [
                    ['What information must be confirmed first on an emergency call?', ['Location and nature of the emergency', 'Caller date of birth', 'Insurance provider', 'Vehicle plate number'], 'Location and nature of the emergency', 7],
                    ['What should a dispatcher do if the caller is panicking?', ['Use a calm, clear and directive tone', 'Speak faster to save time', 'End the call', 'Transfer without notice'], 'Use a calm, clear and directive tone', 7],
                    ['When should a call be escalated to a supervisor?', ['When it exceeds the dispatcher\'s authority or resources', 'Every call', 'Only during shift change', 'Never'], 'When it exceeds the dispatcher\'s authority or resources', 6],
                ],
            ],
            [
                'title' => 'Scenario Dispatch Simulation Evaluation',
                'code' => 'M-501-01',
                'type' => 'practical',
                'total' => 100,
                'passing' => 80,
                'minutes' => null,
                'release' => true,
                'questions' => [],
            ],
            [
                'title' => 'Final Practical Dispatch Evaluation',
                'code' => 'M-801-01',
                'type' => 'practical',
                'total' => 100,
                'passing' => 80,
                'minutes' => null,
                'release' => false,
                'questions' => [],
            ],
        ];

        foreach ($definitions as $definition) {
            $module = $modules->get($definition['code']);
            if (! $module) {
                continue;
            }

            $assessment = Assessment::updateOrCreate(
                ['title' => $definition['title']],
                [
                    'training_module_id' => $module->id,
                    'instructions' => $definition['type'] === 'written'
                        ? 'Answer all questions. The passing score is ' . $definition['passing'] . ' of ' . $definition['total'] . ' points.'
                        : 'Practical evaluation scored by the assigned evaluator using the published rubric.',
                    'assessment_type' => $definition['type'],
                    'total_points' => $definition['total'],
                    'passing_score' => $definition['passing'],
                    'time_limit_minutes' => $definition['minutes'],
                    'attempts_allowed' => 2,
                    'is_published' => true,
                    'release_results' => $definition['release'],
                    'available_to' => $module->due_date,
                    'evaluator_id' => $trainer->id,
                    'created_by' => $trainer->id,
                ]
            );

            if ($assessment->questions()->count() === 0) {
                foreach ($definition['questions'] as $sort => [$text, $options, $correct, $points]) {
                    $assessment->questions()->create([
                        'question_type' => 'multiple_choice',
                        'question_text' => $text,
                        'options' => $options,
                        'correct_answer' => ['value' => $correct],
                        'points' => $points,
                        'sort_order' => $sort + 1,
                    ]);
                }
            }
        }
    }

    private function seedSessions($modules): void
    {
        $trainer = User::where('email', 'trainer@cdrrmd.gov.ph')->first();

        foreach ($modules as $module) {
            $startsAt = now()->subDays(4)->startOfDay()->addDays($module->training_day - 1)->setTime(8, 0);
            $title = $module->title . ' — Day ' . $module->training_day . ' Session';

            TrainingSession::updateOrCreate(
                ['title' => $title],
                [
                    'training_module_id' => $module->id,
                    'description' => 'Scheduled delivery for ' . $module->title . '.',
                    'session_type' => $module->activity_type === 'practical' ? 'scenario' : 'classroom',
                    'delivery_mode' => 'onsite',
                    'starts_at' => $startsAt,
                    'ends_at' => $startsAt->copy()->addHours(3),
                    'location' => $module->location,
                    'capacity' => 20,
                    'status' => 'scheduled',
                    'created_by' => $trainer?->id,
                ]
            );
        }
    }

    private function seedCompetencies(Enrollment $enrollment, $selected, User $trainer, User $supervisor, bool $withSelfRatings): void
    {
        CompetencyEvaluation::where('enrollment_id', $enrollment->id)->delete();

        $competencies = ModuleCompetency::whereIn('training_module_id', $selected->pluck('id'))->orderBy('sort_order')->get();
        $index = 0;

        foreach ($competencies as $competency) {
            CompetencyEvaluation::create([
                'enrollment_id' => $enrollment->id,
                'module_competency_id' => $competency->id,
                'evaluation_number' => 1,
                'evaluator_id' => $trainer->id,
                'rating' => $index % 3 === 0 ? 4 : 5,
                'self_rating' => $withSelfRatings && $index < 2 ? 4 : null,
                'self_rated_at' => $withSelfRatings && $index < 2 ? now()->subDay() : null,
                'status' => $index % 4 === 0 ? 'competent' : 'validated',
                'validated_by' => $index % 4 === 0 ? null : $supervisor->id,
                'validated_at' => $index % 4 === 0 ? null : now()->subDay(),
                'feedback' => 'Demonstrates consistent performance with minor coaching points.',
                'strengths' => 'Clear radio discipline and accurate documentation.',
                'improvement_plan' => 'Continue scenario practice for complex multi-agency incidents.',
                'evaluated_at' => now()->subDays(max(1, 12 - $index)),
            ]);
            $index++;
        }
    }

    private function seedAttempts(Enrollment $enrollment, int $completedModules, User $trainer, string $status): void
    {
        $attemptIds = AssessmentAttempt::where('enrollment_id', $enrollment->id)->pluck('id');
        if ($attemptIds->isNotEmpty()) {
            AssessmentResponse::whereIn('assessment_attempt_id', $attemptIds)->delete();
            AssessmentAttempt::whereIn('id', $attemptIds)->delete();
        }

        $assessments = Assessment::orderBy('id')->get();

        if ($completedModules >= 2) {
            $first = $assessments->firstWhere('title', 'Orientation and Governance Quiz');
            if ($first) {
                $this->attempt($first, $enrollment, 9, $trainer);
            }
        }

        if ($completedModules >= 6) {
            $second = $assessments->firstWhere('title', 'Radio Communications Procedures Examination');
            if ($second) {
                $this->attempt($second, $enrollment, 88, $trainer);
            }
        }

        if ($status === 'ongoing' && $completedModules >= 8) {
            $third = $assessments->firstWhere('title', 'Emergency Call Handling Knowledge Check');
            if ($third) {
                AssessmentAttempt::create([
                    'assessment_id' => $third->id,
                    'enrollment_id' => $enrollment->id,
                    'attempt_number' => 1,
                    'started_at' => now()->subHours(2),
                    'status' => 'in_progress',
                ]);
            }
        }

        if ($completedModules >= 18) {
            $practical = $assessments->firstWhere('title', 'Scenario Dispatch Simulation Evaluation');
            if ($practical) {
                $this->attempt($practical, $enrollment, 94, $trainer);
            }
        }
    }

    private function attempt(Assessment $assessment, Enrollment $enrollment, float $score, User $trainer): void
    {
        $attempt = AssessmentAttempt::updateOrCreate(
            ['assessment_id' => $assessment->id, 'enrollment_id' => $enrollment->id, 'attempt_number' => 1],
            [
                'started_at' => now()->subDays(3),
                'submitted_at' => now()->subDays(3),
                'score' => $score,
                'status' => 'evaluated',
                'evaluated_by' => $trainer->id,
                'feedback' => 'Satisfactory performance. Continue reviewing prioritisation criteria.',
            ]
        );

        if ($assessment->questions()->count() > 0) {
            foreach ($assessment->questions as $question) {
                AssessmentResponse::updateOrCreate(
                    ['assessment_attempt_id' => $attempt->id, 'assessment_question_id' => $question->id],
                    [
                        'answer' => ['value' => $question->correct_answer['value'] ?? null],
                        'awarded_points' => $score >= (float) $assessment->passing_score ? $question->points : 0,
                        'evaluated_by' => $trainer->id,
                    ]
                );
            }
        }
    }

    private function seedJournals(Enrollment $enrollment, string $status, int $currentDay, User $trainer, User $supervisor): void
    {
        DailyJournal::where('enrollment_id', $enrollment->id)->delete();

        $lastDay = $status === 'completed' ? 13 : $currentDay;

        foreach (range(1, $lastDay) as $day) {
            $isToday = $day === $currentDay && $status === 'ongoing';
            $isReviewed = ! $isToday && $day < $currentDay;

            DailyJournal::create([
                'enrollment_id' => $enrollment->id,
                'training_day' => $day,
                'journal_date' => now()->subDays(max(0, $currentDay - $day))->toDateString(),
                'accomplishments' => "Completed the scheduled activities for Day {$day}.",
                'activities_attended' => 'Programme activities for the day.',
                'lessons_learned' => 'Reinforced the importance of procedure compliance, clear communication and accurate documentation.',
                'challenges' => $day % 3 === 0 ? 'Maintained composure while handling overlapping scenario inputs.' : 'None significant.',
                'reflections' => 'I am becoming more confident in following the dispatch workflow and escalating when required.',
                'status' => $isToday ? 'submitted' : ($isReviewed ? 'reviewed' : 'submitted'),
                'submitted_at' => now()->subDays(max(0, $currentDay - $day))->setTime(8, 30),
                'reviewed_by' => $isReviewed ? $supervisor->id : null,
                'reviewed_at' => $isReviewed ? now()->subDays(max(0, $currentDay - $day))->setTime(9, 0) : null,
                'supervisor_feedback' => $isReviewed ? 'Clear and complete entry. Continue recording specific timestamps and reference numbers.' : null,
            ]);
        }
    }
}
