"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiRequest } from "@/lib/api/client";
import { useAuth } from "@/lib/auth";
import { Button, Field, Icon, Input } from "@/components/ui/Primitives";

export default function ChangePasswordPage() {
  const router = useRouter();
  const { user, refresh } = useAuth();

  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function goBack() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
      return;
    }

    router.push(user?.role?.slug === "etc_trainee" ? "/trainee/dashboard" : "/dashboard");
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    if (password !== confirmation) {
      setError("New passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      await apiRequest("/api/v1/change-password", {
        method: "POST",
        body: JSON.stringify({
          current_password: currentPassword,
          password,
          password_confirmation: confirmation,
        }),
      });

      // Refresh the auth context so AuthGuard sees must_change_password=false
      // before navigating away from this page.
      const me = await refresh();
      const home = me?.role?.slug === "etc_trainee" ? "/trainee/dashboard" : "/dashboard";
      router.replace(home);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to change password."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
      <div className="mx-auto w-full max-w-xl py-4">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={goBack}
              title="Return to the previous page"
              aria-label="Go back to the previous page"
            >
              <Icon name="chevronLeft" className="h-4 w-4" />
              Back
            </Button>

            <div className="mt-8">
              <p className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
                <span className="h-px w-4 bg-brand" aria-hidden="true" />
                Account security
              </p>
              <h1 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Change password</h1>
              <p className="mt-2 max-w-md text-sm leading-6 text-muted">
                {user?.must_change_password
                  ? "Your temporary password must be replaced before you can continue."
                  : "Choose a new password for your CDRRMD DMS account."}
              </p>

              <div className="mt-6 rounded-lg border border-line bg-surface p-5 sm:p-6">
                <form onSubmit={handleSubmit} className="space-y-4">
                  <Field label="Current password" required>
                    <Input
                      type="password"
                      required
                      autoComplete="current-password"
                      placeholder="Enter your current password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                    />
                  </Field>

                  <Field label="New password" required hint="At least 12 characters. Use a mix of uppercase, lowercase and numbers.">
                    <Input
                      type="password"
                      required
                      minLength={12}
                      autoComplete="new-password"
                      placeholder="Enter a new password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </Field>

                  <Field label="Confirm new password" required>
                    <Input
                      type="password"
                      required
                      minLength={12}
                      autoComplete="new-password"
                      placeholder="Re-enter the new password"
                      value={confirmation}
                      onChange={(e) => setConfirmation(e.target.value)}
                    />
                  </Field>

                  {error && (
                    <p role="alert" className="rounded-md border border-danger-border bg-danger-soft px-3.5 py-2.5 text-xs leading-5 text-danger">
                      {error}
                    </p>
                  )}

                  <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
                    <Button type="button" variant="secondary" onClick={goBack}>
                      Cancel
                    </Button>
                    <Button type="submit" loading={loading}>
                      {loading ? "Updating password" : "Update password"}
                    </Button>
                  </div>
                </form>
              </div>

              <p className="mt-4 text-[11px] leading-5 text-muted">
                Changing your password signs out other active sessions on your account.
              </p>
            </div>
      </div>
  );
}
