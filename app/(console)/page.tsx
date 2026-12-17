"use client";
import Link from "next/link";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  ArrowRightIcon,
  Building2Icon,
  ChevronRightIcon,
  FlagIcon,
  GaugeIcon,
  HouseIcon,
  IdCardIcon,
  ScaleIcon,
  StarIcon,
  UsersIcon,
  WalletIcon,
  WrenchIcon,
  type LucideIcon,
} from "lucide-react";
import { ActionBadge, TargetLink, actorName } from "@/components/activity";
import { DeltaChip, EmptyState, ErrorState, LiveTag, PageHeader, StatCard, UserAvatar } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import { moderationLabel, type AdminStatsDTO } from "@/contracts";
import { useAuth, useCan } from "@/lib/auth";
import { fmtAgo, fmtCount, inr } from "@/lib/format";
import { useScoreAppeals, useStats } from "@/lib/queries";
import { cn } from "@/lib/utils";

const chartConfig = {
  tenants: { label: "Tenants", color: "var(--chart-1)" },
  owners: { label: "Owners", color: "var(--chart-2)" },
} satisfies ChartConfig;

/** KYC documents should be reviewed within a day. */
const KYC_TARGET_HOURS = 24;

function greeting() {
  const h = Number(new Date().toLocaleString("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

/** Tiny trend line for a stat card. */
function Sparkline({ data, className }: { data: number[]; className?: string }) {
  if (data.length < 2) return null;
  const w = 90;
  const h = 34;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const pts = data.map((v, i) => [(i * w) / (data.length - 1), h - 3 - ((v - min) / (max - min || 1)) * (h - 6)] as const);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className={cn("shrink-0 text-chart-1", className)} aria-hidden>
      <path d={`${d} L${w} ${h} L0 ${h}Z`} fill="currentColor" opacity={0.12} />
      <path d={d} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

type Severity = "bad" | "warn" | "clear";

interface Queue {
  key: string;
  icon: LucideIcon;
  title: string;
  detail: string;
  count: number;
  severity: Severity;
  href: string;
  /** Plain-words status, e.g. "2 hours over" or "Waiting". */
  status: string;
  /** How far through its target time the oldest item is, 0 to 1. Only for queues with a target. */
  progress?: number;
}

function buildQueues(s: AdminStatsDTO | undefined, appeals: { count: number; oldest?: string } | null): Queue[] {
  const q: Queue[] = [];
  const kycH = Math.round(s?.kyc.oldestWaitingHours ?? 0);
  const kyc = s?.kyc.pending ?? 0;
  q.push({
    key: "kyc",
    icon: IdCardIcon,
    title: "KYC submissions",
    detail: kyc ? `Oldest waiting ${kycH} hour${kycH === 1 ? "" : "s"}` : "No documents waiting",
    count: kyc,
    severity: !kyc ? "clear" : kycH >= KYC_TARGET_HOURS ? "bad" : "warn",
    href: "/kyc",
    status: !kyc ? "Clear" : kycH >= KYC_TARGET_HOURS ? `${kycH - KYC_TARGET_HOURS}h over` : `Due in ${KYC_TARGET_HOURS - kycH}h`,
    progress: kyc ? Math.min(1, kycH / KYC_TARGET_HOURS) : 0,
  });
  const disputes = s?.disputes.open ?? 0;
  q.push({
    key: "disputes",
    icon: ScaleIcon,
    title: "Open disputes",
    detail: disputes ? (s!.disputes.unassigned ? `${s!.disputes.unassigned} not assigned yet` : "All assigned") : "Nothing waiting for a decision",
    count: disputes,
    severity: !disputes ? "clear" : s!.disputes.unassigned ? "bad" : "warn",
    href: "/disputes",
    status: !disputes ? "Clear" : s!.disputes.unassigned ? "Needs an owner" : "In progress",
  });
  const breached = s?.tickets.breached ?? 0;
  q.push({
    key: "tickets",
    icon: WrenchIcon,
    title: "Tickets past response time",
    detail: s ? `${fmtCount(s.tickets.open)} open tickets across the platform` : " ",
    count: breached,
    severity: breached ? "bad" : "clear",
    href: "/disputes#tickets",
    status: breached ? "Past response time" : "Clear",
    progress: breached ? 1 : 0,
  });
  const reported = s?.listings.reported ?? 0;
  q.push({
    key: "listings",
    icon: FlagIcon,
    title: "Reported listings",
    detail: reported ? "Tenants flagged these listings" : "Nothing reported right now",
    count: reported,
    severity: reported ? "warn" : "clear",
    href: "/listings?tab=REPORTED",
    status: reported ? "Waiting" : "Clear",
  });
  const reviews = s?.reviews.openReports ?? 0;
  q.push({
    key: "reviews",
    icon: StarIcon,
    title: "Reported reviews",
    detail: reviews ? "Users flagged these review comments" : "No reported reviews",
    count: reviews,
    severity: reviews ? "warn" : "clear",
    href: "/reviews",
    status: reviews ? "Waiting" : "Clear",
  });
  if (appeals)
    q.push({
      key: "appeals",
      icon: GaugeIcon,
      title: "Score appeals",
      detail: appeals.count && appeals.oldest ? `Oldest opened ${fmtAgo(appeals.oldest)}` : "No appeals waiting",
      count: appeals.count,
      severity: appeals.count ? "warn" : "clear",
      href: "/hometrust",
      status: appeals.count ? "Waiting" : "Clear",
    });
  const rank: Record<Severity, number> = { bad: 0, warn: 1, clear: 2 };
  return q.sort((a, b) => rank[a.severity] - rank[b.severity] || (b.progress ?? 0) - (a.progress ?? 0) || b.count - a.count);
}

const SEV_ICON: Record<Severity, string> = {
  bad: "bg-bad-bg text-bad-fg",
  warn: "bg-warn-bg text-warn-fg",
  clear: "bg-muted text-muted-foreground",
};
const SEV_TEXT: Record<Severity, string> = { bad: "text-bad-fg", warn: "text-warn-fg", clear: "text-good-fg" };
const SEV_BAR: Record<Severity, string> = { bad: "bg-[#ef4444]", warn: "bg-[#f59e0b]", clear: "bg-[#22c55e]" };

function WorkQueue({ queues, loading }: { queues: Queue[]; loading: boolean }) {
  const urgent = new Set(queues.filter((x) => x.count > 0).slice(0, 2).map((x) => x.key));
  return (
    <Card className="gap-0 py-5">
      <CardHeader className="px-5 pb-3">
        <CardTitle className="text-[15.5px] font-extrabold">Work queue</CardTitle>
        <CardDescription>Most urgent first</CardDescription>
        <CardAction>
          <LiveTag />
        </CardAction>
      </CardHeader>
      <CardContent className="px-5">
        <div className="hidden grid-cols-[36px_minmax(0,1fr)_150px_48px_112px] gap-3 pb-2 text-[11px] font-bold tracking-[0.06em] text-muted-foreground uppercase md:grid">
          <span />
          <span>Queue</span>
          <span>Status</span>
          <span className="text-center">Open</span>
          <span />
        </div>
        {loading
          ? Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="my-2 h-12 rounded-xl" />)
          : queues.map((x) => (
              <Link
                key={x.key}
                href={x.href}
                className="group grid grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-3 border-t py-3 md:grid-cols-[36px_minmax(0,1fr)_150px_48px_112px]"
              >
                <span className={cn("flex size-9 items-center justify-center rounded-[11px]", SEV_ICON[x.severity])}>
                  <x.icon className="size-[17px]" />
                </span>
                <div className="min-w-0">
                  <div className="truncate font-bold">{x.title}</div>
                  <div className="truncate text-[12.5px] text-muted-foreground">{x.detail}</div>
                </div>
                <div className="hidden md:block">
                  <div className={cn("text-xs font-bold", SEV_TEXT[x.severity])}>{x.status}</div>
                  {x.progress !== undefined && x.count > 0 && (
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                      <div className={cn("h-full rounded-full", SEV_BAR[x.severity])} style={{ width: `${Math.max(6, x.progress * 100)}%` }} />
                    </div>
                  )}
                </div>
                <span className={cn("text-center text-xl font-extrabold tabular", x.count === 0 && "text-muted-foreground")}>{fmtCount(x.count)}</span>
                <span
                  className={cn(
                    "hidden rounded-[10px] px-3 py-2 text-center text-[12.5px] font-bold whitespace-nowrap transition-colors md:block",
                    urgent.has(x.key) ? "bg-foreground text-background group-hover:opacity-90 dark:bg-[#22d3a6] dark:text-[#062a22]" : "bg-muted group-hover:bg-accent",
                  )}
                >
                  {urgent.has(x.key) ? "Review now" : "Open"}
                </span>
              </Link>
            ))}
      </CardContent>
    </Card>
  );
}

export default function OverviewPage() {
  const { admin } = useAuth();
  const canAudit = useCan("audit.read");
  const canScores = useCan("scores.read");
  const canReports = useCan("reports.read");
  const appeals = useScoreAppeals("OPEN", canScores);
  const { data: s, error, refetch, isLoading } = useStats();
  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kolkata" });
  const maxCity = Math.max(1, ...(s?.liveListingsByCity.map((c) => c.count) ?? [1]));

  const queues = buildQueues(
    s,
    canScores ? { count: appeals.data?.items.length ?? 0, oldest: appeals.data?.items[0]?.createdAt } : null,
  );
  const waiting = queues.reduce((n, x) => n + x.count, 0);
  const first = queues.find((x) => x.count > 0);

  let running = 0;
  const growth = s?.signups.map((d) => (running += d.owners + d.tenants)) ?? [];

  return (
    <>
      <PageHeader
        eyebrow={`${today}${admin ? ` · ${moderationLabel(admin.role)}` : ""}`}
        title={`${greeting()}, ${admin?.name.split(" ")[0] ?? "there"}`}
        actions={
          <>
            {canReports && (
              <Button variant="outline" asChild>
                <Link href="/reports">Reports</Link>
              </Button>
            )}
            {s && first && (
              <Button asChild>
                <Link href={first.href}>
                  Review {fmtCount(waiting)} item{waiting === 1 ? "" : "s"} <ArrowRightIcon />
                </Link>
              </Button>
            )}
          </>
        }
      />

      {error && <ErrorState error={error} onRetry={() => refetch()} />}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {isLoading || !s ? (
          Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[132px] rounded-[18px] shadow-[0_10px_30px_-14px_rgba(11,27,58,0.28)]" />)
        ) : (
          <>
            <StatCard
              label="Accounts"
              icon={UsersIcon}
              tone="indigo"
              value={fmtCount(s.users.owners + s.users.tenants)}
              chart={<Sparkline data={growth} />}
              sub={
                <>
                  <DeltaChip>+{fmtCount(s.users.newLast30Days)}</DeltaChip> {fmtCount(s.users.owners)} owner{s.users.owners === 1 ? "" : "s"} · {fmtCount(s.users.tenants)} tenant
                  {s.users.tenants === 1 ? "" : "s"}
                </>
              }
            />
            <StatCard
              label="Live listings"
              icon={Building2Icon}
              tone="teal"
              value={fmtCount(s.listings.live)}
              sub={
                <>
                  <DeltaChip>+{fmtCount(s.listings.newLast30Days)}</DeltaChip> {s.listings.reported} reported
                </>
              }
            />
            <StatCard
              label="Active leases"
              icon={HouseIcon}
              tone="orange"
              value={fmtCount(s.leases.active)}
              sub={
                <>
                  <DeltaChip>+{fmtCount(s.leases.newLast30Days)}</DeltaChip> {s.leases.notice} on notice
                </>
              }
            />
            <StatCard
              label={`Rent collected, ${new Date(`${s.rent.month}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" })}`}
              icon={WalletIcon}
              tone="blue"
              value={inr(s.rent.collectedPaise)}
              sub={
                <>
                  {fmtCount(s.rent.payments)} {s.rent.payments === 1 ? "payment" : "payments"} ·{" "}
                  <span className={s.rent.overdueInvoices ? "font-semibold text-bad-fg" : ""}>{fmtCount(s.rent.overdueInvoices)} overdue</span>
                </>
              }
            />
          </>
        )}
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <WorkQueue queues={queues} loading={!s} />

          <Card className="gap-0 py-5">
            <CardHeader className="px-5 pb-4">
              <CardTitle className="text-[15.5px] font-extrabold">Live listings by city</CardTitle>
              <CardDescription>Rent and sale listings open to tenants</CardDescription>
              {s && <CardAction className="text-[12.5px] text-muted-foreground">{fmtCount(s.listings.live)} live</CardAction>}
            </CardHeader>
            <CardContent className="px-5">
              {!s && <Skeleton className="h-28 rounded-xl" />}
              {s?.liveListingsByCity.length === 0 && <EmptyState>No live listings yet.</EmptyState>}
              {!!s?.liveListingsByCity.length && (
                <div className="flex items-end gap-2">
                  {s.liveListingsByCity.slice(0, 8).map((c) => (
                    <div key={c.city} className="min-w-0 flex-1 text-center">
                      <div
                        className="rounded-t-lg rounded-b-sm bg-gradient-to-b from-[#22d3a6] to-[#6366f1]"
                        style={{ height: `${Math.max(6, (c.count / maxCity) * 64)}px` }}
                      />
                      <div className="mt-1.5 font-extrabold tabular">{fmtCount(c.count)}</div>
                      <div className="truncate text-[11.5px] text-muted-foreground">{c.city}</div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <Card className="gap-0 py-5">
            <CardHeader className="px-5 pb-3">
              <CardTitle className="text-[15.5px] font-extrabold">New accounts</CardTitle>
              <CardDescription>Daily sign-ups, last 30 days</CardDescription>
            </CardHeader>
            <CardContent className="px-5">
              {s ? (
                <ChartContainer config={chartConfig} className="aspect-auto h-[210px] w-full">
                  <BarChart data={s.signups} margin={{ left: -20, right: 0, top: 8 }}>
                    <CartesianGrid vertical={false} strokeDasharray="3 4" />
                    <XAxis
                      dataKey="date"
                      tickLine={false}
                      axisLine={false}
                      minTickGap={40}
                      tickFormatter={(d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                    />
                    <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={40} />
                    <ChartTooltip content={<ChartTooltipContent labelFormatter={(d) => new Date(String(d)).toLocaleDateString("en-IN", { day: "numeric", month: "long" })} />} />
                    <ChartLegend content={<ChartLegendContent />} />
                    <Bar dataKey="owners" stackId="a" fill="var(--color-owners)" radius={[0, 0, 3, 3]} />
                    <Bar dataKey="tenants" stackId="a" fill="var(--color-tenants)" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ChartContainer>
              ) : (
                <Skeleton className="h-[210px]" />
              )}
            </CardContent>
          </Card>

          {canAudit && (
            <Card className="gap-0 py-5">
              <CardHeader className="px-5 pb-2">
                <CardTitle className="text-[15.5px] font-extrabold">Recent admin activity</CardTitle>
                <CardDescription>From the audit log</CardDescription>
                <CardAction>
                  <Button variant="ghost" size="sm" asChild>
                    <Link href="/audit">
                      View all <ChevronRightIcon />
                    </Link>
                  </Button>
                </CardAction>
              </CardHeader>
              <CardContent className="px-5">
                {!s && <Skeleton className="h-40 rounded-xl" />}
                {s && s.recentActivity.length === 0 && (
                  <EmptyState>No admin actions yet. Disabling an account or taking down a listing will show up here.</EmptyState>
                )}
                <ul className="flex flex-col">
                  {s?.recentActivity.slice(0, 6).map((a) => (
                    <li key={a.id} className="flex items-center gap-3 border-t py-2.5 first:border-t-0">
                      <UserAvatar name={actorName(a)} className="size-8" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-[13px]">
                          <b className="font-bold">{actorName(a).split(" ")[0]}</b>
                          <ActionBadge action={a.action} />
                        </div>
                        <div className="truncate text-[12.5px]">
                          <TargetLink a={a} />
                        </div>
                      </div>
                      <span className="shrink-0 text-xs text-muted-foreground">{fmtAgo(a.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
