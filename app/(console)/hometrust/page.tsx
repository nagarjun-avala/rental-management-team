"use client";
import { useState } from "react";
import Link from "next/link";
import { Bar, BarChart, Cell, XAxis } from "recharts";
import { ShieldCheckIcon, GaugeIcon, UsersIcon, ActivityIcon, FlagIcon } from "lucide-react";
import { HTS_MODEL, type CategoryModel, type Role, type ScoreAppealDTO } from "@/contracts";
import { EmptyState, ErrorState, LiveTag, PageHeader, StatCard, TableSkeleton } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { RequirePermission, useCan } from "@/lib/auth";
import { fmtAgo, fmtCount } from "@/lib/format";
import { useDecideAppeal, useScoreAppeals, useScoreMovements, useScoreStats } from "@/lib/queries";

const bandColor = (b: number) => (b < 500 ? "var(--chart-4)" : b < 650 ? "var(--chart-3)" : "var(--chart-1)");

function AppealCard({ a }: { a: ScoreAppealDTO }) {
  const canManage = useCan("scores.manage");
  const decide = useDecideAppeal();
  const [note, setNote] = useState("");
  const go = (decision: "UPHOLD" | "REJECT", correction?: "REMOVE" | "CORRECT") => decide.mutate({ id: a.id, decision, correction, note });
  const positive = a.event.outcome >= HTS_MODEL.prior;
  return (
    <div className="rounded-xl border px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        {a.user && <Link href={`/users/${a.user.id}`} className="font-semibold hover:underline">{a.user.name}</Link>}
        {a.user && <span className="text-[12.5px] text-muted-foreground">{a.user.role === "OWNER" ? "Owner" : "Tenant"}</span>}
        <Badge variant="outline">{a.event.categoryLabel}</Badge>
        <span className="ml-auto text-[13px] text-muted-foreground">{a.no} · {fmtAgo(a.createdAt)}</span>
      </div>
      <div className="mt-1 text-[13px]"><span className="text-muted-foreground">Event:</span> {a.event.reason} <span className="text-muted-foreground">({new Date(a.event.occurredAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })})</span></div>
      <div className="mt-1 text-[13px] whitespace-pre-line text-muted-foreground">&ldquo;{a.statement}&rdquo;</div>
      {a.status !== "OPEN" ? (
        <div className="mt-2 text-[13px]"><Badge variant={a.status === "UPHELD" ? "good" : "muted"}>{a.status === "UPHELD" ? "Upheld" : "Rejected"}</Badge> <span className="text-muted-foreground">{a.decidedBy?.name ? `by ${a.decidedBy.name} · ` : ""}{a.decisionNote}</span></div>
      ) : canManage ? (
        <div className="mt-2 flex flex-col gap-2">
          {positive && <p className="text-[12.5px] text-muted-foreground">This event still helps the score (outcome {a.event.outcome}), so removing it would lower it. Correcting it records the best outcome instead.</p>}
          <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Decision note, shown to the user (at least 5 characters)" aria-label={`Decision note for ${a.no}`} />
          <div className="flex gap-1.5">
            <Button variant="outline" size="sm" disabled={decide.isPending || note.trim().length < 5} onClick={() => go("REJECT")}>Reject</Button>
            <Button size="sm" variant={positive ? "outline" : "default"} disabled={decide.isPending || note.trim().length < 5} onClick={() => go("UPHOLD", "REMOVE")}>Uphold: remove event</Button>
            <Button size="sm" variant={positive ? "default" : "outline"} disabled={decide.isPending || note.trim().length < 5} onClick={() => go("UPHOLD", "CORRECT")} title="Count it as the best outcome instead, e.g. paid on time">Uphold: correct to best outcome</Button>
          </div>
          {decide.error && <p className="text-[13px] text-bad-fg">{decide.error.message}</p>}
        </div>
      ) : (
        <p className="mt-2 text-[13px] text-muted-foreground">Trust and safety or a super admin decides appeals.</p>
      )}
    </div>
  );
}

