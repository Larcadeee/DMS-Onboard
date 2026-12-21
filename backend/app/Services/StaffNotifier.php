<?php

namespace App\Services;

use App\Models\Notification;
use App\Models\User;

/**
 * Central notification fan-out for staff-facing events.
 *
 * Every registered submission (admission request, journal, activity
 * completion, assessment submission) is persisted for both Administrators
 * and Supervisors so the two accounts stay in sync.
 */
class StaffNotifier
{
    public const STAFF_ROLES = ['admin_section_head', 'training_supervisor'];

    /**
     * Notify every active Administrator and Supervisor.
     *
     * @return int number of notifications created
     */
    public function notifyStaff(string $title, string $message, ?string $link = null, string $type = 'system'): int
    {
        $recipientIds = User::query()
            ->where('is_active', true)
            ->whereHas('role', fn ($query) => $query->whereIn('slug', self::STAFF_ROLES))
            ->pluck('id');

        foreach ($recipientIds as $userId) {
            Notification::create([
                'user_id' => $userId,
                'title' => $title,
                'message' => $message,
                'type' => $type,
                'link' => $link,
            ]);
        }

        return $recipientIds->count();
    }

    /** Notify a single user (for example the trainee whose record changed). */
    public function notifyUser(?int $userId, string $title, string $message, ?string $link = null, string $type = 'system'): ?Notification
    {
        if (! $userId) {
            return null;
        }

        return Notification::create([
            'user_id' => $userId,
            'title' => $title,
            'message' => $message,
            'type' => $type,
            'link' => $link,
        ]);
    }

    /** Human-readable trainee label used in notification messages. */
    public function personName(User $user): string
    {
        $name = trim(implode(' ', array_filter([$user->first_name, $user->middle_name, $user->last_name])));

        return $name !== '' ? $name : $user->displayName();
    }
}
