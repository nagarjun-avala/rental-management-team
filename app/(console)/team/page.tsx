"use client";
import { useState } from "react";
import { BanIcon, MoreHorizontalIcon, PlusIcon, RefreshCwIcon, ShieldCheckIcon, UserCogIcon } from "lucide-react";
import { toast } from "sonner";
import { ADMIN_ROLE_PERMISSIONS, ADMIN_ROLE_SUMMARY, ADMIN_ROLES, moderationLabel, type AdminDTO, type AdminRole } from "@/contracts";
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
import { fmtAgo, fmtDate } from "@/lib/format";
import { useCreateAdmin, useTeam, useUpdateAdmin } from "@/lib/queries";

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
          <DialogDescription>Admin accounts are separate from owner and tenant accounts. Share the password with them in person or through your password manager.</DialogDescription>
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
            <Label htmlFor="a-pw">Temporary password</Label>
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
                    <TableCell>{a.isActive ? <Badge variant="good">Active</Badge> : <Badge variant="bad">Disabled</Badge>}</TableCell>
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
                          <DropdownMenuContent align="end" className="w-48">
                            <DropdownMenuLabel className="text-xs text-muted-foreground">{a.name}</DropdownMenuLabel>
                            <DropdownMenuItem onClick={() => setChange({ kind: "role", admin: a })} disabled={!a.isActive}>
                              <UserCogIcon /> Change role
                            </DropdownMenuItem>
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
            There is always at least one active super admin: the last one can&apos;t be disabled or demoted. Nobody can change their own role or status.
          </p>
        </CardContent>
      </Card>

      <AddAdminDialog open={adding} onClose={() => setAdding(false)} />
      <ChangeAdminDialog change={change} onClose={() => setChange(null)} />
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
