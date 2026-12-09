"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { BanIcon, EyeIcon, KeyRoundIcon, MailIcon, MoreHorizontalIcon, RefreshCwIcon, SearchIcon } from "lucide-react";
import { toast } from "sonner";
import { moderationLabel } from "@/contracts";
import { Count, EmptyState, ErrorState, LiveTag, PageHeader, Pager, RoleBadge, TableSkeleton, UserAvatar } from "@/components/common";
import { UserActionDialog, type UserAction } from "@/components/user-dialogs";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { AdminUserRowDTO } from "@/contracts";
import { fmtAgo, fmtDate } from "@/lib/format";
import { useCan } from "@/lib/auth";
import { useUsers } from "@/lib/queries";

const TABS = [
  { key: "all", label: "All", count: "all" },
  { key: "OWNER", label: "Owners", count: "owners" },
  { key: "TENANT", label: "Tenants", count: "tenants" },
  { key: "disabled", label: "Disabled", count: "disabled" },
] as const;

function UsersView() {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const tab = params.get("tab") ?? "all";
  const q = params.get("q") ?? "";
  const page = Number(params.get("page") ?? 1) || 1;
  const canSessions = useCan("users.sessions");
  const canDisable = useCan("users.disable");
  const [search, setSearch] = useState(q);
  // Keep the search box in step when the URL's q changes (back/forward, tab links).
  const [lastQ, setLastQ] = useState(q);
  if (q !== lastQ) {
    setLastQ(q);
    setSearch(q);
  }
  const [dialog, setDialog] = useState<{ action: UserAction; user: AdminUserRowDTO } | null>(null);

  const set = (next: Record<string, string | null>) => {
    const s = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) (v ? s.set(k, v) : s.delete(k));
    if (!("page" in next)) s.delete("page");
    router.replace(`${path}?${s.toString()}`);
  };

  // Debounced search box -> URL
  useEffect(() => {
    if (search === q) return;
    const t = setTimeout(() => set({ q: search || null }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const filters = {
    q: q || undefined,
    role: tab === "OWNER" || tab === "TENANT" ? tab : undefined,
    status: tab === "disabled" ? "disabled" : undefined,
    page,
  };
  const { data, error, isLoading, refetch } = useUsers(filters);

  return (
    <>
      <PageHeader title="Users" description="Every owner and tenant account. Disabling an account signs it out everywhere straight away." />
      <Card className="gap-0 py-0 shadow-none">
        <div className="flex flex-wrap items-center gap-2 border-b p-4">
          <Tabs value={tab} onValueChange={(v) => set({ tab: v === "all" ? null : v })}>
            <TabsList>
              {TABS.map((t) => (
                <TabsTrigger key={t.key} value={t.key} className="px-3">
                  {t.label} {data && <Count n={data.counts[t.count]} />}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <div className="relative ml-1 w-72">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, email or phone" className="pl-8" aria-label="Search users" />
          </div>
          <div className="ml-auto">
            <LiveTag />
          </div>
        </div>
        {error ? (
          <ErrorState error={error} onRetry={() => refetch()} />
        ) : isLoading || !data ? (
          <TableSkeleton />
        ) : data.items.length === 0 ? (
          <EmptyState>No users match{q ? ` "${q}"` : ""}.</EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">User</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Properties</TableHead>
                <TableHead className="text-right">Active leases</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead>Last sign-in</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((u) => (
                <TableRow key={u.id} className="cursor-pointer" onClick={() => router.push(`/users/${u.id}`)}>
                  <TableCell className="pl-4">
                    <div className="flex items-center gap-2.5">
                      <UserAvatar name={u.name} owner={u.role === "OWNER"} />
                      <div>
                        <div className="font-semibold">{u.name}</div>
                        <div className="text-[12.5px] text-muted-foreground">{u.email}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <RoleBadge role={u.role} />
                  </TableCell>
                  <TableCell>
                    {u.isActive ? (
                      <span className="flex items-center gap-1.5 text-[13px]">
                        <span className="size-[7px] rounded-full bg-primary" /> Active
                      </span>
                    ) : (
                      <span className="flex items-center gap-1.5 text-[13px] text-bad-fg" title={u.disabledReason ? moderationLabel(u.disabledReason) : undefined}>
                        <BanIcon className="size-3.5" /> Disabled
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular">{u.role === "OWNER" ? u.propertyCount : "—"}</TableCell>
                  <TableCell className="text-right tabular">{u.activeLeaseCount}</TableCell>
                  <TableCell className="text-[13px] whitespace-nowrap text-muted-foreground">{fmtDate(u.createdAt)}</TableCell>
                  <TableCell className="text-[13px] whitespace-nowrap text-muted-foreground">{fmtAgo(u.lastLoginAt)}</TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="size-8" aria-label={`Actions for ${u.name}`}>
                            <MoreHorizontalIcon />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-52">
                          <DropdownMenuLabel className="text-xs text-muted-foreground">{u.name}</DropdownMenuLabel>
                          <DropdownMenuItem asChild>
                            <Link href={`/users/${u.id}`}>
                              <EyeIcon /> View profile
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => {
                              navigator.clipboard.writeText(u.email).then(() => toast.success("Email copied"));
                            }}
                          >
                            <MailIcon /> Copy email
                          </DropdownMenuItem>
                          {canSessions && (
                            <DropdownMenuItem onClick={() => setDialog({ action: "revoke", user: u })}>
                              <KeyRoundIcon /> Sign out all sessions
                            </DropdownMenuItem>
                          )}
                          {canDisable && <DropdownMenuSeparator />}
                          {canDisable &&
                            (u.isActive ? (
                              <DropdownMenuItem variant="destructive" onClick={() => setDialog({ action: "disable", user: u })}>
                                <BanIcon /> Disable account
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem onClick={() => setDialog({ action: "enable", user: u })}>
                                <RefreshCwIcon /> Re-enable account
                              </DropdownMenuItem>
                            ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {data && data.total > 0 && <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={(p) => set({ page: String(p) })} noun="users" />}
      </Card>
      <UserActionDialog action={dialog?.action ?? null} target={dialog?.user ?? null} onClose={() => setDialog(null)} />
    </>
  );
}

export default function UsersPage() {
  return (
    <Suspense>
      <UsersView />
    </Suspense>
  );
}
