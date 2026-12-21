<?php

namespace Tests\Feature;

use App\Models\Image;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ProfileTest extends TestCase
{
    use RefreshDatabase;

    protected function user(array $attributes = []): User
    {
        $role = Role::firstOrCreate(
            ['slug' => 'trainer_evaluator'],
            ['name' => 'Trainer / Evaluator', 'is_active' => true]
        );

        return User::factory()->create(array_merge([
            'role_id' => $role->id,
            'is_active' => true,
            'must_change_password' => false,
        ], $attributes));
    }

    public function test_user_can_view_and_update_own_profile(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->getJson('/api/v1/profile')
            ->assertOk()
            ->assertJsonPath('user.id', $user->id);

        $this->actingAs($user)
            ->post('/api/v1/profile', [
                'first_name' => 'Jose',
                'middle_name' => 'Dela',
                'last_name' => 'Cruz',
                'email' => $user->email,
                'contact_number' => '+63 917 555 1234',
            ])
            ->assertOk()
            ->assertJsonPath('user.name', 'Jose Dela Cruz')
            ->assertJsonPath('user.unread_notifications', 0);

        $user->refresh();

        $this->assertSame('Jose Dela Cruz', $user->name);
        $this->assertSame('+63 917 555 1234', $user->contact_number);
        $this->assertTrue($user->is_active);
    }

    public function test_profile_update_validates_email_and_photo_format(): void
    {
        $user = $this->user();

        $this->actingAs($user)
            ->post('/api/v1/profile', [
                'first_name' => 'Jose',
                'last_name' => 'Cruz',
                'email' => 'not-an-email',
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('email');

        $this->actingAs($user)
            ->post('/api/v1/profile', [
                'first_name' => 'Jose',
                'last_name' => 'Cruz',
                'email' => 'jose@example.com',
                'profile_photo' => UploadedFile::fake()->create('malware.exe', 10, 'application/octet-stream'),
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('profile_photo');
    }

    public function test_user_can_upload_profile_image(): void
    {
        $user = $this->user();

        $this->actingAs($user)
            ->post('/api/v1/profile', [
                'first_name' => 'Jose',
                'last_name' => 'Cruz',
                'email' => $user->email,
                'profile_photo' => UploadedFile::fake()->image('avatar.png', 200, 200),
            ])
            ->assertOk();

        // Check that image record was created
        $image = Image::where('user_id', $user->id)->first();
        $this->assertNotNull($image);
        $this->assertNotNull($image->title);
        $this->assertNotNull($image->path);
        $this->assertNotNull($image->url);

        // Check that the URL contains storage/ path
        $this->assertStringContainsString('storage/', $image->url);

        // Verify the file exists in storage
        $this->assertTrue(Storage::disk('public')->exists($image->path));
    }

    public function test_user_can_replace_profile_image(): void
    {
        $user = $this->user();

        // First upload
        $this->actingAs($user)
            ->post('/api/v1/profile', [
                'first_name' => 'Jose',
                'last_name' => 'Cruz',
                'email' => $user->email,
                'profile_photo' => UploadedFile::fake()->image('avatar1.png', 200, 200),
            ])
            ->assertOk();

        $image1 = Image::where('user_id', $user->id)->first();
        $this->assertNotNull($image1);

        // Replace with new image
        $this->actingAs($user)
            ->post('/api/v1/profile', [
                'first_name' => 'Jose',
                'last_name' => 'Cruz',
                'email' => $user->email,
                'profile_photo' => UploadedFile::fake()->image('avatar2.png', 200, 200),
            ])
            ->assertOk();

        // Check that only one image record exists (the new one)
        $images = Image::where('user_id', $user->id)->get();
        $this->assertCount(1, $images);
        $image2 = $images->first();
        $this->assertNotNull($image2);
        $this->assertStringContainsString('avatar2', $image2->title);

        // Verify URL changed
        $this->assertNotSame($image1->url, $image2->url);
    }

    public function test_user_without_image_gets_null_avatar_url(): void
    {
        $user = $this->user(); // No image uploaded

        $this->actingAs($user)
            ->getJson('/api/v1/profile')
            ->assertOk();

        $this->assertNull($user->fresh()->avatar_url);
    }
}
