"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, query, type Paginated } from "@/lib/api/client";
import { useApi, useDebounced } from "@/lib/hooks";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/components/ui/Toast";
import { formatDateTime } from "@/lib/format";
import { ActionMenu, type ActionMenuItem, Badge, Button, Card, Field, Icon, IconButton, Input, Modal, PageHeader, Pagination, SearchInput, Select, Spinner, Textarea } from "@/components/ui/Primitives";
import { DataTable } from "@/components/ui/DataTable";
import { Avatar } from "@/components/ui/Avatar";

type AccountStatus = "PENDING" | "ACTIVE" | "REJECTED" | "INACTIVE";

interface UserRow {
  id: number;
  name: string;
  first_name?: string | null;
  middle_name?: string | null;
  last_name?: string | null;
  contact_number?: string | null;
  avatar_url?: string | null;
  email: string;
  is_active: boolean;
  account_status: AccountStatus;
  status_reason?: string | null;
  approved_at?: string | null;
  approver?: { id: number; name: string } | null;
  must_change_password: boolean;
  last_login_at?: string;
  created_at?: string;
  role?: { id: number; name: string; slug: string };
}

interface Role { id: number; name: string; slug: string }

type PendingAction = "reject" | "deactivate" | "delete" | null;

const blank = { first_name: "", middle_name: "", last_name: "", contact_number: "", email: "", role_id: "", password: "", password_confirmation: "" };
const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const ALLOWED_PHOTO_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

const STATUS_LABEL: Record<AccountStatus, string> = {
  PENDING: "Pending",
  ACTIVE: "Active",
  REJECTED: "Rejected",
  INACTIVE: "Inactive",
};

const STATUS_FILTERS: Array<{ value: string; label: string }> = [
  { value: "", label: "All statuses" },
  { value: "PENDING", label: "Pending approval" },
  { value: "ACTIVE", label: "Active" },
  { value: "REJECTED", label: "Rejected" },
  { value: "INACTIVE", label: "Inactive" },
];

