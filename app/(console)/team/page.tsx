"use client";
import { useState } from "react";
import { BanIcon, CheckIcon, CopyIcon, KeyRoundIcon, MoreHorizontalIcon, PlusIcon, RefreshCwIcon, ShieldCheckIcon, ShieldOffIcon, UserCogIcon } from "lucide-react";
import { toast } from "sonner";
import { ADMIN_ROLE_PERMISSIONS, ADMIN_ROLE_SUMMARY, ADMIN_ROLES, TEMPORARY_PASSWORD_TTL_HOURS, moderationLabel, type AdminDTO, type AdminRole, type AdminTemporaryPasswordDTO } from "@/contracts";
import { EmptyState, ErrorState, LiveTag, PageHeader, TableSkeleton, UserAvatar } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import { RequirePermission, useAuth } from "@/lib/auth";
import { fmtAgo, fmtDate, fmtDateTime } from "@/lib/format";
import { useCreateAdmin, useResetTwoFactor, useTeam, useTemporaryPassword, useUpdateAdmin } from "@/lib/queries";

const ROLE_TONE: Record<AdminRole, "good" | "info" | "warn" | "muted"> = {
  SUPER_ADMIN: "good",
  TRUST_SAFETY: "info",
  SUPPORT: "muted",
  FINANCE: "warn",
};
function AdminRoleBadge({ role }: { role: AdminRole }) {
  return <Badge variant={ROLE_TONE[role]}>{moderationLabel(role)}</Badge>;
}

