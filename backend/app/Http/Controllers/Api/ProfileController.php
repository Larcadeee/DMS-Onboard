<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Image;
use App\Models\Notification;
use App\Models\User;
use App\Services\AuditLogger;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Illuminate\Http\UploadedFile;

class ProfileController extends Controller
{
    public function show(Request $request)
    {
        return response()->json([
            'user' => $this->present($request->user()),
        ]);
    }

    public function update(Request $request, AuditLogger $audit)
    {
        $user = $request->user();

        $data = $request->validate([
            'first_name' => ['required', 'string', 'max:100'],
            'middle_name' => ['nullable', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->id)],
            'contact_number' => ['nullable', 'string', 'max:50', 'regex:/^[0-9+()\\-\\s]*$/'],
            'profile_photo' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ]);

        DB::transaction(function () use ($request, $user, $data, $audit) {
            $user->fill([
                'first_name' => $data['first_name'],
                'middle_name' => $data['middle_name'] ?? null,
                'last_name' => $data['last_name'],
                'email' => $data['email'],
                'contact_number' => $data['contact_number'] ?? null,
            ]);
            $user->name = $user->displayName();

            // Handle profile photo upload/replacement
            if ($request->hasFile('profile_photo')) {
                // Store new image using Laravel Storage (public disk)
                $file = $request->file('profile_photo');
                $path = $file->store('profile-photos', 'public'); // Stores to storage/app/public/profile-photos/

                // Query existing image record for this user
                $existingImage = Image::where('user_id', $user->id)->first();

                // Create or update Image record
                if ($existingImage) {
                    // Update existing image record
                    $existingImage->path = $path;
                    $existingImage->mime_type = $file->getClientMimeType();
                    $existingImage->title = $file->getClientOriginalName();
                    $existingImage->save();
                    $image = $existingImage;
                } else {
                    // Create new Image record
                    $image = new Image();
                    $image->user_id = $user->id;
                    $image->path = $path;
                    $image->mime_type = $file->getClientMimeType();
                    $image->title = $file->getClientOriginalName();
                    $image->save();
                }

                // Update profile_photo_path for backward compatibility
                $user->profile_photo_path = $image->path;
            }

            $user->save();

            $audit->record(
                $request,
                'profile.updated',
                'User',
                $user->id,
                'Profile information updated.',
                ['photo_updated' => $request->hasFile('profile_photo')]
            );
        });

        return response()->json([
            'message' => 'Profile updated successfully.',
            'user' => $this->present($user->fresh()),
        ]);
    }

    protected function present(User $user): array
    {
        $user->loadMissing('role.permissions');

        // Get the user's profile image
        $image = $user->image;

        return [
            'id' => $user->id,
            'name' => $user->displayName(),
            'first_name' => $user->first_name,
            'middle_name' => $user->middle_name,
            'last_name' => $user->last_name,
            'email' => $user->email,
            'contact_number' => $user->contact_number,
            // Use the Image model's URL accessor, fall back to null if no image
            'avatar_url' => $image ? $image->url : null,
            'role' => $user->role,
            'permissions' => $user->role?->permissions->pluck('slug')->values() ?? [],
            'trainee_id' => $user->trainee?->id,
            'must_change_password' => $user->must_change_password,
            'is_active' => $user->is_active,
            'account_status' => $user->account_status,
            'last_login_at' => $user->last_login_at,
            'unread_notifications' => Notification::where('user_id', $user->id)->whereNull('read_at')->count(),
        ];
    }
}