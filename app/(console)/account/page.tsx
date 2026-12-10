"use client";
/**
 * My account: the signed-in admin's own account (not platform settings). Profile is read-only for now; editing
 * name and email comes later. Security: change own password (12+ characters). Other sessions are signed out and
 * the change is recorded in the audit log.
 */
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ADMIN_PASSWORD_MIN_LENGTH, moderationLabel } from "@/contracts";
import { ErrorState, PageHeader } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError, api } from "@/lib/api";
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
        <Card className="max-w-2xl shadow-none">
          <CardHeader>
            <CardTitle>Profile</CardTitle>
            <CardDescription>Editing your name and email from here is coming soon. Until then, a super admin can help.</CardDescription>
          </CardHeader>
          <CardContent>
            <Detail k="Name" v={admin.name} />
            <Detail k="Email" v={admin.email} />
            <Detail k="Role" v={moderationLabel(admin.role)} />
            {admin.lastLoginAt && <Detail k="Last sign-in" v={fmtDateTime(admin.lastLoginAt)} />}
          </CardContent>
        </Card>
      )}
      <ChangePassword />
    </>
  );
}