function RoleSelect({ value, onChange, id }: { value: AdminRole | ""; onChange: (r: AdminRole) => void; id: string }) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as AdminRole)}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue placeholder="Choose a role" />
      </SelectTrigger>
      <SelectContent>
        {ADMIN_ROLES.map((r) => (
          <SelectItem key={r} value={r}>
            {moderationLabel(r)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function AddAdminDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<AdminRole | "">("");
  const [password, setPassword] = useState("");
  const create = useCreateAdmin();
  const err = create.error instanceof ApiError ? create.error : null;
  const close = () => {
    setName("");
    setEmail("");
    setRole("");
    setPassword("");
    create.reset();
    onClose();
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Add an admin</DialogTitle>
          <DialogDescription>Admin accounts are separate from owner and tenant accounts. Share the password with them in person or through your password manager. They&apos;ll have to choose their own password when they first sign in.</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!role) return;
            try {
              const a = await create.mutateAsync({ name, email, role, password });
              toast.success(`${a.name} can now sign in as ${moderationLabel(a.role).toLowerCase()}`);
              close();
            } catch {
              /* shown below */
            }
          }}
        >
          <div className="grid gap-1.5">
            <Label htmlFor="a-name">Name</Label>
            <Input id="a-name" required minLength={2} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="a-email">Work email</Label>
            <Input id="a-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="a-role">Role</Label>
            <RoleSelect id="a-role" value={role} onChange={setRole} />
            {role && <p className="text-[13px] text-muted-foreground">{ADMIN_ROLE_SUMMARY[role]}</p>}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="a-pw">First password</Label>
            <Input id="a-pw" type="password" autoComplete="new-password" required minLength={12} value={password} onChange={(e) => setPassword(e.target.value)} />
            <p className="text-[13px] text-muted-foreground">At least 12 characters.</p>
          </div>
          {err && (
            <p role="alert" className="rounded-lg bg-bad-bg px-3 py-2 text-sm text-bad-fg">
              {Object.values(err.fieldErrors)[0]?.[0] ?? err.message}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={close} disabled={create.isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={create.isPending || !role}>
              {create.isPending ? "Adding…" : "Add admin"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

type Change = { kind: "role" | "disable" | "enable"; admin: AdminDTO };

function ChangeAdminDialog({ change, onClose }: { change: Change | null; onClose: () => void }) {
  const [role, setRole] = useState<AdminRole | "">("");
  const [note, setNote] = useState("");
  const update = useUpdateAdmin();
  const close = () => {
    setRole("");
    setNote("");
    update.reset();
    onClose();
  };
  const a = change?.admin;
  const title = !change ? "" : change.kind === "role" ? `Change ${a!.name}'s role` : change.kind === "disable" ? `Disable ${a!.name}?` : `Re-enable ${a!.name}?`;
  const body = !change
    ? ""
    : change.kind === "role"
      ? "The new role applies to their next request; they don't need to sign in again."
      : change.kind === "disable"
        ? "They are signed out straight away and can't sign in to the console. Their past actions stay in the audit log."
        : "They will be able to sign in to the console again with their current role.";
  async function submit() {
    if (!change || !a) return;
    try {
      if (change.kind === "role") {
        if (!role || role === a.role) return;
        await update.mutateAsync({ id: a.id, role, note: note || undefined });
        toast.success(`${a.name} is now ${moderationLabel(role).toLowerCase()}`);
      } else {
        await update.mutateAsync({ id: a.id, isActive: change.kind === "enable", note: note || undefined });
        toast.success(change.kind === "enable" ? `${a.name} can sign in again` : `${a.name} is disabled`);
      }
      close();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That didn't work. Try again.");
    }
  }
  return (
    <Dialog open={!!change} onOpenChange={(o) => !o && close()}>
      <DialogContent className="sm:max-w-[480px]">
        {change && a && (
          <>
            <DialogHeader>
              <DialogTitle>{title}</DialogTitle>
              <DialogDescription>{body}</DialogDescription>
            </DialogHeader>
            <div className="grid gap-4">
              {change.kind === "role" && (
                <div className="grid gap-1.5">
                  <Label htmlFor="c-role">New role</Label>
                  <RoleSelect id="c-role" value={role || a.role} onChange={setRole} />
                  <p className="text-[13px] text-muted-foreground">{ADMIN_ROLE_SUMMARY[(role || a.role) as AdminRole]}</p>
                </div>
              )}
              <div className="grid gap-1.5">
                <Label htmlFor="c-note">
                  Note for the audit log <span className="font-normal text-muted-foreground">(optional)</span>
                </Label>
                <Textarea id="c-note" value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={close} disabled={update.isPending}>
                Cancel
              </Button>
              <Button
                variant={change.kind === "disable" ? "destructive" : "default"}
                onClick={submit}
                disabled={update.isPending || (change.kind === "role" && (!role || role === a.role))}
              >
                {update.isPending ? "Working…" : change.kind === "role" ? "Change role" : change.kind === "disable" ? "Disable admin" : "Re-enable admin"}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

type Security = { kind: "temp-password" | "reset-2fa"; admin: AdminDTO };

/** Super admin security actions on another admin: temporary password (shown once) and two-factor reset. */
function SecurityDialog({ action, onClose }: { action: Security | null; onClose: () => void }) {
  const [note, setNote] = useState("");
  const [result, setResult] = useState<AdminTemporaryPasswordDTO | null>(null);
  const [copied, setCopied] = useState(false);
  const temp = useTemporaryPassword();
  const reset = useResetTwoFactor();
  const busy = temp.isPending || reset.isPending;
  const close = () => {
    setNote("");
    setResult(null);
    setCopied(false);
    temp.reset();
    reset.reset();
    onClose();
  };
  const a = action?.admin;
  async function submit() {
    if (!action || !a) return;
    try {
      if (action.kind === "temp-password") {
        setResult(await temp.mutateAsync({ id: a.id, note: note || undefined }));
      } else {
        await reset.mutateAsync({ id: a.id, note: note || undefined });
        toast.success(`${a.name}'s two-factor sign-in was reset. They can sign in with their password and set it up again.`);
        close();
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That didn't work. Try again.");
    }
  }
  return (
    <Dialog open={!!action} onOpenChange={(o) => !o && close()}>
      <DialogContent className="sm:max-w-[480px]">
        {action && a && result ? (
          <>
            <DialogHeader>
              <DialogTitle>Temporary password for {a.name}</DialogTitle>
              <DialogDescription>
                Share it with them directly, in person or through your password manager. It&apos;s shown only now. They&apos;ll choose their own password right after signing in.
              </DialogDescription>
            </DialogHeader>
            <div className="flex items-center justify-between gap-3 rounded-lg bg-muted px-4 py-3">
              <code className="font-mono text-lg font-semibold tracking-wider select-all">{result.temporaryPassword}</code>
              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  await navigator.clipboard.writeText(result.temporaryPassword);
                  setCopied(true);
                }}
              >
                {copied ? <CheckIcon /> : <CopyIcon />} {copied ? "Copied" : "Copy"}
              </Button>
            </div>
            <p className="text-[13px] text-muted-foreground">
              Works until {fmtDateTime(result.expiresAt)}. {a.twoFactorEnabled ? "Their two-factor sign-in stays on. " : ""}They were signed out everywhere and got an email (without the password).
            </p>
            <DialogFooter>
              <Button onClick={close}>Done</Button>
            </DialogFooter>
          </>
        ) : action && a ? (
          <>
            <DialogHeader>
              <DialogTitle>{action.kind === "temp-password" ? `Set a temporary password for ${a.name}?` : `Reset ${a.name}'s two-factor sign-in?`}</DialogTitle>
              <DialogDescription>
                {action.kind === "temp-password"
                  ? `Their current password stops working and they're signed out everywhere. You'll get a password to pass on; it works for ${TEMPORARY_PASSWORD_TTL_HOURS} hours, and they must choose a new one when they sign in.`
                  : "Use this when they've lost their phone and recovery codes. They're signed out everywhere, sign in with just their password, and can set two-factor sign-in up again from My account. Make sure it's really them asking."}
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-1.5">
              <Label htmlFor="s-note">
                Note for the audit log <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Textarea id="s-note" value={note} maxLength={1000} placeholder={action.kind === "temp-password" ? "e.g. Forgot password, confirmed on a call" : "e.g. Lost phone, confirmed on a video call"} onChange={(e) => setNote(e.target.value)} />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={close} disabled={busy}>
                Cancel
              </Button>
              <Button variant={action.kind === "reset-2fa" ? "destructive" : "default"} onClick={submit} disabled={busy}>
                {busy ? "Working…" : action.kind === "temp-password" ? "Set temporary password" : "Reset two-factor"}
              </Button>
            </DialogFooter>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

const PERMISSION_LABELS: Record<string, string> = {
  "users.read": "Look up users",
  "users.disable": "Disable accounts",
  "users.sessions": "Sign users out",
  "listings.read": "Look up listings",
  "listings.moderate": "Take down and restore listings",
  "audit.read": "Read the audit log",
  "admins.manage": "Manage admins",
};

function TeamView() {
  const { admin: me } = useAuth();
  const { data, error, refetch, isLoading } = useTeam();
  const [adding, setAdding] = useState(false);
  const [change, setChange] = useState<Change | null>(null);
  const [security, setSecurity] = useState<Security | null>(null);
  const items = data?.items ?? [];

  return (
    <>
      <PageHeader
        title="Admin team"
        description="People who can sign in to this console, and what their role lets them do."
        tag={<LiveTag />}
        actions={
          <Button onClick={() => setAdding(true)}>
            <PlusIcon /> Add admin
          </Button>
        }
      />
      <Card className="gap-0 py-0 shadow-none">
        {error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : isLoading ? (
          <TableSkeleton rows={4} />
        ) : items.length === 0 ? (
          <EmptyState>No admins yet.</EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5">Admin</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Two-factor</TableHead>
                <TableHead>Last sign-in</TableHead>
                <TableHead>Added</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((a) => {
                const self = a.id === me?.id;
                return (
                  <TableRow key={a.id} className={a.isActive ? undefined : "opacity-70"}>
                    <TableCell className="pl-5">
                      <div className="flex items-center gap-2.5">
                        <UserAvatar name={a.name} owner={a.role === "SUPER_ADMIN"} />
                        <div>
                          <div className="font-medium">
                            {a.name}
                            {self && <span className="ml-1.5 text-xs font-normal text-muted-foreground">(you)</span>}
                          </div>
                          <div className="text-xs text-muted-foreground">{a.email}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <AdminRoleBadge role={a.role} />
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1.5">
                        {a.isActive ? <Badge variant="good">Active</Badge> : <Badge variant="bad">Disabled</Badge>}
                        {a.mustChangePassword && <Badge variant="warn">Must set password</Badge>}
                      </div>
                    </TableCell>
                    <TableCell>{a.twoFactorEnabled ? <Badge variant="good">On</Badge> : <Badge variant="muted">Off</Badge>}</TableCell>
                    <TableCell className="text-[13px] whitespace-nowrap text-muted-foreground">{fmtAgo(a.lastLoginAt)}</TableCell>
                    <TableCell className="text-[13px] whitespace-nowrap text-muted-foreground">{fmtDate(a.createdAt)}</TableCell>
                    <TableCell>
                      {!self && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="size-8" aria-label={`Actions for ${a.name}`}>
                              <MoreHorizontalIcon />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-52">
                            <DropdownMenuLabel className="text-xs text-muted-foreground">{a.name}</DropdownMenuLabel>
                            <DropdownMenuItem onClick={() => setChange({ kind: "role", admin: a })} disabled={!a.isActive}>
                              <UserCogIcon /> Change role
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setSecurity({ kind: "temp-password", admin: a })}>
                              <KeyRoundIcon /> Set temporary password
                            </DropdownMenuItem>
                            {a.twoFactorEnabled && (
                              <DropdownMenuItem onClick={() => setSecurity({ kind: "reset-2fa", admin: a })}>
                                <ShieldOffIcon /> Reset two-factor
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuSeparator />
                            {a.isActive ? (
                              <DropdownMenuItem variant="destructive" onClick={() => setChange({ kind: "disable", admin: a })}>
                                <BanIcon /> Disable admin
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem onClick={() => setChange({ kind: "enable", admin: a })}>
                                <RefreshCwIcon /> Re-enable admin
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Card>

      <Card className="shadow-none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheckIcon className="size-4" /> What each role can do
          </CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Permission</TableHead>
                {ADMIN_ROLES.map((r) => (
                  <TableHead key={r} className="text-center">
                    {moderationLabel(r)}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {Object.entries(PERMISSION_LABELS).map(([p, l]) => (
                <TableRow key={p}>
                  <TableCell className="text-[13px]">{l}</TableCell>
                  {ADMIN_ROLES.map((r) => (
                    <TableCell key={r} className="text-center text-[13px]">
                      {(ADMIN_ROLE_PERMISSIONS[r] as readonly string[]).includes(p) ? <span className="font-semibold text-primary">Yes</span> : <span className="text-muted-foreground">—</span>}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="mt-3 text-[13px] text-muted-foreground">
            There is always at least one active super admin: the last one can&apos;t be disabled or demoted. Nobody can change their own role or status. Two-factor sign-in is optional; each admin turns it on from My account.
          </p>
        </CardContent>
      </Card>

      <AddAdminDialog open={adding} onClose={() => setAdding(false)} />
      <ChangeAdminDialog change={change} onClose={() => setChange(null)} />
      <SecurityDialog action={security} onClose={() => setSecurity(null)} />
    </>
  );
}

export default function TeamPage() {
  return (
    <RequirePermission p="admins.manage">
      <TeamView />
    </RequirePermission>
  );
}
