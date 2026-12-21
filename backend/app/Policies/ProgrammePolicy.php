<?php

namespace App\Policies;

use App\Models\Programme;
use App\Models\User;

/**
 * Authorisation for onboarding programmes.
 *
 * Browsing an *available* programme is not an administrative capability: a
 * trainee must be able to see what the section has published so they can
 * apply. Managing programme content stays behind the `programs.*`
 * permissions (enforced on the routes and checked here for drafts).
 */
class ProgrammePolicy
{
    /** Any active authenticated user may browse the programme catalogue. */
    public function viewAny(User $user): bool
    {
        return $user->is_active;
    }

    /** Published/active programmes are visible to signed-in users; drafts are staff-only. */
    public function view(User $user, Programme $programme): bool
    {
        if (! $user->is_active) {
            return false;
        }

        if ($programme->is_active && $programme->status === 'active') {
            return true;
        }

        return $user->hasPermission('programs.update');
    }

    /**
     * Only trainees may apply. Whether the programme is currently open is a
     * business rule handled by the controller, which returns a descriptive
     * 422 instead of a blanket 403.
     */
    public function apply(User $user, Programme $programme): bool
    {
        return $user->is_active && $user->role?->slug === 'etc_trainee';
    }
}
