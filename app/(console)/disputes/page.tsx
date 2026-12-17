"use client";
/**
 * Phase 3 disputes: repair bills, deposit deductions, tickets and rent charges that owner and tenant
 * couldn't settle. Admins with disputes.manage assign, message both parties and issue the decision.
 * Repair and deposit decisions move money (rent credit / deposit refund); ticket and rent-charge
 * decisions are recorded only.
 */
import { useState } from "react";
import Link from "next/link";
import { FileTextIcon, SendIcon, ScaleIcon, UserCheckIcon, WalletIcon, CircleCheckIcon } from "lucide-react";
import { formatINR, maintenanceLabel, type AdminDisputeDetailDTO, type DisputeOutcome } from "@/contracts";
import { EmptyState, ErrorState, LiveTag, PageHeader, Pager, StatCard, TableSkeleton } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { RequirePermission, useAuth, useCan } from "@/lib/auth";
import { fmtAgo, fmtDate, fmtDateTime } from "@/lib/format";
import { useDispute, useDisputeAction, useDisputes, useLateTickets, type DisputeFilters } from "@/lib/queries";
import { cn } from "@/lib/utils";

type Tone = "good" | "warn" | "bad" | "info" | "muted";
const KIND_TONE: Record<string, Tone> = { REPAIR_EXPENSE: "info", DEPOSIT_DEDUCTION: "warn", TICKET: "muted", RENT_CHARGE: "muted" };
const STATUS_TONE: Record<string, Tone> = { OPEN: "bad", UNDER_REVIEW: "warn", RESOLVED: "good", WITHDRAWN: "muted" };
/** Target for a first decision, in hours (PHASES.md 3.6). */
const TARGET_HOURS = 72;

const TABS: { v: string; l: string; f: DisputeFilters }[] = [
  { v: "open", l: "Open", f: { open: "true" } },
  { v: "unassigned", l: "Unassigned", f: { open: "true", assignee: "none" } },
  { v: "mine", l: "Mine", f: { open: "true", assignee: "me" } },
  { v: "closed", l: "Closed", f: { open: "false" } },
];

function AgeBadge({ createdAt }: { createdAt: string }) {
  const [now] = useState(() => Date.now());
  const h = (now - new Date(createdAt).getTime()) / 3_600_000;
  return <Badge variant={h > TARGET_HOURS ? "bad" : "muted"}>{h < 24 ? `${Math.max(1, Math.round(h))}h` : `${Math.floor(h / 24)}d`}</Badge>;
}

/** What each outcome means for this kind of dispute, in words and amounts. */
function outcomeText(d: AdminDisputeDetailDTO, o: DisputeOutcome): { l: string; d?: string } {
  if (d.kind === "REPAIR_EXPENSE" && d.expense) {
    const e = d.expense;
    if (o === "TENANT") return { l: `Tenant gets full ${formatINR(e.amountPaise)}`, d: "as rent credit" };
    if (o === "OWNER") return { l: e.approvedPaise ? `Keep owner's ${formatINR(e.approvedPaise)}` : "Owner pays nothing", d: "no extra credit" };
    return { l: "Split", d: `tenant's total credit, ${formatINR(e.approvedPaise)} to ${formatINR(e.amountPaise)}` };
  }
  if (d.kind === "DEPOSIT_DEDUCTION" && d.deposit) {
    const s = d.deposit;
    const claimed = s.deductions.reduce((n, x) => n + x.amountPaise, 0);
    if (o === "OWNER") return { l: `Owner keeps ${formatINR(claimed)}`, d: `refund ${formatINR(Math.max(0, s.depositPaise - claimed + s.creditsPaise))}` };
    if (o === "TENANT") return { l: `Tenant gets full ${formatINR(s.depositPaise + s.creditsPaise)}`, d: "no deductions" };
    return { l: "Split", d: `deductions the owner keeps, up to ${formatINR(claimed)}` };
  }
  return { l: o === "OWNER" ? "Owner's side" : o === "TENANT" ? "Tenant's side" : "Split", d: "recorded only, no money moves" };
}

