"use client";
/**
 * Account security pieces of the console shell:
 * - ForcedPasswordChange: shown instead of the console after signing in with a password a super admin set: the first
 *   password of a newly added admin, or a temporary password.
 *   The server refuses every other admin route (PASSWORD_CHANGE_REQUIRED) until the password is replaced.
 * - TwoFactorNudge: two-factor sign-in is optional (Advaith, 2026-12-11) but encouraged; admins without it see this
 *   banner until they set it up or hide it for a week.
 */
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { KeyRoundIcon, ShieldAlertIcon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { ADMIN_PASSWORD_MIN_LENGTH, type AdminDTO } from "@/contracts";
import { ErrorState } from "@/components/common";
import { ThemeToggle } from "@/components/theme";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError, api, logout, refreshSession } from "@/lib/api";

function Field({ name, label, error, hint, min, autoComplete }: { name: string; label: string; error?: string; hint?: string; min?: number; autoComplete: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} type="password" required minLength={min} maxLength={128} autoComplete={autoComplete} aria-invalid={!!error} />
      {error ? <p className="text-xs font-medium text-bad-fg">{error}</p> : hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function ForcedPasswordChange({ admin }: { admin: AdminDTO }) {
  const [fe, setFe] = useState<Record<string, string[]>>({});
  const [err, setErr] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setFe({});
    setErr(null);
    if (f.newPassword !== f.confirm) return setFe({ confirm: ["The new passwords don't match"] });
    setBusy(true);
    try {
      await api("/admin/auth/password", { method: "POST", json: { currentPassword: f.currentPassword, newPassword: f.newPassword } });
      // Same session; reload the admin so mustChangePassword is cleared and the console opens.
      await refreshSession();
      toast.success("Password set. Welcome to the console.");
    } catch (e) {
      if (e instanceof ApiError && Object.keys(e.fieldErrors).length) setFe(e.fieldErrors);
      else setErr(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center p-8">
      <div className="absolute top-6 right-6">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-sm">
        <div className="mb-5 flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <KeyRoundIcon className="size-5" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight">Choose a new password</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Hi {admin.name.split(/\s+/)[0]}, you signed in with a password a super admin set for you. Choose your own password to open the console.
        </p>
        <form onSubmit={submit} className="mt-7 flex flex-col gap-3.5">
          <Field name="currentPassword" label="Password you were given" autoComplete="current-password" error={fe.currentPassword?.[0]} />
          <Field name="newPassword" label="New password" autoComplete="new-password" min={ADMIN_PASSWORD_MIN_LENGTH} hint={`At least ${ADMIN_PASSWORD_MIN_LENGTH} characters`} error={fe.newPassword?.[0]} />
          <Field name="confirm" label="Confirm new password" autoComplete="new-password" min={ADMIN_PASSWORD_MIN_LENGTH} error={fe.confirm?.[0]} />
          {err != null && <ErrorState error={err} />}
          <Button type="submit" size="lg" disabled={busy} className="mt-1">
            {busy ? "Saving…" : "Set password and continue"}
          </Button>
          <button type="button" className="text-[13px] font-medium text-muted-foreground" onClick={() => logout()}>
            Sign out
          </button>
        </form>
      </div>
    </div>
  );
}

const HIDE_KEY = "hl-admin-2fa-nudge-hidden-until";
const WEEK = 7 * 86_400_000;

export function TwoFactorNudge({ admin }: { admin: AdminDTO }) {
  // The console only renders in the browser after the session loads, so localStorage is available here.
  const [hidden, setHidden] = useState(() => typeof window !== "undefined" && Number(localStorage.getItem(`${HIDE_KEY}:${admin.id}`) ?? 0) > Date.now());
  const path = usePathname();
  if (admin.twoFactorEnabled || hidden || path === "/account") return null;
  return (
    <div className="flex items-start gap-3 rounded-xl border border-warn-fg/20 bg-warn-bg px-4 py-3 text-sm text-warn-fg">
      <ShieldAlertIcon className="mt-0.5 size-4 shrink-0" />
      <p className="flex-1">
        <b>Protect your admin account with two-factor sign-in.</b> Admins can see personal details and act on accounts; a code from your phone stops anyone who
        only has your password.{" "}
        <Link href="/account#two-factor" className="font-semibold underline underline-offset-2">
          Set it up
        </Link>
      </p>
      <button
        type="button"
        aria-label="Hide for a week"
        title="Hide for a week"
        className="opacity-70 hover:opacity-100"
        onClick={() => {
          localStorage.setItem(`${HIDE_KEY}:${admin.id}`, String(Date.now() + WEEK));
          setHidden(true);
        }}
      >
        <XIcon className="size-4" />
      </button>
    </div>
  );
}
