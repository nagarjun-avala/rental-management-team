"use client";
import { Suspense, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { SearchIcon } from "lucide-react";
import { ActionBadge, TargetLink, actorName } from "@/components/activity";
import { EmptyState, ErrorState, LiveTag, PageHeader, Pager, TableSkeleton } from "@/components/common";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ADMIN_ACTIONS, moderationLabel } from "@/contracts";
import { fmtDateTime } from "@/lib/format";
import { useAudit } from "@/lib/queries";

const RANGES = [
  { v: "1", l: "Last 24 hours" },
  { v: "7", l: "Last 7 days" },
  { v: "30", l: "Last 30 days" },
  { v: "all", l: "All time" },
];

import { RequirePermission } from "@/lib/auth";

function AuditView() {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const q = params.get("q") ?? "";
  const action = params.get("action") ?? "";
  const adminId = params.get("admin") ?? "";
  const days = params.get("days") ?? "all";
  const page = Number(params.get("page") ?? 1) || 1;
  const [search, setSearch] = useState(q);

  const set = (next: Record<string, string | null>) => {
    const s = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) (v ? s.set(k, v) : s.delete(k));
    if (!("page" in next)) s.delete("page");
    router.replace(`${path}?${s.toString()}`);
  };
  useEffect(() => {
    if (search === q) return;
    const t = setTimeout(() => set({ q: search || null }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const { data, error, isLoading, refetch } = useAudit({
    q: q || undefined,
    action: action || undefined,
    adminId: adminId || undefined,
    days: days === "all" ? undefined : Number(days),
    page,
  });

  return (
    <>
      <PageHeader title="Audit log" description="Every admin action, who did it and why. Entries can't be edited or deleted." />
      <Card className="gap-0 py-0 shadow-none">
        <div className="flex flex-wrap items-center gap-2 border-b p-4">
          <div className="relative w-72">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search target or note" className="pl-8" aria-label="Search audit log" />
          </div>
          <Select value={action || "all"} onValueChange={(v) => set({ action: v === "all" ? null : v })}>
            <SelectTrigger className="w-52" aria-label="Action">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All actions</SelectItem>
              {ADMIN_ACTIONS.map((a) => (
                <SelectItem key={a} value={a}>
                  {moderationLabel(a)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={adminId || "all"} onValueChange={(v) => set({ admin: v === "all" ? null : v })}>
            <SelectTrigger className="w-44" aria-label="Admin">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All admins</SelectItem>
              {data?.admins.map((a) => (
                <SelectItem key={a.id} value={a.id}>
                  {a.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={days} onValueChange={(v) => set({ days: v === "all" ? null : v })}>
            <SelectTrigger className="w-40" aria-label="Time range">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RANGES.map((r) => (
                <SelectItem key={r.v} value={r.v}>
                  {r.l}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="ml-auto">
            <LiveTag />
          </div>
        </div>
        {error ? (
          <ErrorState error={error} onRetry={() => refetch()} />
        ) : isLoading || !data ? (
          <TableSkeleton />
        ) : data.items.length === 0 ? (
          <EmptyState>No admin actions match these filters.</EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Time</TableHead>
                <TableHead>Admin</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Target</TableHead>
                <TableHead>Reason and note</TableHead>
                <TableHead>IP</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="pl-4 text-[13px] whitespace-nowrap text-muted-foreground tabular">{fmtDateTime(a.createdAt)}</TableCell>
                  <TableCell className="text-[13px] whitespace-nowrap">{actorName(a)}</TableCell>
                  <TableCell>
                    <ActionBadge action={a.action} mono />
                  </TableCell>
                  <TableCell className="max-w-[240px] truncate text-[13px]">
                    <TargetLink a={a} />
                  </TableCell>
                  <TableCell className="max-w-[360px] text-[13px] whitespace-normal text-muted-foreground">
                    {a.reason && <span className="font-medium text-foreground">{moderationLabel(a.reason)}. </span>}
                    {a.note ?? (a.reason ? "" : "—")}
                  </TableCell>
                  <TableCell className="text-[13px] text-muted-foreground tabular">{a.ip ?? "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {data && data.total > 0 && <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={(p) => set({ page: String(p) })} noun="entries" />}
      </Card>
    </>
  );
}

export default function AuditPage() {
  return (
    <RequirePermission p="audit.read">
      <Suspense>
      <AuditView />
      </Suspense>
    </RequirePermission>
  );
}
