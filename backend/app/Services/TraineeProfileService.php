<?php

namespace App\Services;

use App\Models\Trainee;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Ensures every Trainee-role user has a linked Trainee record.
 *
 * Trainee accounts can be created through several paths (self-registration
 * followed by administrator approval, or direct creation in the Users screen).
 * The onboarding portal operates on the Trainee profile, so it is provisioned
 * centrally here instead of implicitly creating partial records per endpoint.
 */
class TraineeProfileService
{
    public function ensureForUser(User $user): ?Trainee
    {
        $user->loadMissing('role');

        if ($user->role?->slug !== 'etc_trainee') {
            return null;
        }

        $existing = $user->trainee()->first();
        if ($existing) {
            return $existing;
        }

        // An archived trainee must not be silently re-created.
        if ($user->trainee()->withTrashed()->exists()) {
            return null;
        }

        $trainee = DB::transaction(function () use ($user) {
            return Trainee::create([
                'user_id' => $user->id,
                'trainee_number' => $this->generateTraineeNumber($user),
                'first_name' => $this->firstName($user),
                'last_name' => $this->lastName($user),
                'middle_name' => $user->middle_name,
                'contact_number' => $user->contact_number,
                'trainee_status' => 'registered',
                'employment_status' => 'applicant',
            ]);
        });

        $user->setRelation('trainee', $trainee);

        return $trainee;
    }

    public function forUser(User $user): Trainee
    {
        $trainee = $this->ensureForUser($user);

        abort_unless($trainee, 403, 'You do not have access to the trainee portal.');

        return $trainee;
    }

    private function firstName(User $user): string
    {
        if (!empty($user->first_name)) {
            return $user->first_name;
        }

        $name = trim((string) $user->name);
        if ($name === '') {
            return 'Trainee';
        }

        return Str::contains($name, ' ') ? Str::before($name, ' ') : $name;
    }

    private function lastName(User $user): string
    {
        if (!empty($user->last_name)) {
            return $user->last_name;
        }

        $name = trim((string) $user->name);
        if ($name !== '' && Str::contains($name, ' ')) {
            return Str::after($name, ' ');
        }

        return 'User';
    }

    private function generateTraineeNumber(User $user): string
    {
        $base = 'TRN-' . now()->format('Y') . '-' . str_pad((string) $user->id, 5, '0', STR_PAD_LEFT);
        $number = $base;
        $suffix = 1;

        while (Trainee::withTrashed()->where('trainee_number', $number)->exists()) {
            $number = $base . '-' . $suffix;
            $suffix++;
        }

        return $number;
    }
}