export default function UsersPage() {
  const router = useRouter();
  const { can, user: currentUser } = useAuth();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<UserRow | null>(null);
  const [form, setForm] = useState<Record<string, string>>(blank);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [resetFor, setResetFor] = useState<UserRow | null>(null);
  const [resetForm, setResetForm] = useState({ password: "", password_confirmation: "" });
  const [resetError, setResetError] = useState("");
  const [resetting, setResetting] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [removingPhoto, setRemovingPhoto] = useState(false);

  const [confirmFor, setConfirmFor] = useState<UserRow | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  const debounced = useDebounced(search);
  const list = useApi<Paginated<UserRow>>(
    `/api/v1/users${query({ search: debounced, status: statusFilter, role_id: roleFilter, page })}`
  );
  const pending = useApi<Paginated<UserRow>>("/api/v1/users?status=PENDING&per_page=1");
  const roles = useApi<Role[]>("/api/v1/lookups/roles");

  const pendingCount = pending.data?.total ?? 0;

  function resetFilters() {
    setStatusFilter("");
    setRoleFilter("");
    setSearch("");
    setPage(1);
  }

  function openCreate() {
    setEditing(null);
    setForm(blank);
    setError("");
    setPhoto(null);
    setPhotoPreview(null);
    setOpen(true);
  }

  function openEdit(row: UserRow) {
    setEditing(row);
    setForm({
      first_name: row.first_name ?? "",
      middle_name: row.middle_name ?? "",
      last_name: row.last_name ?? "",
      contact_number: row.contact_number ?? "",
      email: row.email,
      role_id: String(row.role?.id ?? ""),
      password: "",
      password_confirmation: "",
    });
    setError("");
    setPhoto(null);
    setPhotoPreview(null);
    setOpen(true);
  }

  function choosePhoto(file?: File) {
    if (!file) {
      setPhoto(null);
      setPhotoPreview(null);
      return;
    }

    if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
      setError("Profile photos must be a JPG, JPEG, PNG, or WebP image.");
      return;
    }

    if (file.size > MAX_PHOTO_BYTES) {
      setError("Profile photos must be 2 MB or smaller.");
      return;
    }

    setError("");
    setPhoto(file);
    setPhotoPreview(URL.createObjectURL(file));
  }

  async function removePhoto() {
    if (!editing) return;
    if (!window.confirm("Remove this user's profile photo?")) return;

    setRemovingPhoto(true);
    setError("");

    try {
      await api.delete<{ user: UserRow }>(`/api/v1/users/${editing.id}/photo`);
      setEditing({ ...editing, avatar_url: null });
      setPhoto(null);
      setPhotoPreview(null);
      toast.notify("Profile photo removed.");
      await list.refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to remove profile photo.");
    } finally {
      setRemovingPhoto(false);
    }
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");

    const name = [form.first_name, form.middle_name, form.last_name].filter(Boolean).join(" ").trim();
    const profileFields = {
      name,
      first_name: form.first_name,
      middle_name: form.middle_name,
      last_name: form.last_name,
      contact_number: form.contact_number,
    };

    try {
      let userId = editing?.id;

      if (editing) {
        await api.put(`/api/v1/users/${editing.id}`, {
          ...profileFields,
          email: form.email,
          role_id: Number(form.role_id),
        });
      } else {
        const created = await api.post<{ user: UserRow }>("/api/v1/users", {
          ...profileFields,
          email: form.email,
          role_id: Number(form.role_id),
          password: form.password,
          password_confirmation: form.password_confirmation,
        });
        userId = created.user.id;
      }

      if (photo && userId) {
        const payload = new FormData();
        payload.append("profile_photo", photo);
        await api.post(`/api/v1/users/${userId}/photo`, payload);
      }

      toast.notify(editing ? "User updated." : "User account created. They must change the password on first login.");
      setOpen(false);
      setPhoto(null);
      setPhotoPreview(null);
      await list.refetch();
      await pending.refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save user.");
    } finally {
      setSaving(false);
    }
  }

  async function resetPassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!resetFor) return;
    setResetting(true);
    setResetError("");

    try {
      await api.post(`/api/v1/users/${resetFor.id}/reset-password`, resetForm);
      toast.notify("Password reset. The user must change it upon next login.");
      setResetFor(null);
      setResetForm({ password: "", password_confirmation: "" });
    } catch (err) {
      setResetError(err instanceof Error ? err.message : "Unable to reset password.");
    } finally {
      setResetting(false);
    }
  }

  async function runStatusAction(row: UserRow, action: "approve" | "activate" | "deactivate" | "delete") {
    setActionBusy(true);
    setActionError("");

    try {
      if (action === "approve") {
        await api.post(`/api/v1/users/${row.id}/approve`);
        toast.notify(`${row.name}'s account approved.`);
      } else if (action === "activate") {
        await api.post(`/api/v1/users/${row.id}/activate`);
        toast.notify(`${row.name}'s account activated.`);
      } else if (action === "deactivate") {
        await api.post(`/api/v1/users/${row.id}/deactivate`);
        toast.notify(`${row.name}'s account deactivated.`);
      } else {
        await api.delete(`/api/v1/users/${row.id}`);
        toast.notify(`${row.name}'s account deleted.`);
      }

      setConfirmFor(null);
      setPendingAction(null);
      setRejectReason("");
      await list.refetch();
      await pending.refetch();

      if (row.id === currentUser?.id) {
        router.replace("/login");
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to complete this action.");
    } finally {
      setActionBusy(false);
    }
  }

  async function submitReject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!confirmFor) return;

    setActionBusy(true);
    setActionError("");

    try {
      await api.post(`/api/v1/users/${confirmFor.id}/reject`, { reason: rejectReason.trim() || null });
      toast.notify(`${confirmFor.name}'s registration rejected.`);
      setConfirmFor(null);
      setPendingAction(null);
      setRejectReason("");
      await list.refetch();
      await pending.refetch();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to reject this registration.");
    } finally {
      setActionBusy(false);
    }
  }

  function openConfirm(row: UserRow, action: Exclude<PendingAction, null>) {
    setConfirmFor(row);
    setPendingAction(action);
    setRejectReason("");
    setActionError("");
  }

  return (
    <>
      <div className="space-y-5">
        <PageHeader
          title="User Account Management"
          description="Review registrations, manage access and maintain staff accounts."
          breadcrumb="Administration"
          actions={can("users.create") ? <Button onClick={openCreate}><Icon name="add" className="h-4 w-4" />Add user</Button> : undefined}
        />

        {can("users.approve") && pendingCount > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning-border bg-warning-soft px-4 py-3">
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-md bg-warning-soft text-warning">
                <Icon name="alert" className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-medium text-warning">
                  {pendingCount} registration{pendingCount === 1 ? "" : "s"} awaiting approval
                </p>
                <p className="text-xs text-warning">Approve or reject pending trainee registrations to control access.</p>
              </div>
            </div>
            <Button size="sm" variant="secondary" onClick={() => { setStatusFilter("PENDING"); setPage(1); }}>
              Review pending
            </Button>
          </div>
        )}

        <Card>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <SearchInput value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search name or email..." />
            <Select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="w-44">
              {STATUS_FILTERS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </Select>
            <Select value={roleFilter} onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }} className="w-48">
              <option value="">All roles</option>
              {roles.data?.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
            </Select>
            {(search || statusFilter || roleFilter) && (
              <IconButton label="Clear filters" onClick={resetFilters}>
                <Icon name="close" className="h-4 w-4" />
              </IconButton>
            )}
          </div>

          <DataTable
            rows={list.data?.data ?? []}
            loading={list.loading}
            error={list.error}
            onRetry={list.refetch}
            columns={[
              {
                key: "name",
                label: "User",
                render: (row) => (
                  <div className="flex items-center gap-2">
                    <Avatar src={row.avatar_url} name={row.name} size="sm" />
                    <div>
                      <p className="font-medium">
                        {row.name}
                        {row.id === currentUser?.id && <span className="ml-1 text-xs text-faint">(you)</span>}
                      </p>
                      <p className="text-xs text-faint">{row.email}</p>
                    </div>
                  </div>
                ),
              },
              { key: "role", label: "Role", render: (row) => row.role?.name ?? "—" },
              {
                key: "status",
                label: "Status",
                render: (row) => (
                  <div className="space-y-1">
                    <Badge status={row.account_status}>{STATUS_LABEL[row.account_status] ?? row.account_status}</Badge>
                    {row.account_status === "REJECTED" && row.status_reason && (
                      <p className="max-w-[220px] text-[11px] leading-4 text-faint" title={row.status_reason}>
                        {row.status_reason}
                      </p>
                    )}
                  </div>
                ),
              },
              { key: "password", label: "Password", render: (row) => row.must_change_password ? <Badge status="pending">Change required</Badge> : "Set" },
              { key: "last_login", label: "Last Login", render: (row) => formatDateTime(row.last_login_at) },
              {
                key: "actions",
                label: "Actions",
                render: (row) => {
                  const isSelf = row.id === currentUser?.id;
                  const isPending = row.account_status === "PENDING";
                  const isActive = row.account_status === "ACTIVE";

                  if (isPending) {
                    if (!can("users.approve")) return <span className="text-xs text-faint">Awaiting review</span>;

                    return (
                      <div className="flex flex-wrap items-center gap-1">
                        <Button size="sm" onClick={() => runStatusAction(row, "approve")} title="Approve registration">
                          <Icon name="approve" className="h-4 w-4" />
                          Approve
                        </Button>
                        <IconButton label="Reject registration" variant="danger-ghost" onClick={() => openConfirm(row, "reject")}>
                          <Icon name="close" className="h-4 w-4" />
                        </IconButton>
                      </div>
                    );
                  }

                  const menuItems: ActionMenuItem[] = [];
                  if (can("users.update")) {
                    menuItems.push({
                      label: "Reset password",
                      icon: "key",
                      onSelect: () => {
                        setResetFor(row);
                        setResetError("");
                      },
                    });
                  }
                  if (!isActive && can("users.deactivate")) {
                    menuItems.push({
                      label: "Activate account",
                      icon: "power",
                      onSelect: () => void runStatusAction(row, "activate"),
                    });
                  }
                  if (isActive && !isSelf && can("users.deactivate")) {
                    menuItems.push({
                      label: "Deactivate account",
                      icon: "power",
                      onSelect: () => openConfirm(row, "deactivate"),
                    });
                  }
                  if (!isSelf && can("users.delete")) {
                    menuItems.push({
                      label: "Delete user",
                      icon: "delete",
                      tone: "danger",
                      onSelect: () => openConfirm(row, "delete"),
                    });
                  }

                  return (
                    <div className="flex flex-wrap items-center gap-1">
                      {can("users.update") && (
                        <IconButton label="Edit user" onClick={() => openEdit(row)}>
                          <Icon name="edit" className="h-4 w-4" />
                        </IconButton>
                      )}
                      <ActionMenu label={`More actions for ${row.name}`} items={menuItems} />
                    </div>
                  );
                },
              },
            ]}
            emptyTitle="No user accounts"
            emptyIcon="users"
            emptyDescription="Try adjusting the filters or create a new account."
          />

          <div className="mt-4 border-t pt-3">
            <Pagination page={list.data?.current_page ?? 1} lastPage={list.data?.last_page ?? 1} total={list.data?.total ?? 0} onPage={setPage} />
          </div>
        </Card>
      </div>

      <Modal open={open} title={editing ? "Edit User" : "Add User"} onClose={() => setOpen(false)}
        footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" form="user-form" loading={saving}>{saving ? "Saving changes" : "Save changes"}</Button></>}
      >
        <form id="user-form" onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          {error && <p role="alert" className="sm:col-span-2 rounded-md border border-danger-border bg-danger-soft px-3.5 py-2.5 text-xs leading-5 text-danger">{error}</p>}
          <div className="sm:col-span-2 flex flex-wrap items-center gap-3 rounded-lg border p-3">
            <Avatar src={photoPreview ?? editing?.avatar_url} name={[form.first_name, form.last_name].filter(Boolean).join(" ") || editing?.name} size="md" />
            <div>
              <Input type="file" accept="image/jpeg,image/jpg,image/png,image/webp" onChange={(e) => choosePhoto(e.target.files?.[0])} className="text-xs" />
              <div className="mt-1 text-xs text-faint">Optional. JPG, JPEG, PNG or WebP, maximum 2 MB.</div>
              {(editing?.avatar_url && !photo) || photo ? (
                <div className="mt-2 flex items-center gap-1">
                  {editing?.avatar_url && !photo && (
                    <IconButton
                      label="Remove current photo"
                      variant="danger-ghost"
                      onClick={removePhoto}
                      disabled={removingPhoto}
                      aria-busy={removingPhoto || undefined}
                    >
                      {removingPhoto ? <Spinner /> : <Icon name="delete" className="h-4 w-4" />}
                    </IconButton>
                  )}
                  {photo && (
                    <IconButton
                      label="Cancel photo selection"
                      onClick={() => {
                        setPhoto(null);
                        setPhotoPreview(null);
                      }}
                    >
                      <Icon name="close" className="h-4 w-4" />
                    </IconButton>
                  )}
                </div>
              ) : null}
            </div>
          </div>
          <Field label="First Name" required><Input required maxLength={100} value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} /></Field>
          <Field label="Middle Name"><Input maxLength={100} value={form.middle_name} onChange={(e) => setForm({ ...form, middle_name: e.target.value })} /></Field>
          <Field label="Last Name"><Input maxLength={100} value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} /></Field>
          <Field label="Contact Number"><Input maxLength={50} value={form.contact_number} onChange={(e) => setForm({ ...form, contact_number: e.target.value })} /></Field>
          <Field label="Email" required><Input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
          <Field label="Role" required>
            <Select required value={form.role_id} onChange={(e) => setForm({ ...form, role_id: e.target.value })}>
              <option value="">Select role...</option>
              {roles.data?.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
            </Select>
          </Field>
          {editing ? (
            <div className="sm:col-span-2 rounded-md border border-line bg-canvas px-3.5 py-2.5 text-xs leading-5 text-muted">
              Account status is <span className="font-medium text-ink">{STATUS_LABEL[editing.account_status] ?? editing.account_status}</span>. Use the row actions to approve, activate, deactivate or delete this account.
            </div>
          ) : (
            <div className="sm:col-span-2 rounded-md border border-line bg-canvas px-3.5 py-2.5 text-xs leading-5 text-muted">
              Accounts created here are active immediately and must set a new password on first sign-in.
            </div>
          )}
          {!editing && (
            <>
              <Field label="Temporary Password" required hint="Minimum 12 characters with upper/lowercase letters and numbers.">
                <Input required type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
              </Field>
              <Field label="Confirm Password" required>
                <Input required type="password" value={form.password_confirmation} onChange={(e) => setForm({ ...form, password_confirmation: e.target.value })} />
              </Field>
            </>
          )}
        </form>
      </Modal>

      <Modal open={Boolean(resetFor)} title={`Reset password — ${resetFor?.name ?? ""}`} onClose={() => setResetFor(null)}
        footer={<><Button variant="secondary" onClick={() => setResetFor(null)}>Cancel</Button><Button type="submit" form="reset-form" loading={resetting}>{resetting ? "Resetting password" : "Reset password"}</Button></>}
      >
        <form id="reset-form" onSubmit={resetPassword} className="space-y-4">
          {resetError && <p role="alert" className="rounded-md border border-danger-border bg-danger-soft px-3.5 py-2.5 text-xs leading-5 text-danger">{resetError}</p>}
          <p className="text-sm text-ink-soft">The user will be signed out of all devices and required to change this password on next login.</p>
          <Field label="New Password" required hint="Minimum 12 characters with upper/lowercase letters and numbers.">
            <Input required type="password" value={resetForm.password} onChange={(e) => setResetForm({ ...resetForm, password: e.target.value })} />
          </Field>
          <Field label="Confirm New Password" required>
            <Input required type="password" value={resetForm.password_confirmation} onChange={(e) => setResetForm({ ...resetForm, password_confirmation: e.target.value })} />
          </Field>
        </form>
      </Modal>

      <Modal
        open={Boolean(confirmFor) && pendingAction !== "reject"}
        title={
          pendingAction === "deactivate"
            ? "Deactivate account"
            : pendingAction === "delete"
            ? "Delete account"
            : "Confirm action"
        }
        onClose={() => { setConfirmFor(null); setActionError(""); }}
        footer={
          <>
            <Button variant="secondary" onClick={() => { setConfirmFor(null); setActionError(""); }}>Cancel</Button>
            <Button
              loading={actionBusy}
              onClick={() => confirmFor && (pendingAction === "deactivate" || pendingAction === "delete") && runStatusAction(confirmFor, pendingAction)}
            >
              {pendingAction === "delete" ? "Delete account" : "Deactivate account"}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm text-ink-soft">
          {actionError && <p role="alert" className="rounded-md border border-danger-border bg-danger-soft px-3.5 py-2.5 text-xs leading-5 text-danger">{actionError}</p>}
          <p>
            {pendingAction === "delete"
              ? <>This permanently deletes <span className="font-medium text-ink">{confirmFor?.name}</span>&apos;s account. This cannot be undone.</>
              : <>This deactivates <span className="font-medium text-ink">{confirmFor?.name}</span> and signs them out of active sessions.</>}
          </p>
        </div>
      </Modal>

      <Modal
        open={Boolean(confirmFor) && pendingAction === "reject"}
        title="Reject registration"
        onClose={() => { setConfirmFor(null); setActionError(""); }}
        footer={
          <>
            <Button variant="secondary" onClick={() => { setConfirmFor(null); setActionError(""); }}>Cancel</Button>
            <Button type="submit" form="reject-form" loading={actionBusy}>Reject registration</Button>
          </>
        }
      >
        <form id="reject-form" onSubmit={submitReject} className="space-y-3">
          {actionError && <p role="alert" className="rounded-md border border-danger-border bg-danger-soft px-3.5 py-2.5 text-xs leading-5 text-danger">{actionError}</p>}
          <p className="text-sm text-ink-soft">
            Rejecting <span className="font-medium text-ink">{confirmFor?.name}</span> blocks sign-in until an administrator activates the account.
          </p>
          <Field label="Reason" hint="Optional. Shared with the applicant on request.">
            <Textarea rows={3} maxLength={1000} value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="e.g. Incomplete requirements or duplicate registration." />
          </Field>
        </form>
      </Modal>
    </>
  );
}