function Evidence({ d }: { d: AdminDisputeDetailDTO }) {
  const box = "rounded-xl border p-3";
  const cap = "text-[11px] font-semibold tracking-wider text-muted-foreground uppercase";
  if (d.expense) {
    const e = d.expense;
    return (
      <div className="grid gap-3 sm:grid-cols-[140px_1fr]">
        <a href={e.billUrl} target="_blank" rel="noreferrer" className="flex h-[110px] items-center justify-center overflow-hidden rounded-xl bg-muted text-[13px] text-muted-foreground">
          {e.billContentType === "application/pdf" ? <span className="flex flex-col items-center gap-1"><FileTextIcon className="size-5" />Open PDF</span> : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={e.billUrl} alt="Repair bill" className="size-full object-cover" />
          )}
        </a>
        <div className="grid grid-cols-2 gap-3">
          <div className={box}><div className={cap}>Tenant paid</div><div className="mt-1 text-[22px] font-bold tabular">{formatINR(e.amountPaise)}</div><div className="text-[13px] text-muted-foreground">{e.description} · {fmtDate(e.paidOn)}</div></div>
          <div className={box}><div className={cap}>{d.status === "RESOLVED" ? "Credited after decision" : "Owner approved"}</div><div className="mt-1 text-[22px] font-bold tabular">{formatINR(e.approvedPaise)}</div><div className="text-[13px] text-muted-foreground">{d.status === "RESOLVED" ? `Owner's note: ${e.reviewNote || "none"}` : e.reviewNote || "No note"}</div></div>
          <div className="col-span-2 text-[13px] text-muted-foreground">
            {e.number}{e.ticketNumber ? ` · for ticket ${e.ticketNumber}` : " · no ticket raised first"}{e.vendorName ? ` · paid to ${e.vendorName}` : ""} · credit limit {d.lease.repairCreditCapBps / 100}% of {formatINR(d.lease.rentPaise)} rent
          </div>
        </div>
      </div>
    );
  }
  if (d.deposit) {
    const s = d.deposit;
    return (
      <div className={cn(box, "flex flex-col gap-1.5 text-sm")}>
        <div className="flex justify-between"><span className="text-muted-foreground">Deposit held</span><b className="tabular">{formatINR(s.depositPaise)}</b></div>
        {s.deductions.map((x, n) => (
          <div key={n} className="flex justify-between gap-3"><span>{maintenanceLabel(x.category)}: {x.label}{x.note ? <span className="text-muted-foreground"> · {x.note}</span> : null}</span><span className="text-bad-fg tabular">−{formatINR(x.amountPaise)}</span></div>
        ))}
        {s.creditsPaise > 0 && <div className="flex justify-between"><span className="text-muted-foreground">Unused repair credit owed</span><span className="tabular">+{formatINR(s.creditsPaise)}</span></div>}
        <div className="text-[13px] text-muted-foreground">Lease {fmtDate(d.lease.startDate)} – {fmtDate(d.lease.endDate)} · refund due {fmtDate(s.dueBy)}. Check both inspections on the lease before deciding.</div>
      </div>
    );
  }
  if (d.ticket) {
    const t = d.ticket;
    return (
      <div className={cn(box, "text-sm")}>
        <div className="font-semibold">{t.number} · {t.title}</div>
        <div className="text-[13px] text-muted-foreground">{maintenanceLabel(t.urgency)} · {maintenanceLabel(t.status)} · raised {fmtDateTime(t.createdAt)}{t.ackBreached ? " · reply was late" : ""}{t.resolveBreached ? " · fix was late" : ""}</div>
        {t.description && <p className="mt-1.5">{t.description}</p>}
      </div>
    );
  }
  return <div className="text-[13px] text-muted-foreground">{d.subjectLabel}</div>;
}

