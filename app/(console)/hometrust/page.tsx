"use client";
import { Bar, BarChart, Cell, XAxis } from "recharts";
import { ShieldCheckIcon } from "lucide-react";
import { PageHeader, PhaseButton, SampleTag, StatCard } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DEMO_APPEALS, DEMO_MOVEMENTS, DEMO_SCORE_DIST, DEMO_TENANT_SCORE } from "@/lib/demo";

const config = { users: { label: "Tenants", color: "var(--chart-1)" } } satisfies ChartConfig;
const bandColor = (b: number) => (b < 550 ? "var(--chart-4)" : b < 650 ? "var(--chart-3)" : "var(--chart-1)");
const AVG = [86, 81, 72, 89, 70, 77, 83];

export default function HomeTrustPage() {
  const data = DEMO_SCORE_DIST.map(([band, users]) => ({ band: String(band), users }));
  return (
    <>
      <PageHeader
        title="HomeTrust scores"
        tag={<SampleTag phase={4} />}
        description="Scores run from 300 to 900, built from decayed events across 7 categories per role."
        actions={
          <Tabs defaultValue="tenants">
            <TabsList>
              <TabsTrigger value="tenants" className="px-3">Tenants</TabsTrigger>
              <TabsTrigger value="owners" className="px-3">Owners</TabsTrigger>
            </TabsList>
          </Tabs>
        }
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Median tenant score" value="708" sub={<><span className="font-semibold text-primary">+4</span> in 30 days</>} />
        <StatCard label="Scored tenants" value="7,182" sub="2,178 too new to score" />
        <StatCard label="Score events, 7 days" value="14,906" sub="Payments 71% · tickets 18% · ratings 11%" />
        <StatCard label="Open appeals" value="5" sub="Answer within 7 days" />
      </div>
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>Score distribution</CardTitle>
            <CardDescription>Tenants, by 50-point band</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={config} className="aspect-auto h-[220px] w-full">
              <BarChart data={data} margin={{ left: 0, right: 0, top: 8 }}>
                <XAxis dataKey="band" tickLine={false} axisLine={false} />
                <ChartTooltip content={<ChartTooltipContent labelFormatter={(b) => `${b}–${Number(b) + 49}`} />} />
                <Bar dataKey="users" radius={3}>
                  {data.map((d) => (
                    <Cell key={d.band} fill={bandColor(Number(d.band))} />
                  ))}
                </Bar>
              </BarChart>
            </ChartContainer>
            <div className="mt-3.5 grid grid-cols-3 gap-3">
              {[
                ["Under 550", "9%", "Owners see a caution note", "var(--chart-4)"],
                ["550 to 649", "22%", "Deposit may be higher", "var(--chart-3)"],
                ["650 and up", "69%", "Eligible for rent credit", "var(--chart-1)"],
              ].map(([a, b, c, col]) => (
                <div key={a} className="rounded-xl border border-l-[3px] px-3 py-2.5" style={{ borderLeftColor: col }}>
                  <div className="text-[13px] text-muted-foreground">{a}</div>
                  <div className="text-xl font-bold">{b}</div>
                  <div className="text-xs text-muted-foreground">{c}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>Tenant categories</CardTitle>
            <CardDescription>Weight in the score and platform average</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-right">Weight</TableHead>
                  <TableHead className="text-right">Average</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {DEMO_TENANT_SCORE.categories.map((c, i) => (
                  <TableRow key={c.name}>
                    <TableCell className="text-[13px]">{c.name}</TableCell>
                    <TableCell className="text-right text-[13px] tabular">{c.weight}</TableCell>
                    <TableCell className="w-40">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                          <div className="h-full rounded-full bg-primary" style={{ width: `${AVG[i]}%` }} />
                        </div>
                        <b className="w-6 text-right text-[13px] tabular">{AVG[i]}</b>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>Unusual movements</CardTitle>
            <CardDescription>Changes over 60 points in 7 days, flagged for review</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableBody>
                {DEMO_MOVEMENTS.map((m) => (
                  <TableRow key={m.name}>
                    <TableCell>
                      <div className="font-semibold">{m.name}</div>
                      <div className="text-[12.5px] text-muted-foreground">
                        {m.role} · {m.why}
                      </div>
                    </TableCell>
                    <TableCell className={`text-right font-semibold tabular ${m.up ? "text-primary" : "text-bad-fg"}`}>{m.change}</TableCell>
                    <TableCell className="text-right">
                      <PhaseButton phase={4} variant="outline" size="sm">
                        Events
                      </PhaseButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>Appeals</CardTitle>
            <CardDescription>Users asking to correct an event</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2.5">
            {DEMO_APPEALS.map((a) => (
              <div key={a.name} className="rounded-xl border px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <b className="font-semibold">{a.name}</b>
                  <Badge variant="outline">{a.category}</Badge>
                  <span className="ml-auto text-[13px] text-muted-foreground">{a.age}</span>
                </div>
                <div className="mt-1 text-[13px] text-muted-foreground">{a.text}</div>
                <div className="mt-2 flex gap-1.5">
                  <PhaseButton phase={4} variant="outline" size="sm">
                    Reject
                  </PhaseButton>
                  <PhaseButton phase={4} size="sm">
                    Remove event
                  </PhaseButton>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
      <div className="flex gap-2.5 rounded-xl bg-muted px-4 py-3 text-[13px] text-muted-foreground">
        <ShieldCheckIcon className="mt-0.5 size-4 shrink-0" />
        <span>
          Fairness check: scores use payment, care, stability, conduct, affordability, verification and ratings only. No age, gender, religion or caste inputs.
        </span>
      </div>
    </>
  );
}
