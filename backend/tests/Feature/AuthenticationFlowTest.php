<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Testing\TestResponse;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class AuthenticationFlowTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    public static function roleCredentials(): array
    {
        return [
            'admin' => ['admin@cdrrmd.gov.ph', 'Admin@123456', 'admin_section_head'],
            'supervisor' => ['supervisor@cdrrmd.gov.ph', 'Supervisor@12345', 'training_supervisor'],
            'trainee' => ['trainee.ana@cdrrmd.gov.ph', 'Trainee@12345', 'etc_trainee'],
        ];
    }

    /**
     * Extract the encrypted session cookie from a login response so following
     * requests can simulate a real browser retaining the session.
     *
     * @return array<string, string>
     */
    private function sessionCookieFrom(TestResponse $response): array
    {
        foreach ($response->headers->getCookies() as $cookie) {
            if ($cookie->getName() === config('session.cookie')) {
                return [$cookie->getName() => $cookie->getValue()];
            }
        }

        return [];
    }

    /**
     * Simulate the next HTTP request in a fresh request lifecycle with the
     * given browser cookies (Laravel's test client otherwise reuses guards and
     * does not send JSON cookies unless explicitly instructed).
     *
     * @param  array<string, string>  $cookies
     */
    private function sendWithSession(array $cookies): void
    {
        Auth::forgetGuards();
        $this->withCredentials();
        $this->withUnencryptedCookies($cookies);
    }

    #[DataProvider('roleCredentials')]
    public function test_valid_login_establishes_persistent_session_for_each_role(
        string $email,
        string $password,
        string $roleSlug
    ): void {
        $login = $this->postJson('/api/v1/login', [
            'email' => $email,
            'password' => $password,
        ]);

        $login->assertOk()
            ->assertJsonPath('message', 'Login successful.')
            ->assertJsonPath('user.email', $email)
            ->assertJsonPath('user.role.slug', $roleSlug)
            ->assertJsonStructure(['user' => ['id', 'name', 'email', 'role', 'permissions']]);

        $cookies = $this->sessionCookieFrom($login);
        $this->assertNotEmpty($cookies, 'Login must set a persistent session cookie.');

        // The session must persist across subsequent requests without
        // re-authenticating, and /api/v1/user must return HTTP 200.
        $this->sendWithSession($cookies);
        $me = $this->getJson('/api/v1/user');
        $me->assertOk()
            ->assertJsonPath('user.email', $email)
            ->assertJsonPath('user.role.slug', $roleSlug);

        // A protected endpoint is accessible with the same session.
        $this->sendWithSession($cookies);
        $this->getJson('/api/v1/dashboard')->assertOk();
    }

    public function test_invalid_credentials_are_rejected_without_a_session(): void
    {
        $response = $this->postJson('/api/v1/login', [
            'email' => 'admin@cdrrmd.gov.ph',
            'password' => 'wrong-password',
        ]);

        $response->assertStatus(422)
            ->assertJsonPath('message', 'The provided credentials do not match our records.');

        $this->assertGuest();
        $this->getJson('/api/v1/user')->assertStatus(401);
    }

    public function test_unauthenticated_user_endpoint_returns_401(): void
    {
        $this->getJson('/api/v1/user')->assertStatus(401);
    }

    public function test_logout_invalidates_the_authenticated_session(): void
    {
        $login = $this->postJson('/api/v1/login', [
            'email' => 'admin@cdrrmd.gov.ph',
            'password' => 'Admin@123456',
        ]);
        $login->assertOk();
        $cookies = $this->sessionCookieFrom($login);

        $this->sendWithSession($cookies);
        $this->getJson('/api/v1/user')->assertOk();

        $this->sendWithSession($cookies);
        $this->postJson('/api/v1/logout')->assertOk();

        $this->sendWithSession($cookies);
        $this->getJson('/api/v1/user')->assertStatus(401);
    }

    public function test_inactive_account_cannot_keep_an_authenticated_session(): void
    {
        $user = User::where('email', 'admin@cdrrmd.gov.ph')->firstOrFail();
        $user->update(['account_status' => User::STATUS_INACTIVE]);

        $this->postJson('/api/v1/login', [
            'email' => 'admin@cdrrmd.gov.ph',
            'password' => 'Admin@123456',
        ])->assertStatus(403);

        $this->assertGuest();
    }
}
