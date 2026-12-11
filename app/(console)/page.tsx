"use client";
import Link from "next/link";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChevronRightIcon, FlagIcon, GaugeIcon, IdCardIcon, ScaleIcon, StarIcon, WrenchIcon, type LucideIcon } from "lucide-react";
import { ActionBadge, TargetLink, actorName } from "@/components/activity";
import { EmptyState, ErrorState, LiveTag, PageHeader, StatCard, UserAvatar } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth, useCan } from "@/lib/auth";
import { fmtAgo, fmtCount, inr } from "@/lib/format";
import { useScoreAppeals, useStats } from "@/lib/queries";

const chartConfig = {
  tenants: { label: "Tenants", color: "var(--chart-1)" },
  owners: { label: "Owners", color: "var(--chart-2)" },
} satisfies ChartConfig;

function greeting() {
  const h = Number(new Date().toLocaleString("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function QueueRow({ icon: Icon, title, detail, count, tone, href }: { icon: LucideIcon; title: string; detail: string; count: number; tone: "warn" | "bad" | "muted"; href: string }) {
  return (
    <Link href={href} className="flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors hover:bg-muted/50">
      <div className="flex size-8 items-center justify-center rounded-lg bg-accent text-accent-foreground">
        <Icon className="size-4" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="font-semibold whitespace-nowrap">{title}</div>
        <div className="truncate text-[13px] text-muted-foreground">{detail}</div>
      </div>
      <Badge variant={tone} className="text-[13px] tabular">
        {count}
      </Badge>
      <ChevronRightIcon className="size-4 text-muted-foreground" />
    </Link>
  );
}

export default function OverviewPage() {
  const { admin } = useAuth();
  const canAudit = useCan("audit.read");
  const canScores = useCan("scores.read");
  const appeals = useScoreAppeals("OPEN", canScores);
  const { data: s, error, refetch, isLoading } = useStats();
  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kolkata" });
  const maxCity = Math.max(1, ...(s?.liveListingsByCity.map((c) => c.count) ?? [1]));

  return (
    <>
      <div>
        <p className="text-sm text-muted-foreground">{today}</p>
        <PageHeader
          title={`${greeting()}, ${admin?.name.split(" ")[0] ?? "there"}`}
          description={s ? `${s.listings.reported} reported listing${s.listings.reported === 1 ? "" : "s"} waiting for review.` : " "}
        />
      </div>

      {error && <ErrorState error={error} onRetry={() => refetch()} />}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {isLoading || !s ? (
          Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[120px] rounded-xl" />)
        ) : (
          <>
            <StatCard
              label="Accounts"
              value={fmtCount(s.users.owners + s.users.tenants)}
              sub={
                <>
                  <span className="font-semibold text-primary">+{fmtCount(s.users.newLast30Days)}</span> in 30 days · {fmtCount(s.users.owners)} owner{s.users.owners === 1 ? "" : "s"}
                </>
              }
            />
            <StatCard
              label="Live listings"
              value={fmtCount(s.listings.live)}
              sub={
                <>
                  <span className="font-semibold text-primary">+{fmtCount(s.listings.newLast30Days)}</span> in 30 days · {s.listings.reported} reported
                </>
              }
            />
            <StatCard
              label="Active leases"
              value={fmtCount(s.leases.active)}
              sub={
                <>
                  <span className="font-semibold text-primary">+{fmtCount(s.leases.newLast30Days)}</span> in 30 days · {s.leases.notice} on notice
                </>
              }
            />
            <StatCard
              label={`Rent collected, ${new Date(`${s.rent.month}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" })}`}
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

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>New accounts</CardTitle>
            <CardDescription>Daily sign-ups, last 30 days</CardDescription>
            <CardAction>
              <LiveTag />
            </CardAction>
          </CardHeader>
          <CardContent>
            {s ? (
              <ChartContainer config={chartConfig} className="aspect-auto h-[240px] w-full">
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
                  <Bar dataKey="owners" stackId="a" fill="var(--color-owners)" radius={[0, 0, 2, 2]} />
                  <Bar dataKey="tenants" stackId="a" fill="var(--color-tenants)" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ChartContainer>
            ) : (
              <Skeleton className="h-[240px]" />
            )}
          </CardContent>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>Needs review</CardTitle>
            <CardDescription>Queues across the platform</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2.5">
            <QueueRow
              icon={FlagIcon}
              title="Reported listings"
              detail={s?.listings.reported ? "Tenants flagged these listings" : "Nothing reported right now"}
              count={s?.listings.reported ?? 0}
              tone={s?.listings.reported ? "warn" : "muted"}
              href="/listings?tab=REPORTED"
            />
            <QueueRow
              icon={IdCardIcon}
              title="KYC submissions"
              detail={s?.kyc.pending ? `Oldest waiting ${Math.round(s.kyc.oldestWaitingHours)} hours` : "No documents waiting"}
              count={s?.kyc.pending ?? 0}
              tone={s?.kyc.pending ? (s.kyc.oldestWaitingHours >= 24 ? "bad" : "warn") : "muted"}
              href="/kyc"
            />
            <QueueRow
              icon={StarIcon}
              title="Reported reviews"
              detail={s?.reviews.openReports ? "Users flagged these review comments" : "No reported reviews"}
              count={s?.reviews.openReports ?? 0}
              tone={s?.reviews.openReports ? "warn" : "muted"}
              href="/reviews"
            />
            <QueueRow
              icon={ScaleIcon}
              title="Open disputes"
              detail={s?.disputes.open ? (s.disputes.unassigned ? `${s.disputes.unassigned} not assigned yet` : "All assigned") : "Nothing waiting for a decision"}
              count={s?.disputes.open ?? 0}
              tone={s?.disputes.open ? "bad" : "muted"}
              href="/disputes"
            />
            <QueueRow
              icon={WrenchIcon}
              title="Tickets past response time"
              detail={s ? `${s.tickets.open} open tickets across the platform` : "Loading…"}
              count={s?.tickets.breached ?? 0}
              tone={s?.tickets.breached ? "warn" : "muted"}
              href="/disputes#tickets"
            />
            {canScores && (
              <QueueRow
                icon={GaugeIcon}
                title="Score appeals"
                detail={appeals.data?.items.length ? `Oldest opened ${fmtAgo(appeals.data.items[0]!.createdAt)}` : "No appeals waiting"}
                count={appeals.data?.items.length ?? 0}
                tone={appeals.data?.items.length ? "warn" : "muted"}
                href="/hometrust"
              />
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        {canAudit && (
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>Recent admin activity</CardTitle>
            <CardDescription>From the audit log</CardDescription>
            <CardAction>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/audit">
                  View all <ChevronRightIcon />
                </Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            {s && s.recentActivity.length === 0 ? (
              <EmptyState>No admin actions yet. Disabling an account or taking down a listing will show up here.</EmptyState>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Admin</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Target</TableHead>
                    <TableHead className="text-right">When</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {s?.recentActivity.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <UserAvatar name={actorName(a)} className="size-7" />
                          {actorName(a)}
                        </div>
                      </TableCell>
                      <TableCell>
                        <ActionBadge action={a.action} />
                      </TableCell>
                      <TableCell className="max-w-[260px] truncate text-[13px]">
                        <TargetLink a={a} />
                      </TableCell>
                      <TableCell className="text-right text-[13px] text-muted-foreground">{fmtAgo(a.createdAt)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
        )}

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>Live listings by city</CardTitle>
            <CardDescription>Rent and sale listings open to tenants</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3.5">
            {s?.liveListingsByCity.length === 0 && <EmptyState>No live listings yet.</EmptyState>}
            {s?.liveListingsByCity.map((c) => (
              <div key={c.city}>
                <div className="mb-1.5 flex text-sm">
                  <span>{c.city}</span>
                  <b className="ml-auto font-semibold tabular">{fmtCount(c.count)}</b>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${(c.count / maxCity) * 100}%` }} />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