function HomeTrust() {
  const [role, setRole] = useState<Role>("TENANT");
  const [appealTab, setAppealTab] = useState<"OPEN" | "UPHELD" | "REJECTED">("OPEN");
  const stats = useScoreStats();
  const moves = useScoreMovements(30);
  const appeals = useScoreAppeals(appealTab);
  const r = stats.data?.roles.find((x) => x.role === role);
  const data = (r?.buckets ?? []).map((b) => ({ band: String(b.from), users: b.count }));
  const scored = r?.scored ?? 0;
  const share = (n: number) => (scored ? `${Math.round((n / scored) * 100)}%` : "–");
  const bands = r?.bands ?? [];
  const cats = HTS_MODEL.roles[role] as readonly CategoryModel[];
  const noun = role === "TENANT" ? "tenant" : "owner";
  const config = { users: { label: role === "TENANT" ? "Tenants" : "Owners", color: "var(--chart-1)" } } satisfies ChartConfig;
  const roleMoves = (moves.data?.items ?? []).filter((m) => m.user.role === role);

  return (
    <>
      <PageHeader
        title="HomeTrust scores"
        tag={<LiveTag />}
        description={`Scores run from 300 to 900, built from decayed events across 7 categories per role. Model ${HTS_MODEL.version}.`}
        actions={
          <Tabs value={role} onValueChange={(v) => setRole(v as Role)}>
            <TabsList>
              <TabsTrigger value="TENANT" className="px-3">Tenants</TabsTrigger>
              <TabsTrigger value="OWNER" className="px-3">Owners</TabsTrigger>
            </TabsList>
          </Tabs>
        }
      />
      {stats.error && <ErrorState error={stats.error} onRetry={() => stats.refetch()} />}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={`Average ${noun} score`} icon={GaugeIcon} tone="indigo" value={r?.average ?? "–"} sub={r ? `${fmtCount(r.lowConfidence)} still building history` : " "} />
        <StatCard label={`Scored ${noun}s`} icon={UsersIcon} tone="teal" value={fmtCount(scored)} sub={r ? `of ${fmtCount(r.users)} active ${noun}s` : " "} />
        <StatCard label="Score events, 30 days" icon={ActivityIcon} tone="blue" value={fmtCount(stats.data?.events30d ?? 0)} sub={`${stats.data?.seriousEvents90d ?? 0} serious events in 90 days`} />
        <StatCard label="Open appeals" icon={FlagIcon} tone="amber" value={stats.data?.openAppeals ?? "–"} sub="Answer within 7 days" />
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>Score distribution</CardTitle>
            <CardDescription>{role === "TENANT" ? "Tenants" : "Owners"}, by 50-point band</CardDescription>
          </CardHeader>
          <CardContent>
            {scored ? (
              <ChartContainer config={config} className="aspect-auto h-[220px] w-full">
                <BarChart data={data} margin={{ left: 0, right: 0, top: 8 }}>
                  <XAxis dataKey="band" tickLine={false} axisLine={false} />
                  <ChartTooltip content={<ChartTooltipContent labelFormatter={(b) => `${b}–${Number(b) + 49}`} />} />
                  <Bar dataKey="users" radius={3}>
                    {data.map((d) => <Cell key={d.band} fill={bandColor(Number(d.band))} />)}
                  </Bar>
                </BarChart>
              </ChartContainer>
            ) : (
              <EmptyState>No {noun}s scored yet.</EmptyState>
            )}
            <div className="mt-3.5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {bands.map((b) => (
                <div key={b.band} className="rounded-xl border border-l-[3px] px-3 py-2.5" style={{ borderLeftColor: b.band === "Rebuilding" ? "var(--chart-4)" : b.band === "Fair" ? "var(--chart-3)" : "var(--chart-1)" }}>
                  <div className="text-[13px] text-muted-foreground">{b.band}</div>
                  <div className="text-xl font-bold">{share(b.count)}</div>
                  <div className="text-xs text-muted-foreground">{fmtCount(b.count)} {noun}{b.count === 1 ? "" : "s"}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>{role === "TENANT" ? "Tenant" : "Owner"} categories</CardTitle>
            <CardDescription>Weights in model {HTS_MODEL.version} (read-only). Phase 5 categories sit at the neutral 60 until KYC and reviews ship.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-right">Weight</TableHead>
                  <TableHead className="text-right">Data from</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {cats.map((c) => (
                  <TableRow key={c.category}>
                    <TableCell className="text-[13px]">{c.label}</TableCell>
                    <TableCell className="text-right text-[13px] tabular">{Math.round(c.weight * 100)}%</TableCell>
                    <TableCell className="text-right text-[13px]">{c.readyInPhase <= 4 ? <Badge variant="good">Live</Badge> : <Badge variant="muted">Phase {c.readyInPhase}</Badge>}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="mt-3 text-xs text-muted-foreground">
              Half-life {HTS_MODEL.halfLifeMonths} months · prior {HTS_MODEL.prior} with k = {HTS_MODEL.priorK} · blend {HTS_MODEL.blendA}·A + {(1 - HTS_MODEL.blendA).toFixed(1)}·G · serious events up to {HTS_MODEL.seriousCap * 100}% (half-life {HTS_MODEL.seriousHalfLifeMonths} months) · trend ±{HTS_MODEL.trendCap}
            </div>
          </CardContent>
        </Card>
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>Biggest movements</CardTitle>
            <CardDescription>Largest score changes in the last 30 days, and the event that moved them most</CardDescription>
          </CardHeader>
          <CardContent>
            {moves.isLoading ? (
              <TableSkeleton rows={3} />
            ) : roleMoves.length ? (
              <Table>
                <TableBody>
                  {roleMoves.map((m) => (
                    <TableRow key={m.user.id}>
                      <TableCell>
                        <Link href={`/users/${m.user.id}`} className="font-semibold hover:underline">{m.user.name}</Link>
                        <div className="text-[12.5px] text-muted-foreground">{m.topReason ?? "Decay of older events"} · {fmtAgo(m.at)}</div>
                      </TableCell>
                      <TableCell className={`text-right font-semibold whitespace-nowrap tabular ${m.delta > 0 ? "text-primary" : "text-bad-fg"}`}>{m.from} → {m.to}</TableCell>
                      <TableCell className="text-right">
                        <Button asChild variant="outline" size="sm"><Link href={`/users/${m.user.id}#hometrust`}>Events</Link></Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <EmptyState>No {noun} scores moved in the last 30 days.</EmptyState>
            )}
          </CardContent>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>Appeals</CardTitle>
            <CardDescription>Users asking to correct an event. Upholding removes or corrects the event and recalculates the score.</CardDescription>
            <Tabs value={appealTab} onValueChange={(v) => setAppealTab(v as typeof appealTab)} className="mt-2">
              <TabsList>
                <TabsTrigger value="OPEN" className="px-3">Open</TabsTrigger>
                <TabsTrigger value="UPHELD" className="px-3">Upheld</TabsTrigger>
                <TabsTrigger value="REJECTED" className="px-3">Rejected</TabsTrigger>
              </TabsList>
            </Tabs>
          </CardHeader>
          <CardContent className="flex flex-col gap-2.5">
            {appeals.isLoading ? <TableSkeleton rows={2} /> : appeals.data?.items.length ? appeals.data.items.map((a) => <AppealCard key={a.id} a={a} />) : <EmptyState>{appealTab === "OPEN" ? "No open appeals." : "None yet."}</EmptyState>}
          </CardContent>
        </Card>
      </div>
      <div className="flex gap-2.5 rounded-xl bg-muted px-4 py-3 text-[13px] text-muted-foreground">
        <ShieldCheckIcon className="mt-0.5 size-4 shrink-0" />
        <span>
          Fairness check: scores use payment, care, stability, conduct, affordability, verification and ratings only. No age, gender, religion, caste or location inputs. Tenant scores are shown to an owner only when the tenant shares them for an enquiry, or during their lease.
        </span>
      </div>
    </>
  );
}

export default function HomeTrustPage() {
  return (
    <RequirePermission p="scores.read">
      <HomeTrust />
    </RequirePermission>
  );
}
