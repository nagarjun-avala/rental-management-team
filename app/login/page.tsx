"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { HouseIcon, LockIcon } from "lucide-react";
import { ThemeToggle } from "@/components/theme";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError, login } from "@/lib/api";
import { useAuth } from "@/lib/auth";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { admin, ready } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const next = params.get("next");
  const dest = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";

  useEffect(() => {
    if (ready && admin) router.replace(dest);
  }, [ready, admin, router, dest]);

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
          await login(email, password);
          router.replace(dest);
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

export default function LoginPage() {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden flex-col overflow-hidden bg-primary p-12 text-primary-foreground lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-lg bg-primary-foreground text-primary">
            <HouseIcon className="size-5" />
          </div>
          <span className="text-lg font-bold">HomeLedger</span>
          <span className="rounded-md bg-white/15 px-2 py-0.5 text-xs font-semibold">Admin</span>
        </div>
        <div className="mt-auto max-w-md">
          <h2 className="text-[34px] leading-tight font-bold tracking-tight">Keep HomeLedger fair for owners and tenants.</h2>
          <p className="mt-3.5 text-[15px] opacity-85">Review reported listings, manage accounts and keep a full record of every action, from one console.</p>
        </div>
        <svg viewBox="0 0 200 200" className="absolute -top-10 -right-16 w-96 opacity-10" aria-hidden="true">
          <path d="M20 90 100 25l80 65v90H20z" fill="currentColor" />
        </svg>
      </div>
      <div className="relative flex items-center justify-center p-8">
        <div className="absolute top-6 right-6">
          <ThemeToggle />
        </div>
        <div className="w-full max-w-sm">
          <h1 className="text-2xl font-bold tracking-tight">Sign in to Admin</h1>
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
