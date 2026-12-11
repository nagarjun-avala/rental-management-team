"use client";
/**
 * My account → Two-factor sign-in. Optional (Advaith, 2026-12-11), encouraged.
 * Off: set up with a QR code (or the key typed by hand), confirm with a code, then save 10 one-time recovery codes.
 * On: see how many recovery codes are left, make new ones (needs a code), or turn it off (needs password + code).
 * Every change is recorded in the audit log and emailed to the admin.
 */
import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckIcon, CopyIcon, DownloadIcon, ShieldCheckIcon, ShieldOffIcon } from "lucide-react";
import { toast } from "sonner";
import type { AdminDTO, AdminRecoveryCodesDTO, AdminTwoFactorSetupDTO, AdminTwoFactorStatusDTO } from "@/contracts";
import { ErrorState } from "@/components/common";
import { LinesSkeleton } from "@/components/loading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError, api, updateSessionAdmin } from "@/lib/api";
import { fmtDate } from "@/lib/format";

const KEY = ["admin-2fa"];

/** Re-reads the admin so twoFactorEnabled is right everywhere (the reminder banner, the Team page). */
async function reloadAdmin() {
  const r = await api<{ admin: AdminDTO }>("/admin/auth/me");
  updateSessionAdmin(r.admin);
}

function CodeInput({ name = "code", label = "Code from your app", error, autoFocus }: { name?: string; label?: string; error?: string; autoFocus?: boolean }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={name}>{label}</Label>
      <Input
        id={name}
        name={name}
        inputMode="numeric"
        autoComplete="one-time-code"
        required
        pattern="[0-9 ]{6,7}"
        maxLength={7}
        placeholder="123 456"
        autoFocus={autoFocus}
        aria-invalid={!!error}
        className="max-w-40 font-mono tracking-[0.25em]"
      />
      {error && <p className="text-xs font-medium text-bad-fg">{error}</p>}
    </div>
  );
}

const fieldError = (e: unknown, key: string) => (e instanceof ApiError ? e.fieldErrors[key]?.[0] : undefined);

function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  const text = `HomeLedger Admin recovery codes\nEach code works once. Keep them somewhere safe.\n\n${codes.join("\n")}\n`;
  return (
    <div className="flex flex-col gap-3.5 rounded-xl border p-4">
      <div>
        <p className="font-semibold">Save your recovery codes</p>
        <p className="mt-0.5 text-sm text-muted-foreground">
          If you lose your phone, each of these codes signs you in once. Store them in your password manager. You won&apos;t see them again.
        </p>
      </div>
      <ol className="grid grid-cols-2 gap-x-6 gap-y-1.5 rounded-lg bg-muted p-3.5 font-mono text-sm sm:grid-cols-2">
        {codes.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2.5">
        <Button
          variant="outline"
          size="sm"
          onClick={async () => {
            await navigator.clipboard.writeText(text);
            setCopied(true);
          }}
        >
          {copied ? <CheckIcon /> : <CopyIcon />} {copied ? "Copied" : "Copy"}
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            const a = document.createElement("a");
            a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
            a.download = "homeledger-admin-recovery-codes.txt";
            a.click();
            URL.revokeObjectURL(a.href);
          }}
        >
          <DownloadIcon /> Download
        </Button>
        <Button size="sm" onClick={onDone}>
          I&apos;ve saved them
        </Button>
      </div>
    </div>
  );
}

