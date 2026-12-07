"use client";
import { useState } from "react";
import { MessageSquareIcon } from "lucide-react";
import { PageHeader, PhaseButton, SampleTag, StatCard } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DEMO_DISPUTE_TIMELINE, DEMO_DISPUTES } from "@/lib/demo";
import { cn } from "@/lib/utils";

const OUTCOMES = [
  { v: "owner", l: "Owner keeps ₹42,000" },
  { v: "split", l: "Split", d: "Owner keeps ₹14,000 · tenant gets ₹1,06,000" },
  { v: "tenant", l: "Tenant gets full ₹1,20,000" },
];

export default function DisputesPage() {
  const [sel, setSel] = useState(0);
  const [outcome, setOutcome] = useState("split");
  const d = DEMO_DISPUTES[sel]!;
  return (
    <>
      <PageHeader
        title="Disputes"
        tag={<SampleTag phase={3} />}
        description="Deposit deductions, repair bills over the credit cap and rent charges that owner and tenant can't settle."
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Open" value="7" sub={<span className="font-semibold text-bad-fg">2 past 72-hour target</span>} />
        <StatCard label="Amount in dispute" value="₹1,84,300" sub="Held from deposits and rent" />
        <StatCard label="Median time to resolve" value="2.4 days" sub={<><span className="font-semibold text-primary">−0.6 days</span> vs October</>} />
        <StatCard label="Outcome, last 90 days" value="38% · 41% · 21%" valueClass="text-[22px] mt-2.5" sub="Tenant · Split · Owner" />
      </div>
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card className="gap-0 py-0 shadow-none">
          <div className="border-b p-4">
            <Tabs defaultValue="open">
              <TabsList>
                <TabsTrigger value="open" className="px-3">Open 7</TabsTrigger>
                <TabsTrigger value="waiting" className="px-3">Awaiting party 3</TabsTrigger>
                <TabsTrigger value="resolved" className="px-3">Resolved</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Dispute</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Age</TableHead>
                <TableHead>Assignee</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {DEMO_DISPUTES.map((x, i) => (
                <TableRow key={x.id} className={cn("cursor-pointer", i === sel && "bg-selected hover:bg-selected")} onClick={() => setSel(i)}>
                  <TableCell className="pl-4">
                    <div className="font-semibold">
                      {x.id} · {x.property}
                    </div>
                    <div className="text-[12.5px] text-muted-foreground">{x.parties}</div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={x.tone}>{x.type}</Badge>
                  </TableCell>
                  <TableCell className="text-right tabular">{x.amount}</TableCell>
                  <TableCell>
                    <Badge variant={x.ageTone}>{x.age}</Badge>
                  </TableCell>
                  <TableCell className="text-[13px] text-muted-foreground">{x.assignee ?? "Unassigned"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
        <Card className="gap-0 py-0 shadow-none">
          <div className="flex items-start gap-3 border-b p-5">
            <div>
              <h3 className="font-semibold">
                {d.id} · {d.type}
              </h3>
              <div className="text-[13px] text-muted-foreground">{d.property} · lease ended 26 Nov · deposit ₹1,20,000</div>
            </div>
            <Badge variant="bad" className="ml-auto">
              Day 4 of 3
            </Badge>
          </div>
          <div className="flex flex-col gap-4 p-5">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border p-3">
                <div className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">Owner claims</div>
                <div className="mt-1 text-[22px] font-bold tabular">₹42,000</div>
                <div className="text-[13px] text-muted-foreground">Repaint ₹28,000 · wardrobe ₹14,000</div>
              </div>
              <div className="rounded-xl border p-3">
                <div className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">Tenant accepts</div>
                <div className="mt-1 text-[22px] font-bold tabular">₹8,000</div>
                <div className="text-[13px] text-muted-foreground">Wardrobe hinge only; paint was normal wear</div>
              </div>
            </div>
            <div>
              <div className="mb-2.5 text-xs font-semibold tracking-wider text-muted-foreground uppercase">Evidence and timeline</div>
              <ol className="relative ml-1.5 border-l-2 pl-5">
                {DEMO_DISPUTE_TIMELINE.map((e) => (
                  <li key={e.title} className="relative pb-3.5 last:pb-0">
                    <span
                      className={cn(
                        "absolute top-1 -left-[27px] size-3 rounded-full border-2 bg-card",
                        e.who === "owner" ? "border-primary" : e.who === "tenant" ? "border-chart-2" : "border-muted-foreground",
                      )}
                    />
                    <div className="text-sm">
                      <b className="font-semibold">{e.title}</b> <span className="text-muted-foreground">· {e.when}</span>
                    </div>
                    {e.body && <div className="text-[13px] text-muted-foreground">{e.body}</div>}
                  </li>
                ))}
              </ol>
            </div>
            <div>
              <div className="mb-2.5 text-xs font-semibold tracking-wider text-muted-foreground uppercase">Decision</div>
              <RadioGroup value={outcome} onValueChange={setOutcome} className="gap-2">
                {OUTCOMES.map((o) => (
                  <Label
                    key={o.v}
                    htmlFor={`o-${o.v}`}
                    className={cn("flex items-center gap-2.5 rounded-xl border px-3 py-2.5 font-normal", outcome === o.v && "border-primary bg-selected")}
                  >
                    <RadioGroupItem id={`o-${o.v}`} value={o.v} />
                    <b className="font-semibold">{o.l}</b>
                    {o.d && <span className="ml-auto text-[13px]">{o.d}</span>}
                  </Label>
                ))}
              </RadioGroup>
            </div>
            <div className="flex gap-2">
              <PhaseButton phase={3} variant="outline">
                <MessageSquareIcon /> Message both
              </PhaseButton>
              <PhaseButton phase={3} className="ml-auto">
                Issue decision
              </PhaseButton>
            </div>
            <p className="text-xs text-muted-foreground">Both parties are notified. The outcome updates Deposit return (owner) and Conduct and disputes (tenant) scores.</p>
          </div>
        </Card>
      </div>
    </>
  );
}