function Detail({ id, admins }: { id: string; admins: { id: string; name: string }[] }) {
  const { admin } = useAuth();
  const canManage = useCan("disputes.manage");
  const q = useDispute(id);
  const act = useDisputeAction();
  const [outcome, setOutcome] = useState<DisputeOutcome | "">("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState("");
  if (q.isLoading) return <Card className="p-5 shadow-none"><TableSkeleton rows={4} /></Card>;
  if (q.error) return <Card className="p-5 shadow-none"><ErrorState error={q.error} onRetry={() => q.refetch()} /></Card>;
  const d = q.data!;
  const open = d.status === "OPEN" || d.status === "UNDER_REVIEW";
  return (
    <Card className="gap-0 py-0 shadow-none">
      <div className="flex items-start gap-3 border-b p-5">
        <div className="min-w-0">
          <h3 className="font-semibold">{d.number} · {maintenanceLabel(d.kind)}</h3>
          <div className="text-[13px] text-muted-foreground">
            {d.property.title} · <Link href={`/users/${d.raisedBy.id}`} className="hover:underline">{d.raisedBy.name}</Link> ({d.raisedBy.role.toLowerCase()}) against{" "}
            <Link href={`/users/${d.against.id}`} className="hover:underline">{d.against.name}</Link> ({d.against.role.toLowerCase()})
          </div>
        </div>
        <Badge variant={STATUS_TONE[d.status] ?? "muted"} className="ml-auto">{maintenanceLabel(d.status)}</Badge>
      </div>
      <div className="flex flex-col gap-4 p-5">
        <div>
          <div className="mb-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">What was disputed</div>
          <Evidence d={d} />
        </div>
        <div>
          <div className="mb-2.5 text-xs font-semibold tracking-wider text-muted-foreground uppercase">Timeline</div>
          <ol className="relative ml-1.5 border-l-2 pl-5">
            {d.events.map((e) => (
              <li key={e.id} className="relative pb-3.5 last:pb-0">
                <span className={cn("absolute top-1 -left-[27px] size-3 rounded-full border-2 bg-card", e.actorType === "ADMIN" ? "border-primary" : e.actorType === "SYSTEM" ? "border-muted-foreground" : "border-chart-2")} />
                <div className="text-sm"><b className="font-semibold">{e.actorName}</b> <span className="text-muted-foreground">· {fmtDateTime(e.createdAt)}</span></div>
                <div className="text-[13px] whitespace-pre-line text-muted-foreground">{e.body}</div>
                {e.attachments.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-2">{e.attachments.map((a, n) => <a key={a.key} href={a.url} target="_blank" rel="noreferrer" className="text-[13px] text-primary hover:underline">Attachment {n + 1}</a>)}</div>
                )}
              </li>
            ))}
          </ol>
        </div>

        {!open && d.outcome && (
          <div className="rounded-xl border border-primary/40 bg-selected p-3 text-sm">
            <b>Decided {fmtDate(d.resolvedAt)}: {outcomeText(d, d.outcome).l}</b>
            {d.outcomeAmountPaise != null && d.outcome === "SPLIT" && <> · {formatINR(d.outcomeAmountPaise)}</>}
            {d.outcomeNote && <p className="mt-1 text-muted-foreground">{d.outcomeNote}</p>}
          </div>
        )}

        {open && canManage && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-muted-foreground">Assigned to</span>
              <Select value={d.assignedAdmin?.id ?? "none"} onValueChange={(v) => act.mutate({ id: d.id, action: "assign", body: { adminId: v === "none" ? null : v } })}>
                <SelectTrigger className="w-52" aria-label="Assignee"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Nobody</SelectItem>
                  {admins.map((a) => <SelectItem key={a.id} value={a.id}>{a.id === admin?.id ? `${a.name} (me)` : a.name}</SelectItem>)}
                </SelectContent>
              </Select>
              {d.assignedAdmin?.id !== admin?.id && admin && <Button size="sm" variant="ghost" disabled={act.isPending} onClick={() => act.mutate({ id: d.id, action: "assign", body: { adminId: admin.id } })}>Assign to me</Button>}
            </div>
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); act.mutate({ id: d.id, action: "events", body: { body: msg } }, { onSuccess: () => setMsg("") }); }}>
              <Input value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Message both parties, e.g. ask for a photo or quote" required maxLength={2000} />
              <Button type="submit" variant="outline" disabled={act.isPending || !msg.trim()}><SendIcon /> Send</Button>
            </form>
            <form
              className="flex flex-col gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (!outcome) return;
                act.mutate({ id: d.id, action: "resolve", body: { outcome, note, ...(outcome === "SPLIT" ? { amountPaise: Math.round(Number(amount) * 100) } : {}) } });
              }}
            >
              <div className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Decision</div>
              <RadioGroup value={outcome} onValueChange={(v) => setOutcome(v as DisputeOutcome)} className="gap-2">
                {(["OWNER", "SPLIT", "TENANT"] as const).map((o) => {
                  const t = outcomeText(d, o);
                  return (
                    <Label key={o} htmlFor={`o-${o}`} className={cn("flex items-center gap-2.5 rounded-xl border px-3 py-2.5 font-normal", outcome === o && "border-primary bg-selected")}>
                      <RadioGroupItem id={`o-${o}`} value={o} />
                      <b className="font-semibold">{t.l}</b>
                      {t.d && <span className="ml-auto text-right text-[13px] text-muted-foreground">{t.d}</span>}
                    </Label>
                  );
                })}
              </RadioGroup>
              {outcome === "SPLIT" && (d.kind === "REPAIR_EXPENSE" || d.kind === "DEPOSIT_DEDUCTION") && (
                <div className="flex items-center gap-2">
                  <Label htmlFor="split" className="shrink-0">{d.kind === "REPAIR_EXPENSE" ? "Tenant's total credit (₹)" : "Owner keeps (₹)"}</Label>
                  <Input id="split" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} required className="w-40" />
                </div>
              )}
              <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Reason for the decision (both parties see this)" required minLength={10} maxLength={2000} />
              <Button type="submit" className="self-end" disabled={act.isPending || !outcome}>Issue decision</Button>
            </form>
            <p className="text-xs text-muted-foreground">
              Both parties are notified. {d.kind === "REPAIR_EXPENSE" ? "Extra credit comes off the tenant's next rent invoices." : d.kind === "DEPOSIT_DEDUCTION" ? "The settlement is agreed at the decided amount and the owner records the refund." : "This decision is recorded; no money moves."}
            </p>
          </>
        )}
        {act.error != null && <ErrorState error={act.error} />}
      </div>
    </Card>
  );
}

