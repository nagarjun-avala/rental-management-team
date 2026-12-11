"use client";
/**
 * /confirm-email#token=...: the link emailed to an admin's new address from My account. The token is read from the
 * fragment once and removed from the address bar. The change applies only when the button is pressed, so a mail
 * scanner opening the link can't confirm it. Then it's in the audit log and the old address is told.
 */
import Link from "next/link";
import { useEffect, useState } from "react";
import { HouseIcon, MailCheckIcon } from "lucide-react";
import type { AdminDTO, EmailChangedDTO } from "@/contracts";
import { LinesSkeleton } from "@/components/loading";
import { ThemeToggle } from "@/components/theme";
import { Button } from "@/components/ui/button";
import { ApiError, api, updateSessionAdmin } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function ConfirmEmailPage() {
  const { admin } = useAuth();
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const [changedTo, setChangedTo] = useState<string | null>(null);

  useEffect(() => {
    document.title = "Confirm your new email · HomeLedger Admin";
    const t = new URLSearchParams(window.location.hash.slice(1)).get("token");
    if (t) window.history.replaceState(null, "", window.location.pathname);
    // Reading the fragment is only possible after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setToken(t || null);
  }, []);

  async function confirm() {
    setBusy(true);
    setErr(null);
    try {
      const r = await api<EmailChangedDTO>("/admin/auth/email/confirm", { method: "POST", json: { token } });
      setChangedTo(r.email);
      if (admin) {
        const me = await api<{ admin: AdminDTO }>("/admin/auth/me").catch(() => null);
        if (me) updateSessionAdmin(me.admin);
      }
    } catch (e) {
      setErr(e);
    } finally {
      setBusy(false);
    }
  }

  const next = admin ? (
    <Button asChild className="w-full"><Link href="/account">Back to My account</Link></Button>
  ) : (
    <Button asChild className="w-full"><Link href="/login">Sign in</Link></Button>
  );
  const dead = err instanceof ApiError && (err.status === 400 || err.status === 409);

  let body;
  if (token === undefined) body = <LinesSkeleton lines={2} />;
  else if (changedTo)
    body = (
      <>
        <div className="grid size-11 place-items-center rounded-xl bg-accent text-accent-foreground">
          <MailCheckIcon className="size-5" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight">Email changed</h1>
        <p className="text-sm text-muted-foreground">From now on, sign in to Admin with {changedTo}. We&apos;ve let your old address know, and the change is in the audit log.</p>
        {next}
      </>
    );
  else if (token === null)
    body = (
      <>
        <h1 className="text-2xl font-bold tracking-tight">This link isn&apos;t complete</h1>
        <p className="text-sm text-muted-foreground">Open the confirmation link from your email again, or ask for a new one in My account.</p>
        {next}
      </>
    );
  else
    body = (
      <>
        <h1 className="text-2xl font-bold tracking-tight">Confirm your new email</h1>
        <p className="text-sm text-muted-foreground">Press the button to start signing in to HomeLedger Admin with this address.</p>
        {err != null && (
          <p role="alert" className="rounded-lg bg-bad-bg px-3 py-2 text-sm text-bad-fg">
            {err instanceof Error ? err.message : "Something went wrong"}
          </p>
        )}
        {dead ? next : (
          <Button size="lg" onClick={confirm} disabled={busy}>{busy ? "Confirming…" : "Confirm new email"}</Button>
        )}
      </>
    );

  return (
    <div className="relative flex min-h-screen items-center justify-center p-8">
      <div className="absolute top-6 left-6 flex items-center gap-2.5">
        <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <HouseIcon className="size-4" />
        </div>
        <span className="font-bold">HomeLedger</span>
        <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-semibold">Admin</span>
      </div>
      <div className="absolute top-6 right-6">
        <ThemeToggle />
      </div>
      <div className="flex w-full max-w-sm flex-col gap-4">{body}</div>
    </div>
  );
}
