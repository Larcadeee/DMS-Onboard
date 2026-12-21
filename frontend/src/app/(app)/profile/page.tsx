"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useDropzone } from "react-dropzone";
import { api } from "@/lib/api/client";
import { useApi, clearApiCache } from "@/lib/hooks";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/components/ui/Toast";
import { formatDateTime, type AuthUser } from "@/lib/format";
import { Avatar } from "@/components/ui/Avatar";
import { Badge, Button, Card, DetailRow, ErrorState, Field, Icon, IconButton, Input, PageHeader, PageLoading, Spinner, StatCard, buttonClassName, cn } from "@/components/ui/Primitives";

const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const ALLOWED_PHOTO_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

interface ProfileUser extends AuthUser {
  role: { id: number; name: string; slug: string } | null;
}

export default function ProfilePage() {
  const { refresh, updateUser } = useAuth();
  const toast = useToast();
  const { data, loading, error, refetch } = useApi<{ user: ProfileUser }>("/api/v1/profile");
  const [profile, setProfile] = useState<ProfileUser | null>(null);
  const [form, setForm] = useState({ first_name: "", middle_name: "", last_name: "", email: "", contact_number: "" });
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [formError, setFormError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!data?.user) return;
    setProfile(data.user);
    setForm({
      first_name: data.user.first_name ?? "",
      middle_name: data.user.middle_name ?? "",
      last_name: data.user.last_name ?? "",
      email: data.user.email,
      contact_number: data.user.contact_number ?? "",
    });
  }, [data]);

  useEffect(() => {
    if (!photo) {
      setPreview(null);
      return;
    }

    const url = URL.createObjectURL(photo);
    setPreview(url);

    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const displayName = useMemo(
    () => [form.first_name, form.middle_name, form.last_name].filter(Boolean).join(" ").trim() || profile?.name || "User",
    [form.first_name, form.middle_name, form.last_name, profile?.name]
  );

  function choosePhoto(file?: File) {
    setFormError("");
    setSuccess("");

    if (!file) {
      setPhoto(null);
      return;
    }

    if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
      setFormError("Profile photos must be a JPG, JPEG, PNG, or WebP image.");
      return;
    }

    if (file.size > MAX_PHOTO_BYTES) {
      setFormError("Profile photos must be 2 MB or smaller.");
      return;
    }

    setPhoto(file);
  }

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: {
      "image/jpeg": [".jpg", ".jpeg"],
      "image/png": [".png"],
      "image/webp": [".webp"],
    },
    maxSize: MAX_PHOTO_BYTES,
    multiple: false,
    onDrop: (acceptedFiles, fileRejections) => {
      if (fileRejections.length > 0) {
        const code = fileRejections[0]?.errors?.[0]?.code;
        setPhoto(null);
        setFormError(
          code === "file-too-large"
            ? "Profile photos must be 2 MB or smaller."
            : "Profile photos must be a JPG, JPEG, PNG, or WebP image."
        );
        return;
      }

      choosePhoto(acceptedFiles[0]);
    },
  });

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFormError("");
    setSuccess("");

    try {
      const payload = new FormData();
      payload.append("first_name", form.first_name.trim());
      payload.append("middle_name", form.middle_name.trim());
      payload.append("last_name", form.last_name.trim());
      payload.append("email", form.email.trim());
      payload.append("contact_number", form.contact_number.trim());

      if (photo) {
        payload.append("profile_photo", photo);
      }

      const result = await api.post<{ message: string; user: ProfileUser }>("/api/v1/profile", payload);
      setProfile(result.user);
      setForm({
        first_name: result.user.first_name ?? "",
        middle_name: result.user.middle_name ?? "",
        last_name: result.user.last_name ?? "",
        email: result.user.email,
        contact_number: result.user.contact_number ?? "",
      });
      updateUser(result.user);
      clearApiCache();
      setPhoto(null);
      setSuccess("Your profile has been updated.");
      toast.notify("Profile updated successfully.");
      await refresh();
      await refetch();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Unable to update your profile.");
    } finally {
      setSaving(false);
    }
  }

  async function removePhoto() {
    if (!window.confirm("Remove your current profile photo?")) return;

    setRemoving(true);
    setFormError("");
    setSuccess("");

    try {
      const result = await api.delete<{ message: string; user: ProfileUser }>("/api/v1/profile/photo");
      setProfile(result.user);
      setForm({
        first_name: result.user.first_name ?? "",
        middle_name: result.user.middle_name ?? "",
        last_name: result.user.last_name ?? "",
        email: result.user.email,
        contact_number: result.user.contact_number ?? "",
      });
      updateUser(result.user);
      clearApiCache();
      setPhoto(null);
      setSuccess("Your profile photo has been removed.");
      await refresh();
      await refetch();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Unable to remove your profile photo.");
    } finally {
      setRemoving(false);
    }
  }

  return (
      <div className="space-y-5">
        <PageHeader
          title="My Profile"
          description="Manage your personal information and profile photo."
          breadcrumb="Workspace"
          actions={<Link href="/change-password" className={buttonClassName("secondary", "md")}>Change password</Link>}
        />

        {loading && <PageLoading label="Loading profile" />}
        {error && <ErrorState message={error} onRetry={refetch} />}

        {profile && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <StatCard title="Role" value={profile.role?.name ?? "—"} />
              <StatCard title="Unread Notifications" value={profile.unread_notifications} tone="default" />
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card title="Profile Photo" description="JPG, JPEG, PNG or WebP · maximum 2 MB.">
                <div className="flex flex-col items-center gap-3 text-center">
                  <Avatar src={preview ?? profile.avatar_url} name={displayName} size="lg" />

                  <div
                    {...getRootProps()}
                    className={cn(
                      "w-full cursor-pointer rounded-lg border border-dashed px-4 py-5 transition-colors",
                      isDragActive
                        ? "border-brand bg-brand-soft/40"
                        : "border-line hover:border-brand/50 hover:bg-canvas"
                    )}
                  >
                    <input {...getInputProps()} aria-label="Upload profile photo" />
                    <Icon name="upload" className="mx-auto h-5 w-5 text-muted" />
                    <p className="mt-1.5 text-xs font-medium text-ink-soft">
                      {isDragActive ? "Drop the image here" : "Drag and drop an image, or click to browse"}
                    </p>
                    <p className="mt-0.5 text-[10px] text-faint">JPG, PNG or WebP · max 2 MB</p>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {profile.avatar_url && !photo && (
                      <IconButton
                        label="Remove profile photo"
                        variant="danger-ghost"
                        onClick={removePhoto}
                        disabled={removing}
                        aria-busy={removing || undefined}
                      >
                        {removing ? <Spinner /> : <Icon name="delete" className="h-4 w-4" />}
                      </IconButton>
                    )}
                    {photo && (
                      <IconButton
                        label="Cancel photo selection"
                        onClick={() => setPhoto(null)}
                      >
                        <Icon name="close" className="h-4 w-4" />
                      </IconButton>
                    )}
                  </div>
                  {photo && <p className="text-xs text-muted">New photo selected. Save changes to apply.</p>}
                </div>
              </Card>

              <Card title="Personal Information" className="lg:col-span-2">
                <form onSubmit={save} className="space-y-4">
                  {(formError || success) && (
                    <div className={`rounded-md border px-3.5 py-2.5 text-xs leading-5 ${formError ? "border-danger-border bg-danger-soft text-danger" : "border-success-border bg-brand-soft text-brand-dark"}`} role="status">
                      {formError || success}
                    </div>
                  )}

                  <div className="grid gap-4 sm:grid-cols-3">
                    <Field label="First Name" required>
                      <Input required maxLength={100} value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} />
                    </Field>
                    <Field label="Middle Name">
                      <Input maxLength={100} value={form.middle_name} onChange={(e) => setForm({ ...form, middle_name: e.target.value })} />
                    </Field>
                    <Field label="Last Name" required>
                      <Input required maxLength={100} value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} />
                    </Field>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Email Address" required hint="Used for signing in to the system.">
                      <Input required type="email" maxLength={255} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                    </Field>
                    <Field label="Contact Number">
                      <Input
                        maxLength={50}
                        placeholder="Enter your mobile number"
                        value={form.contact_number}
                        onChange={(e) => setForm({ ...form, contact_number: e.target.value })}
                      />
                    </Field>
                  </div>

                  <div className="flex items-center justify-end gap-2 border-t pt-4">
                    <Button type="button" variant="secondary" onClick={() => { setForm({
                      first_name: profile.first_name ?? "",
                      middle_name: profile.middle_name ?? "",
                      last_name: profile.last_name ?? "",
                      email: profile.email,
                      contact_number: profile.contact_number ?? "",
                    }); setPhoto(null); setFormError(""); setSuccess(""); }}>
                      Reset
                    </Button>
                    <Button type="submit" loading={saving}>{saving ? "Saving changes" : "Save changes"}</Button>
                  </div>
                </form>
              </Card>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card title="Account Details">
                <dl className="divide-y">
                  <DetailRow label="Role" value={profile.role?.name ?? "—"} />
                  <DetailRow label="Account status" value={<Badge status={profile.is_active ? "active" : "inactive"}>{profile.is_active ? "Active" : "Inactive"}</Badge>} />
                  <DetailRow label="Last login" value={formatDateTime(profile.last_login_at)} />
                </dl>
                <p className="mt-3 text-xs text-faint">
                  Role, account status and employment details are managed by administrators and cannot be changed here.
                </p>
              </Card>

            </div>
          </>
        )}
      </div>
  );
}