function LateTickets() {
  const q = useLateTickets();
  return (
    <Card id="tickets" className="scroll-mt-20 gap-0 py-0 shadow-none">
      <div className="border-b p-4">
        <h3 className="font-semibold">Tickets past their response time</h3>
        <p className="text-[13px] text-muted-foreground">Owners who replied or fixed late. These feed the Maintenance response score in Phase 4.</p>
      </div>
      {q.isLoading ? <TableSkeleton rows={3} /> : q.error ? <div className="p-4"><ErrorState error={q.error} /></div> : !q.data?.items.length ? (
        <div className="p-4"><EmptyState>No late tickets.</EmptyState></div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-4">Ticket</TableHead>
              <TableHead>Owner</TableHead>
              <TableHead>Urgency</TableHead>
              <TableHead>Missed</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {q.data.items.map((t) => (
              <TableRow key={t.id}>
                <TableCell className="pl-4"><div className="font-semibold">{t.number} · {t.title}</div><div className="text-[12.5px] text-muted-foreground">{t.property} · tenant {t.tenant.name} · {fmtAgo(t.createdAt)}</div></TableCell>
                <TableCell><Link href={`/users/${t.owner.id}`} className="hover:underline">{t.owner.name}</Link></TableCell>
                <TableCell><Badge variant={t.urgency === "URGENT" ? "bad" : t.urgency === "HIGH" ? "warn" : "muted"}>{maintenanceLabel(t.urgency)}</Badge></TableCell>
                <TableCell className="text-[13px]">{[t.ackBreached && "Reply", t.resolveBreached && "Fix"].filter(Boolean).join(", ") || "Running late"}</TableCell>
                <TableCell className="text-[13px] text-muted-foreground">{maintenanceLabel(t.status)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Card>
  );
}

function DisputesView() {
  const [tab, setTab] = useState("open");
  const [page, setPage] = useState(1);
  const [sel, setSel] = useState<string | null>(null);
  const f = { ...TABS.find((t) => t.v === tab)!.f, page };
  const q = useDisputes(f);
  const c = q.data?.counts;
  const items = q.data?.items ?? [];
  const selected = sel ?? items[0]?.id ?? null;
  return (
    <>
      <PageHeader title="Disputes" tag={<LiveTag />} description="Repair bills, deposit deductions, tickets and rent charges that owner and tenant couldn't settle. Aim to decide within 72 hours." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Open" icon={ScaleIcon} tone="pink" value={c?.open ?? "–"} sub={c ? `${c.unassigned} not assigned` : undefined} />
        <StatCard label="Assigned to me" icon={UserCheckIcon} tone="indigo" value={c?.mine ?? "–"} />
        <StatCard label="Amount in dispute" icon={WalletIcon} tone="orange" value={c ? formatINR(c.moneyInDisputePaise) : "–"} sub="Repair bills and deposit deductions" />
        <StatCard label="Decided, last 30 days" icon={CircleCheckIcon} tone="teal" value={c?.resolvedLast30Days ?? "–"} />
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Card className="gap-0 py-0 shadow-none">
          <div className="border-b p-4">
            <Tabs value={tab} onValueChange={(v) => { setTab(v); setPage(1); setSel(null); }}>
              <TabsList>{TABS.map((t) => <TabsTrigger key={t.v} value={t.v} className="px-3">{t.l}</TabsTrigger>)}</TabsList>
            </Tabs>
          </div>
          {q.isLoading ? <TableSkeleton /> : q.error ? <div className="p-4"><ErrorState error={q.error} onRetry={() => q.refetch()} /></div> : !items.length ? (
            <div className="p-4"><EmptyState>{tab === "closed" ? "No closed disputes yet." : "Nothing here. Owners and tenants haven't escalated anything."}</EmptyState></div>
          ) : (
            <>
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
                  {items.map((x) => (
                    <TableRow key={x.id} className={cn("cursor-pointer", x.id === selected && "bg-selected hover:bg-selected")} onClick={() => setSel(x.id)}>
                      <TableCell className="pl-4">
                        <div className="font-semibold">{x.number} · {x.property.title}</div>
                        <div className="text-[12.5px] text-muted-foreground">{x.raisedBy.name} vs {x.against.name} · {x.subjectLabel}</div>
                      </TableCell>
                      <TableCell><Badge variant={KIND_TONE[x.kind] ?? "muted"}>{maintenanceLabel(x.kind)}</Badge></TableCell>
                      <TableCell className="text-right tabular">{x.amountPaise != null ? formatINR(x.amountPaise) : "—"}</TableCell>
                      <TableCell>{x.status === "RESOLVED" || x.status === "WITHDRAWN" ? <Badge variant={STATUS_TONE[x.status]}>{maintenanceLabel(x.status)}</Badge> : <AgeBadge createdAt={x.createdAt} />}</TableCell>
                      <TableCell className="text-[13px] text-muted-foreground">{x.assignedAdmin?.name ?? "Unassigned"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <div className="border-t p-3"><Pager page={page} pageSize={q.data!.pageSize} total={q.data!.total} onPage={setPage} noun="disputes" /></div>
            </>
          )}
        </Card>
        {selected ? <Detail key={selected} id={selected} admins={q.data?.admins ?? []} /> : <Card className="p-5 shadow-none"><EmptyState>Pick a dispute to see its evidence.</EmptyState></Card>}
      </div>
      <LateTickets />
    </>
  );
}

export default function DisputesPage() {
  return (
    <RequirePermission p="disputes.read">
      <DisputesView />
    </RequirePermission>
  );
}