function Setup({ onDone, onCancel }: { onDone: (codes: string[]) => void; onCancel: () => void }) {
  const setup = useQuery({ queryKey: ["admin-2fa-setup"], queryFn: () => api<AdminTwoFactorSetupDTO>("/admin/auth/2fa/setup", { method: "POST" }), staleTime: Infinity, gcTime: 0, retry: false });
  const [err, setErr] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get("code") ?? "").replace(/\s/g, "");
    setErr(null);
    setBusy(true);
    try {
      const r = await api<AdminRecoveryCodesDTO>("/admin/auth/2fa/enable", { method: "POST", json: { code } });
      onDone(r.codes);
    } catch (e) {
      setErr(e);
    } finally {
      setBusy(false);
    }
  }

  if (setup.error) return <ErrorState error={setup.error} onRetry={() => setup.refetch()} />;
  if (!setup.data) return <p className="text-sm text-muted-foreground">Making your QR code…</p>;
  const key = setup.data.secret.match(/.{1,4}/g)!.join(" ");
  return (
    <div className="flex flex-col gap-5">
      <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm">
        <li>Open an authenticator app on your phone (Google Authenticator, Microsoft Authenticator, 1Password, Authy…).</li>
        <li>Scan this QR code, or type the key by hand.</li>
        <li>Enter the 6-digit code the app shows.</li>
      </ol>
      <div className="flex flex-wrap items-center gap-6">
        {/* The SVG comes from our own API; shown as an image so no markup is injected into the page. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(setup.data.qrSvg)}`}
          alt="QR code for your authenticator app"
          width={176}
          height={176}
          className="rounded-lg border bg-white p-1.5"
        />
        <div className="min-w-0 text-sm">
          <p className="text-muted-foreground">Can&apos;t scan? Enter this key:</p>
          <p className="mt-1 font-mono text-[15px] font-semibold tracking-wide break-all select-all">{key}</p>
          <p className="mt-1 text-xs text-muted-foreground">Account: HomeLedger Admin · time-based</p>
        </div>
      </div>
      <form onSubmit={submit} className="flex flex-col gap-3.5">
        <CodeInput autoFocus error={fieldError(err, "code")} />
        {err != null && !fieldError(err, "code") && <ErrorState error={err} />}
        <div className="flex flex-wrap gap-2.5">
          <Button type="submit" disabled={busy}>
            {busy ? "Checking…" : "Turn on two-factor sign-in"}
          </Button>
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
}

function NewCodes({ onDone, onCancel }: { onDone: (codes: string[]) => void; onCancel: () => void }) {
  const [err, setErr] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="flex flex-col gap-3.5 rounded-xl border p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const code = String(new FormData(e.currentTarget).get("code") ?? "").replace(/\s/g, "");
        setErr(null);
        setBusy(true);
        try {
          onDone((await api<AdminRecoveryCodesDTO>("/admin/auth/2fa/recovery-codes", { method: "POST", json: { code } })).codes);
        } catch (e) {
          setErr(e);
        } finally {
          setBusy(false);
        }
      }}
    >
      <p className="text-sm">Your current recovery codes stop working and you get 10 new ones.</p>
      <CodeInput autoFocus error={fieldError(err, "code")} />
      {err != null && !fieldError(err, "code") && <ErrorState error={err} />}
      <div className="flex flex-wrap gap-2.5">
        <Button type="submit" disabled={busy}>{busy ? "Working…" : "Make new codes"}</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

function TurnOff({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const [err, setErr] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="flex flex-col gap-3.5 rounded-xl border border-bad-fg/20 p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
        setErr(null);
        setBusy(true);
        try {
          await api("/admin/auth/2fa/disable", { method: "POST", json: { currentPassword: f.currentPassword, code: f.code } });
          onDone();
        } catch (e) {
          setErr(e);
        } finally {
          setBusy(false);
        }
      }}
    >
      <p className="text-sm">After this, signing in needs only your password. You can turn it back on any time.</p>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="off-password">Current password</Label>
        <Input id="off-password" name="currentPassword" type="password" required autoComplete="current-password" className="max-w-sm" aria-invalid={!!fieldError(err, "currentPassword")} />
        {fieldError(err, "currentPassword") && <p className="text-xs font-medium text-bad-fg">{fieldError(err, "currentPassword")}</p>}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="off-code">Code from your app, or a recovery code</Label>
        <Input id="off-code" name="code" required autoComplete="one-time-code" maxLength={20} className="max-w-56 font-mono" aria-invalid={!!fieldError(err, "code")} />
        {fieldError(err, "code") && <p className="text-xs font-medium text-bad-fg">{fieldError(err, "code")}</p>}
      </div>
      {err != null && !fieldError(err, "code") && !fieldError(err, "currentPassword") && <ErrorState error={err} />}
      <div className="flex flex-wrap gap-2.5">
        <Button type="submit" variant="destructive" disabled={busy}>{busy ? "Working…" : "Turn off"}</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

export function TwoFactorCard() {
  const qc = useQueryClient();
  const status = useQuery({ queryKey: KEY, queryFn: () => api<AdminTwoFactorStatusDTO>("/admin/auth/2fa") });
  const [mode, setMode] = useState<"idle" | "setup" | "codes" | "off">("idle");
  const [codes, setCodes] = useState<string[] | null>(null);
  const s = status.data;

  const changed = async () => {
    await qc.invalidateQueries({ queryKey: KEY });
    await reloadAdmin().catch(() => undefined);
  };
  const showCodes = async (c: string[]) => {
    setCodes(c);
    setMode("idle");
    await changed();
  };

  return (
    <Card id="two-factor" className="max-w-2xl scroll-mt-20 shadow-none">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Two-factor sign-in
          {s && (s.enabled ? <Badge variant="good">On</Badge> : <Badge variant="muted">Off</Badge>)}
        </CardTitle>
        <CardDescription>After your password, enter a code from an authenticator app on your phone. Someone who learns your password still can&apos;t sign in.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {status.error ? (
          <ErrorState error={status.error} onRetry={() => status.refetch()} />
        ) : !s ? (
          <LinesSkeleton lines={2} />
        ) : codes ? (
          <RecoveryCodes codes={codes} onDone={() => setCodes(null)} />
        ) : mode === "setup" ? (
          <Setup onDone={(c) => { toast.success("Two-factor sign-in is on. Your other sessions were signed out."); void showCodes(c); }} onCancel={() => setMode("idle")} />
        ) : s.enabled ? (
          <>
            <div className="flex items-start gap-3 text-sm">
              <ShieldCheckIcon className="mt-0.5 size-4 shrink-0 text-good-fg" />
              <div>
                <p>On since {fmtDate(s.enabledAt)}.</p>
                <p className={s.recoveryCodesLeft <= 3 ? "font-medium text-bad-fg" : "text-muted-foreground"}>
                  {s.recoveryCodesLeft} of 10 recovery codes left{s.recoveryCodesLeft <= 3 ? ". Make new ones soon." : "."}
                </p>
              </div>
            </div>
            {mode === "codes" && <NewCodes onDone={(c) => { toast.success("New recovery codes made. The old ones no longer work."); void showCodes(c); }} onCancel={() => setMode("idle")} />}
            {mode === "off" && <TurnOff onDone={() => { toast.success("Two-factor sign-in is off."); setMode("idle"); void changed(); }} onCancel={() => setMode("idle")} />}
            {mode === "idle" && (
              <div className="flex flex-wrap gap-2.5">
                <Button variant="outline" size="sm" onClick={() => setMode("codes")}>New recovery codes</Button>
                <Button variant="ghost" size="sm" className="text-bad-fg" onClick={() => setMode("off")}>
                  <ShieldOffIcon /> Turn off
                </Button>
              </div>
            )}
          </>
        ) : (
          <div>
            <Button onClick={() => setMode("setup")}>
              <ShieldCheckIcon /> Set up two-factor sign-in
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
