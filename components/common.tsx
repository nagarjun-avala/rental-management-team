"use client";
import type * as React from "react";
import type { ReactNode } from "react";
import { AlertTriangleIcon, ChevronLeftIcon, ChevronRightIcon, type LucideIcon } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { RowsSkeleton } from "@/components/loading";
import { InHero } from "@/components/hero";
import { label, type ListingStatus } from "@/contracts";
import { fmtCount, initials } from "@/lib/format";
import { cn } from "@/lib/utils";

export type Tone = "good" | "warn" | "bad" | "info" | "muted" | "outline";

/** Marks a panel that shows real data from the API. */
export function LiveTag() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-good-bg px-2.5 py-px text-xs font-semibold whitespace-nowrap text-good-fg">
      <span className="size-1.5 rounded-full bg-primary" />
      Live
    </span>
  );
}

/** Page title, description and actions, shown inside the gradient header band. */
export function PageHeader({
  title,
  description,
  tag,
  actions,
  eyebrow,
}: {
  title: string;
  description?: ReactNode;
  tag?: ReactNode;
  actions?: ReactNode;
  /** Small line above the title, e.g. today's date on the overview. */
  eyebrow?: ReactNode;
}) {
  return (
    <InHero>
      <div className="flex flex-wrap items-end gap-4 text-white">
        <div className="min-w-0">
          {eyebrow && <p className="mb-1 text-[13px] font-semibold text-white/65">{eyebrow}</p>}
          <div className="flex items-center gap-2.5">
            <h1 className="text-[28px] leading-tight font-extrabold tracking-tight md:text-[30px]">{title}</h1>
            {tag}
          </div>
          {description && description !== " " && <p className="mt-1 max-w-3xl text-sm font-medium text-white/70">{description}</p>}
        </div>
        {actions && <div className="ml-auto flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </InHero>
  );
}

const STAT_TONES = {
  indigo: "bg-[#eef0ff] text-[#4f46e5] dark:bg-white/8 dark:text-[#a5b4fc]",
  teal: "bg-[#dcf7ef] text-[#0f8a6c] dark:bg-white/8 dark:text-[#5eead4]",
  orange: "bg-[#fff1e6] text-[#ea6a2a] dark:bg-white/8 dark:text-[#fdba74]",
  blue: "bg-[#e6f4ff] text-[#0a74c9] dark:bg-white/8 dark:text-[#7dd3fc]",
  pink: "bg-[#fce7f3] text-[#be185d] dark:bg-white/8 dark:text-[#f9a8d4]",
  amber: "bg-[#fef3c7] text-[#a16207] dark:bg-white/8 dark:text-[#fcd34d]",
} as const;
export type StatTone = keyof typeof STAT_TONES;

export function StatCard({
  label: l,
  value,
  sub,
  tag,
  valueClass,
  icon: Icon,
  tone = "indigo",
  chart,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  tag?: ReactNode;
  valueClass?: string;
  icon?: LucideIcon;
  tone?: StatTone;
  /** Small trend line, bottom right of the value. */
  chart?: ReactNode;
}) {
  return (
    <Card className="gap-0 px-5 py-[18px] shadow-[0_10px_30px_-14px_rgba(11,27,58,0.28)]">
      <div className="flex items-center justify-between gap-3">
        <div className="text-[13.5px] font-semibold text-muted-foreground">{l}</div>
        {Icon && (
          <span className={cn("flex size-[34px] shrink-0 items-center justify-center rounded-[11px]", STAT_TONES[tone])}>
            <Icon className="size-[17px]" />
          </span>
        )}
      </div>
      <div className="flex items-end justify-between gap-3">
        <div className={cn("mt-1.5 mb-0.5 text-[28px] font-extrabold tracking-tight tabular", valueClass)}>{value}</div>
        {chart}
      </div>
      {sub && <div className="flex flex-wrap items-center gap-1.5 text-[13px] text-muted-foreground">{sub}</div>}
      {tag && <div className="mt-2">{tag}</div>}
    </Card>
  );
}

/** Green pill for a change, e.g. "+142". */
export function DeltaChip({ children }: { children: ReactNode }) {
  return <span className="rounded-full bg-good-bg px-2 py-px text-xs font-bold whitespace-nowrap text-good-fg tabular">{children}</span>;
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

export function TableSkeleton({ rows = 6, cols = 3, avatar = true }: { rows?: number; cols?: number; avatar?: boolean }) {
  return <RowsSkeleton rows={rows} cols={cols} avatar={avatar} />;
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

