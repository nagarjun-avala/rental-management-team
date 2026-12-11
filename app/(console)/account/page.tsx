"use client";
/**
 * My account: the signed-in admin's own account (not platform settings).
 * Profile: edit own name (audited). Email: a new address gets a confirmation link and only replaces the old one when
 * it's opened (then audited, and the old address is told). Security: change own password (12+ characters); other
 * sessions are signed out and the change is recorded in the audit log. Two-factor sign-in: optional authenticator-app
 * codes with recovery codes (components/two-factor.tsx).
 */
import { useState, type ComponentProps, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MailIcon } from "lucide-react";
import { toast } from "sonner";
import { ADMIN_PASSWORD_MIN_LENGTH, EMAIL_CHANGE_TTL_MINUTES, moderationLabel, type AdminDTO, type EmailChangeStatusDTO } from "@/contracts";
import { ErrorState, PageHeader } from "@/components/common";
import { TwoFactorCard } from "@/components/two-factor";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError, api, updateSessionAdmin } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { fmtDateTime } from "@/lib/format";

function Detail({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-4 border-t py-2.5 text-sm first:border-t-0">
      <span className="text-muted-foreground">{k}</span>
      <span className="text-right font-medium">{v}</span>
    </div>
  );
}

function PasswordField({ name, label, error, hint, autoComplete, min }: { name: string; label: string; error?: string; hint?: string; autoComplete: string; min?: number }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} type="password" required minLength={min} maxLength={128} autoComplete={autoComplete} aria-invalid={!!error} />
      {error ? <p className="text-xs font-medium text-bad-fg">{error}</p> : hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function TextField({ name, label, error, hint, ...rest }: { name: string; label: string; error?: string; hint?: string } & ComponentProps<typeof Input>) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} aria-invalid={!!error} {...rest} />
      {error ? <p className="text-xs font-medium text-bad-fg">{error}</p> : hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function Profile({ admin }: { admin: AdminDTO }) {
  const [fe, setFe] = useState<Record<string, string[]>>({});
  const [err, setErr] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name = String(new FormData(e.currentTarget).get("name") ?? "");
    setFe({});
    setErr(null);
    setBusy(true);
    try {
      const r = await api<{ admin: AdminDTO }>("/admin/auth/me", { method: "PATCH", json: { name } });
      updateSessionAdmin(r.admin);
      toast.success("Name saved.");
    } catch (e) {
      if (e instanceof ApiError && Object.keys(e.fieldErrors).length) setFe(e.fieldErrors);
      else setErr(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="max-w-2xl shadow-none">
      <CardHeader>
        <CardTitle>Profile</CardTitle>
        <CardDescription>Your name appears in the audit log and on the cases you handle. Changes are recorded in the audit log.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <form onSubmit={submit} className="flex max-w-sm flex-col gap-3.5">
          <TextField name="name" label="Full name" defaultValue={admin.name} required minLength={2} maxLength={80} autoComplete="name" error={fe.name?.[0]} />
          {err != null && <ErrorState error={err} />}
          <div>
            <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save name"}</Button>
          </div>
        </form>
        <div>
          <Detail k="Role" v={moderationLabel(admin.role)} />
          {admin.lastLoginAt && <Detail k="Last sign-in" v={fmtDateTime(admin.lastLoginAt)} />}
        </div>
      </CardContent>
    </Card>
  );
}

const timeOf = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

function Email({ email }: { email: string }) {
  const qc = useQueryClient();
  const status = useQuery({ queryKey: ["admin-email-change"], queryFn: () => api<EmailChangeStatusDTO>("/admin/auth/email/change") });
  const [editing, setEditing] = useState(false);
  const [fe, setFe] = useState<Record<string, string[]>>({});
  const [err, setErr] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const cancel = useMutation({
    mutationFn: () => api("/admin/auth/email/change", { method: "DELETE" }),
    onSuccess: () => qc.setQueryData<EmailChangeStatusDTO>(["admin-email-change"], (s) => s && { ...s, pending: null }),
  });

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setFe({});
    setErr(null);
    setBusy(true);
    try {
      const r = await api<EmailChangeStatusDTO>("/admin/auth/email/change", { method: "POST", json: { newEmail: f.newEmail, currentPassword: f.currentPassword } });
      qc.setQueryData(["admin-email-change"], r);
      setEditing(false);
    } catch (e) {
      if (e instanceof ApiError && Object.keys(e.fieldErrors).length) setFe(e.fieldErrors);
      else setErr(e);
    } finally {
      setBusy(false);
    }
  }

  const pending = status.data?.pending;
  const off = status.data && !status.data.emailEnabled;

  return (
    <Card className="max-w-2xl shadow-none">
      <CardHeader>
        <CardTitle>Email</CardTitle>
        <CardDescription>You sign in with this email. A new address only takes over once you open the link we email to it.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5 text-sm">
            <MailIcon className="size-4 shrink-0 text-muted-foreground" />
            <span className="truncate font-medium">{email}</span>
          </div>
          {!editing && !off && (
            <Button variant="outline" size="sm" onClick={() => setEditing(true)} disabled={status.isPending}>
              Change email
            </Button>
          )}
        </div>
        {pending && !editing && (
          <div className="rounded-xl bg-muted p-3.5 text-sm">
            <p>
              We sent a confirmation link to <b>{pending.newEmail}</b>. Open it by {timeOf(pending.expiresAt)} to switch. Until then, keep signing in with {email}.
            </p>
            <div className="mt-2 flex flex-wrap gap-4 text-[13px] font-medium">
              <button type="button" className="text-primary" onClick={() => setEditing(true)}>Send a new link</button>
              <button type="button" className="text-primary" onClick={() => cancel.mutate()} disabled={cancel.isPending}>
                {cancel.isPending ? "Cancelling…" : "Cancel change"}
              </button>
            </div>
          </div>
        )}
        {cancel.error != null && <ErrorState error={cancel.error} />}
        {off && <p className="rounded-xl bg-muted p-3.5 text-sm text-muted-foreground">Changing your email needs email sending, which isn&apos;t set up on this server yet.</p>}
        {editing && (
          <form onSubmit={submit} className="flex max-w-sm flex-col gap-3.5">
            <TextField
              name="newEmail"
              label="New email"
              type="email"
              required
              maxLength={254}
              autoComplete="email"
              autoFocus
              defaultValue={pending?.newEmail}
              hint={`We'll email a link to this address. It works for ${EMAIL_CHANGE_TTL_MINUTES} minutes.`}
              error={fe.newEmail?.[0]}
            />
            <PasswordField name="currentPassword" label="Current password" autoComplete="current-password" error={fe.currentPassword?.[0]} />
            {err != null && <ErrorState error={err} />}
            <div className="flex flex-wrap gap-2.5">
              <Button type="submit" disabled={busy}>{busy ? "Sending…" : "Send confirmation link"}</Button>
              <Button type="button" variant="ghost" onClick={() => { setEditing(false); setErr(null); setFe({}); }}>Cancel</Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}

function ChangePassword() {
  const [fe, setFe] = useState<Record<string, string[]>>({});
  const [err, setErr] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = Object.fromEntries(new FormData(form)) as Record<string, string>;
    setFe({});
    setErr(null);
    if (f.newPassword !== f.confirm) {
      setFe({ confirm: ["The new passwords don't match"] });
      return;
    }
    setBusy(true);
    try {
      await api("/admin/auth/password", { method: "POST", json: { currentPassword: f.currentPassword, newPassword: f.newPassword } });
      form.reset();
      toast.success("Password changed. Your other sessions were signed out.");
    } catch (e) {
      if (e instanceof ApiError && Object.keys(e.fieldErrors).length) setFe(e.fieldErrors);
      else setErr(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="max-w-2xl shadow-none">
      <CardHeader>
        <CardTitle>Change password</CardTitle>
        <CardDescription>You stay signed in here. Any other browser signed in to your admin account is signed out, and the change is recorded in the audit log.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="flex max-w-sm flex-col gap-3.5">
          <PasswordField name="currentPassword" label="Current password" autoComplete="current-password" error={fe.currentPassword?.[0]} />
          <PasswordField name="newPassword" label="New password" autoComplete="new-password" min={ADMIN_PASSWORD_MIN_LENGTH} hint={`At least ${ADMIN_PASSWORD_MIN_LENGTH} characters`} error={fe.newPassword?.[0]} />
          <PasswordField name="confirm" label="Confirm new password" autoComplete="new-password" min={ADMIN_PASSWORD_MIN_LENGTH} error={fe.confirm?.[0]} />
          {err != null && <ErrorState error={err} />}
          <div>
            <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Change password"}</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

export default function AccountPage() {
  const { admin } = useAuth();
  return (
    <>
      <PageHeader title="My account" description="Your own admin account. Platform-wide defaults are under Platform settings." />
      {admin && (
        <>
          <Profile admin={admin} />
          <Email email={admin.email} />
        </>
      )}
      <ChangePassword />
      <TwoFactorCard />
    </>
  );
}
