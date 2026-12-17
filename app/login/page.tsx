"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { HouseIcon, LockIcon, ShieldCheckIcon } from "lucide-react";
import { ThemeToggle } from "@/components/theme";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError, isTwoFactorChallenge, login, loginTwoFactor } from "@/lib/api";
import { useAuth } from "@/lib/auth";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { admin, ready } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** Set after the password step when the admin has two-factor sign-in on. */
  const [challenge, setChallenge] = useState<string | null>(null);
  const next = params.get("next");
  const dest = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";

  useEffect(() => {
    if (ready && admin) router.replace(dest);
  }, [ready, admin, router, dest]);

  if (challenge)
    return (
      <TwoFactorStep
        challenge={challenge}
        onDone={() => router.replace(dest)}
        onRestart={(msg) => {
          setChallenge(null);
          setPassword("");
          setError(msg ?? null);
        }}
      />
    );

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
          const r = await login(email, password);
          if (isTwoFactorChallenge(r)) setChallenge(r.challengeToken);
          else router.replace(dest);
        } catch (err) {
          setError(err instanceof ApiError ? err.message : "Could not sign in. Check your connection and try again.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="grid gap-1.5">
        <Label htmlFor="email">Work email</Label>
        <Input id="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="password">Password</Label>
        <Input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
      </div>
      {error && (
        <p role="alert" className="rounded-lg bg-bad-bg px-3 py-2 text-sm text-bad-fg">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" disabled={busy} className="mt-1">
        {busy ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}

/** Second step: a 6-digit code from the authenticator app, or a recovery code. */
function TwoFactorStep({ challenge, onDone, onRestart }: { challenge: string; onDone: () => void; onRestart: (msg?: string) => void }) {
  const [useRecovery, setUseRecovery] = useState(false);
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
          await loginTwoFactor(challenge, useRecovery ? { recoveryCode: value } : { code: value.replace(/\s/g, "") });
          onDone();
        } catch (err) {
          // The ticket expired (or the password changed): start again from the password.
          if (err instanceof ApiError && err.code === "UNAUTHORIZED") return onRestart(err.message);
          setError(err instanceof ApiError ? (Object.values(err.fieldErrors)[0]?.[0] ?? err.message) : "Could not sign in. Check your connection and try again.");
          setValue("");
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="flex gap-3 rounded-xl bg-muted p-3.5 text-[13px] text-muted-foreground">
        <ShieldCheckIcon className="mt-0.5 size-4 shrink-0" />
        <span>
          {useRecovery
            ? "Enter one of the recovery codes you saved when you turned on two-factor sign-in. Each code works once."
            : "Open your authenticator app and enter the 6-digit code for HomeLedger Admin."}
        </span>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="code">{useRecovery ? "Recovery code" : "Authentication code"}</Label>
        {useRecovery ? (
          <Input id="code" autoComplete="off" autoFocus required placeholder="ABCDE-FGHJK" maxLength={20} value={value} onChange={(e) => setValue(e.target.value)} className="font-mono tracking-wider uppercase" />
        ) : (
          <Input
            id="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            required
            pattern="[0-9 ]{6,7}"
            maxLength={7}
            placeholder="123 456"
            value={value}
            onChange={(e) => setValue(e.target.value.replace(/[^0-9 ]/g, ""))}
            className="font-mono text-lg tracking-[0.3em]"
          />
        )}
      </div>
      {error && (
        <p role="alert" className="rounded-lg bg-bad-bg px-3 py-2 text-sm text-bad-fg">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" disabled={busy} className="mt-1">
        {busy ? "Checking…" : "Verify and sign in"}
      </Button>
      <div className="flex flex-wrap justify-between gap-2 text-[13px] font-medium">
        <button
          type="button"
          className="text-primary"
          onClick={() => {
            setUseRecovery(!useRecovery);
            setValue("");
            setError(null);
          }}
        >
          {useRecovery ? "Use the authenticator app instead" : "Lost your phone? Use a recovery code"}
        </button>
        <button type="button" className="text-muted-foreground" onClick={() => onRestart()}>
          Back
        </button>
      </div>
      {useRecovery && <p className="text-[13px] text-muted-foreground">No recovery codes left? Ask a super admin to reset your two-factor sign-in.</p>}
    </form>
  );
}

export default function LoginPage() {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hl-hero relative hidden flex-col overflow-hidden p-12 lg:flex">
        <div className="flex items-center gap-2.5">
          <div className="hl-glass flex size-9 items-center justify-center rounded-[11px]">
            <HouseIcon className="size-5" />
          </div>
          <span className="text-lg font-extrabold tracking-tight">HomeLedger</span>
          <span className="rounded-md bg-white/15 px-2 py-0.5 text-xs font-bold">Admin</span>
        </div>
        <div className="mt-auto max-w-md">
          <h2 className="text-[40px] leading-[1.1] font-extrabold tracking-tight">Keep HomeLedger safe and fair.</h2>
          <p className="mt-3.5 text-[15px] text-white/75">Review KYC, settle disputes, moderate listings and reviews, and keep a full record of every action, from one console.</p>
          <div className="mt-8 flex flex-wrap gap-2.5 text-[13px] font-semibold">
            {["KYC review", "Disputes", "Listings", "Audit log"].map((t) => (
              <span key={t} className="hl-glass rounded-full px-3.5 py-1.5">
                {t}
              </span>
            ))}
          </div>
        </div>
        <p className="mt-10 text-xs text-white/50">Admin access only. Every action is recorded in the audit log.</p>
      </div>
      <div className="relative flex items-center justify-center p-8">
        <div className="absolute top-6 right-6">
          <ThemeToggle />
        </div>
        <div className="w-full max-w-sm">
          <h1 className="text-[26px] font-extrabold tracking-tight">Sign in to Admin</h1>
          <p className="mt-1 text-sm text-muted-foreground">Use the admin account your team set up for you.</p>
          <div className="mt-7">
            <Suspense>
              <LoginForm />
            </Suspense>
          </div>
          <div className="mt-6 flex gap-2.5 rounded-xl bg-muted p-3.5 text-[13px] text-muted-foreground">
            <LockIcon className="mt-0.5 size-4 shrink-0" />
            <span>There is no sign-up here. Admin accounts are created by the platform team. Every action you take is recorded in the audit log.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
