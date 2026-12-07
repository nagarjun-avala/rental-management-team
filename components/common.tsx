"use client";
import type * as React from "react";
import type { ReactNode } from "react";
import { AlertTriangleIcon, ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { label, type ListingStatus } from "@/contracts";
import { fmtCount, initials } from "@/lib/format";
import { cn } from "@/lib/utils";

export type Tone = "good" | "warn" | "bad" | "info" | "muted" | "outline";

/** Tag for screens whose feature arrives in a later phase (same wording as tenant/owner apps). */
export function SampleTag({ phase, short = false }: { phase: number; short?: boolean }) {
  return (
    <span className="inline-flex items-center rounded-full border border-dashed px-2.5 py-px text-xs font-semibold whitespace-nowrap text-muted-foreground">
      {short ? `Phase ${phase}` : `Sample data · Phase ${phase}`}
    </span>
  );
}

/** Marks a panel that shows real data from the API. */
export function LiveTag() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-good-bg px-2.5 py-px text-xs font-semibold whitespace-nowrap text-good-fg">
      <span className="size-1.5 rounded-full bg-primary" />
      Live
    </span>
  );
}

export function PageHeader({ title, description, tag, actions }: { title: string; description?: ReactNode; tag?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end gap-4">
      <div className="min-w-0">
        <div className="flex items-center gap-2.5">
          <h1 className="text-[26px] leading-tight font-bold tracking-tight">{title}</h1>
          {tag}
        </div>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="ml-auto flex max-w-full min-w-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({ label: l, value, sub, tag, valueClass }: { label: string; value: ReactNode; sub?: ReactNode; tag?: ReactNode; valueClass?: string }) {
  return (
    <Card className="gap-0 px-5 py-[18px] shadow-none">
      <div className="text-xs font-semibold tracking-[0.06em] text-muted-foreground uppercase">{l}</div>
      <div className={cn("mt-1.5 mb-0.5 text-[28px] font-bold tracking-tight tabular", valueClass)}>{value}</div>
      {sub && <div className="flex flex-wrap items-center gap-1.5 text-[13px] text-muted-foreground">{sub}</div>}
      {tag && <div className="mt-2">{tag}</div>}
    </Card>
  );
}

export function UserAvatar({ name, owner, className }: { name: string; owner?: boolean; className?: string }) {
  return (
    <Avatar className={cn("size-8", className)}>
      <AvatarFallback className={cn("text-[11.5px] font-semibold", owner ? "bg-primary text-primary-foreground" : "bg-accent text-accent-foreground")}>
        {initials(name)}
      </AvatarFallback>
    </Avatar>
  );
}

export function RoleBadge({ role }: { role: string }) {
  if (role === "OWNER") return <Badge variant="info">Owner</Badge>;
  return <Badge variant="outline">Tenant</Badge>;
}

const LISTING_TONE: Record<ListingStatus, Tone> = {
  DRAFT: "muted",
  ACTIVE: "info",
  PAUSED: "muted",
  LET: "good",
  SOLD: "good",
  ARCHIVED: "muted",
};
export function ListingStatusBadge({ status, takenDown }: { status: ListingStatus; takenDown?: boolean }) {
  if (takenDown) return <Badge variant="bad">Taken down</Badge>;
  return <Badge variant={LISTING_TONE[status]}>{status === "ACTIVE" ? "Live" : label(status)}</Badge>;
}

export function Pager({ page, pageSize, total, onPage, noun = "results" }: { page: number; pageSize: number; total: number; onPage: (p: number) => void; noun?: string }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="flex items-center gap-3 border-t px-4 py-3 text-[13px] text-muted-foreground">
      <span>
        {from}–{to} of {fmtCount(total)} {noun}
      </span>
      <div className="ml-auto flex items-center gap-2">
        <span>
          Page {page} of {fmtCount(pages)}
        </span>
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          <ChevronLeftIcon /> Previous
        </Button>
        <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Next <ChevronRightIcon />
        </Button>
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-3 p-4">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-10 w-full" />
      ))}
    </div>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="m-4 rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">{children}</div>;
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div className="m-4 flex items-center gap-3 rounded-xl bg-bad-bg p-4 text-sm text-bad-fg">
      <AlertTriangleIcon className="size-4" />
      <span>{error instanceof Error ? error.message : "Something went wrong"}</span>
      {onRetry && (
        <Button variant="outline" size="sm" className="ml-auto" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

/** Small "N" count chip used on tabs. */
export function Count({ n }: { n: number }) {
  return <span className="rounded-[5px] bg-muted px-1.5 text-[11px] tabular text-muted-foreground">{fmtCount(n)}</span>;
}

/** A button on a sample-data screen: explains when the feature arrives instead of doing anything. */
export function PhaseButton({ phase, children, ...props }: React.ComponentProps<typeof Button> & { phase: number }) {
  return (
    <Button {...props} onClick={() => phaseToast(phase)}>
      {children}
    </Button>
  );
}
export function phaseToast(phase: number) {
  import("sonner").then(({ toast }) => toast.info(`This arrives in Phase ${phase}. The screen shows sample data for now.`));
}
