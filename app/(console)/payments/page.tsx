"use client";
import { useState } from "react";
import Link from "next/link";
import { CheckCircle2Icon, PlayIcon, SearchIcon, TriangleAlertIcon, WalletIcon, ReceiptIcon, ArrowLeftRightIcon } from "lucide-react";
import { toast } from "sonner";
import { billingLabel, PAYMENT_STATUSES, type AdminPaymentRowDTO, type AdminPayoutAccountRowDTO } from "@/contracts";
import { EmptyState, ErrorState, LiveTag, PageHeader, Pager, StatCard, TableSkeleton, type Tone } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { RequirePermission, useCan } from "@/lib/auth";
import { fmtCount, fmtDateTime, inr } from "@/lib/format";
import { useLedger, usePaymentStats, usePayments, usePayoutAccounts, usePayoutAction, useRefund, useRunBilling } from "@/lib/queries";

const TONE: Record<string, Tone> = {
  CAPTURED: "good", CONFIRMED: "good", CREATED: "muted", FAILED: "bad", REFUNDED: "info", PENDING_CONFIRMATION: "warn", REJECTED: "muted",
  PROCESSED: "good", PENDING: "warn", REVERSED: "info", ACTIVE: "good", SUSPENDED: "bad",
};
const ALL = "__all__";

function RefundDialog({ p, onClose }: { p: AdminPaymentRowDTO | null; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const refund = useRefund();
  return (
    <Dialog open={!!p} onOpenChange={(o) => { if (!o) { onClose(); setReason(""); refund.reset(); } }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Refund {p && inr(p.amountPaise)}?</DialogTitle>
          <DialogDescription>
            {p?.transferStatus === "PROCESSED" ? "The transfer to the owner is reversed first, then the tenant is refunded in full. " : "The tenant is refunded in full. "}
            The invoice goes back to unpaid. This is recorded in the audit log.
          </DialogDescription>
        </DialogHeader>
        {p && (
          <div className="rounded-lg bg-muted px-3 py-2 text-[13px]">
            <div className="font-mono font-semibold">{p.gatewayPaymentId}</div>
            <div className="text-muted-foreground">{p.invoiceNumber} · {p.payer.name} → {p.owner.name}</div>
          </div>
        )}
        <div className="grid gap-1.5">
          <Label htmlFor="refund-reason">Reason</Label>
          <Textarea id="refund-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Tenant paid twice; second payment refunded" maxLength={300} />
        </div>
        {refund.error && <p className="text-sm text-bad-fg">{(refund.error as Error).message}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            variant="destructive"
            disabled={reason.trim().length < 3 || refund.isPending}
            onClick={() => refund.mutate({ id: p!.id, reason }, { onSuccess: () => { toast.success("Refunded"); onClose(); setReason(""); } })}
          >
            {refund.isPending ? "Refunding…" : "Refund"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PayoutDialog({ a, mode, onClose }: { a: AdminPayoutAccountRowDTO | null; mode: "activate" | "suspend"; onClose: () => void }) {
  const [value, setValue] = useState("");
  const act = usePayoutAction();
  const close = () => { onClose(); setValue(""); act.reset(); };
  return (
    <Dialog open={!!a} onOpenChange={(o) => !o && close()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{mode === "activate" ? `Link ${a?.owner.name}'s Route account` : `Suspend payouts for ${a?.owner.name}?`}</DialogTitle>
          <DialogDescription>
            {mode === "activate"
              ? `Create the linked account in the Razorpay Dashboard (Route → Accounts → Add Account) for ${a?.beneficiaryName}, A/c ending ${a?.bankAccountLast4}, ${a?.ifsc}. Paste its account id here. Tenants can then pay this owner online.`
              : "Tenants won't be able to pay this owner online until a finance admin links the account again. The owner sees your reason."}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-1.5">
          <Label htmlFor="payout-value">{mode === "activate" ? "Linked account id" : "Reason"}</Label>
          {mode === "activate" ? (
            <Input id="payout-value" value={value} onChange={(e) => setValue(e.target.value.trim())} placeholder="acc_XXXXXXXXXXXXXX" className="font-mono" />
          ) : (
            <Textarea id="payout-value" value={value} onChange={(e) => setValue(e.target.value)} maxLength={300} placeholder="e.g. Bank account name doesn't match KYC" />
          )}
        </div>
        {act.error && <p className="text-sm text-bad-fg">{(act.error as Error).message}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={close}>Cancel</Button>
          <Button
            variant={mode === "suspend" ? "destructive" : "default"}
            disabled={value.length < 3 || act.isPending}
            onClick={() =>
              act.mutate(mode === "activate" ? { id: a!.id, action: "activate", linkedAccountId: value } : { id: a!.id, action: "suspend", reason: value }, {
                onSuccess: () => { toast.success(mode === "activate" ? "Payout account active" : "Payouts suspended"); close(); },
              })
            }
          >
            {mode === "activate" ? "Activate" : "Suspend payouts"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PaymentsTable() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState(ALL);
  const [page, setPage] = useState(1);
  const [refunding, setRefunding] = useState<AdminPaymentRowDTO | null>(null);
  const canManage = useCan("payments.manage");
  const list = usePayments({ q: q || undefined, status: status === ALL ? undefined : status, page });
  return (
    <>
      <div className="flex flex-wrap items-center gap-2 border-b p-4 pt-0">
        <div className="relative min-w-48 flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Payment ID, invoice (INV-000123), UPI ref or name" className="pl-8" />
        </div>
        <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1); }}>
          <SelectTrigger className="w-48" aria-label="Status"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All statuses</SelectItem>
            {PAYMENT_STATUSES.map((s) => <SelectItem key={s} value={s}>{billingLabel(s)}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      {list.isLoading ? (
        <TableSkeleton />
      ) : list.error ? (
        <ErrorState error={list.error} onRetry={() => list.refetch()} />
      ) : !list.data?.items.length ? (
        <EmptyState>No payments match.</EmptyState>
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Payment</TableHead>
                <TableHead>Invoice</TableHead>
                <TableHead>Paid by → owner</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="pr-4" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.data.items.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="pl-4">
                    <div className="font-mono text-[12.5px] font-semibold">{p.gatewayPaymentId ?? (p.reference ? `ref ${p.reference}` : p.id.slice(-10))}</div>
                    <div className="text-[12.5px] text-muted-foreground">{fmtDateTime(p.paidAt ?? p.createdAt)}</div>
                    <div className="text-[12px] text-muted-foreground">
                      {p.method ? billingLabel(p.method) : ""} · {p.channel === "ONLINE" ? "online" : "paid to owner"}
                    </div>
                  </TableCell>
                  <TableCell className="text-[13px]">
                    <div>{p.invoiceNumber}</div>
                    <div className="max-w-40 truncate text-[12px] text-muted-foreground">{p.property.title}</div>
                  </TableCell>
                  <TableCell className="text-[13px]">
                    <Link href={`/users/${p.payer.id}`} className="hover:underline">{p.payer.name}</Link>
                    <span className="text-muted-foreground"> → </span>
                    <Link href={`/users/${p.owner.id}`} className="hover:underline">{p.owner.name}</Link>
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular">
                    {inr(p.amountPaise)}
                    {p.feePaise > 0 && <div className="text-[11.5px] font-normal text-muted-foreground">fee {inr(p.feePaise)}</div>}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col items-start gap-1">
                      <Badge variant={TONE[p.status] ?? "muted"}>{billingLabel(p.status)}</Badge>
                      {p.transferStatus && <span className="text-[11.5px] text-muted-foreground">To owner: {billingLabel(p.transferStatus).toLowerCase()}</span>}
                      {p.failureReason && p.status === "FAILED" && <span className="max-w-40 text-[11.5px] text-bad-fg">{p.failureReason}</span>}
                    </div>
                  </TableCell>
                  <TableCell className="pr-4 text-right">
                    {canManage && p.status === "CAPTURED" && p.channel === "ONLINE" && (
                      <Button variant="outline" size="sm" onClick={() => setRefunding(p)}>Refund</Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pager page={page} pageSize={list.data.pageSize} total={list.data.total} onPage={setPage} noun="payments" />
        </>
      )}
      <RefundDialog p={refunding} onClose={() => setRefunding(null)} />
    </>
  );
}

function PayoutAccountsTable() {
  const list = usePayoutAccounts();
  const canManage = useCan("payments.manage");
  const [target, setTarget] = useState<{ a: AdminPayoutAccountRowDTO; mode: "activate" | "suspend" } | null>(null);
  if (list.isLoading) return <TableSkeleton />;
  if (list.error) return <ErrorState error={list.error} onRetry={() => list.refetch()} />;
  if (!list.data?.items.length) return <EmptyState>No owner has added a payout account yet.</EmptyState>;
  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-4">Owner</TableHead>
            <TableHead>Bank account</TableHead>
            <TableHead>Razorpay linked account</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="pr-4" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {list.data.items.map((a) => (
            <TableRow key={a.id}>
              <TableCell className="pl-4 text-[13px]">
                <Link href={`/users/${a.owner.id}`} className="font-medium hover:underline">{a.owner.name}</Link>
                <div className="text-muted-foreground">{a.owner.email}</div>
              </TableCell>
              <TableCell className="text-[13px]">{a.beneficiaryName}<div className="text-muted-foreground">•••• {a.bankAccountLast4} · {a.ifsc}</div></TableCell>
              <TableCell className="font-mono text-[12.5px]">{a.linkedAccountId ?? "—"}</TableCell>
              <TableCell>
                <Badge variant={TONE[a.status] ?? "muted"}>{a.status === "PENDING" ? "Needs linking" : billingLabel(a.status)}</Badge>
                {a.suspendedReason && <div className="mt-1 max-w-48 text-[11.5px] text-muted-foreground">{a.suspendedReason}</div>}
              </TableCell>
              <TableCell className="pr-4 text-right">
                {canManage && (
                  <div className="flex justify-end gap-2">
                    {a.status !== "ACTIVE" && <Button size="sm" onClick={() => setTarget({ a, mode: "activate" })}>Link account</Button>}
                    {a.status !== "SUSPENDED" && <Button size="sm" variant="outline" onClick={() => setTarget({ a, mode: "suspend" })}>Suspend</Button>}
                  </div>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <PayoutDialog a={target?.a ?? null} mode={target?.mode ?? "activate"} onClose={() => setTarget(null)} />
    </>
  );
}

function LedgerTable() {
  const [account, setAccount] = useState(ALL);
  const [page, setPage] = useState(1);
  const list = useLedger({ account: account === ALL ? undefined : account, page });
  return (
    <>
      <div className="flex items-center gap-2 border-b p-4 pt-0">
        <Select value={account} onValueChange={(v) => { setAccount(v); setPage(1); }}>
          <SelectTrigger className="w-56" aria-label="Account"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All accounts</SelectItem>
            {["TENANT_RECEIVABLE", "OWNER_RENT", "DEPOSIT_HELD", "OWNER_RECEIVED", "GATEWAY_CLEARING", "GATEWAY_FEES"].map((a) => <SelectItem key={a} value={a}>{billingLabel(a)}</SelectItem>)}
          </SelectContent>
        </Select>
        <span className="text-[13px] text-muted-foreground">Debits positive, credits negative. Append-only.</span>
      </div>
      {list.isLoading ? (
        <TableSkeleton />
      ) : !list.data?.items.length ? (
        <EmptyState>No ledger entries yet.</EmptyState>
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">When</TableHead>
                <TableHead>Entry</TableHead>
                <TableHead>Account</TableHead>
                <TableHead className="pr-4 text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.data.items.map((e) => (
                <TableRow key={e.id}>
                  <TableCell className="pl-4 text-[12.5px] text-muted-foreground">{fmtDateTime(e.occurredAt)}</TableCell>
                  <TableCell className="text-[13px]">
                    <div>{e.memo}</div>
                    <div className="text-[12px] text-muted-foreground">{billingLabel(e.kind)} · {e.property} · <span className="font-mono">{e.transactionId.slice(-8)}</span></div>
                  </TableCell>
                  <TableCell className="text-[13px]">{billingLabel(e.account)}</TableCell>
                  <TableCell className={`pr-4 text-right font-semibold tabular ${e.amountPaise < 0 ? "text-muted-foreground" : ""}`}>{e.amountPaise < 0 ? `−${inr(-e.amountPaise)}` : inr(e.amountPaise)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pager page={page} pageSize={list.data.pageSize} total={list.data.total} onPage={setPage} noun="entries" />
        </>
      )}
    </>
  );
}

function Payments() {
  const stats = usePaymentStats();
  const canManage = useCan("payments.manage");
  const run = useRunBilling();
  const [tab, setTab] = useState("payments");
  const s = stats.data;
  const month = s ? new Date(`${s.month}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "long", timeZone: "UTC" }) : "";
  const allOk = s?.checks.every((c) => c.ok);

  return (
    <>
      <PageHeader
        title="Payments and ledger"
        tag={<LiveTag />}
        description={s ? `Rent paid online through Razorpay Route${s.gateway === "MOCK" ? " (mock gateway on this server)" : ""} and paid to owners directly, with the double-entry ledger behind it.` : " "}
        actions={
          canManage && (
            <Button
              variant="outline"
              disabled={run.isPending}
              onClick={() => run.mutate(undefined, { onSuccess: (r) => toast.success(`Billing run: ${r.invoicesCreated} invoices, ${r.lateFeesPosted} late fees, ${r.leasesEnded} leases ended`) })}
            >
              <PlayIcon /> {run.isPending ? "Running…" : "Run billing now"}
            </Button>
          )
        }
      />
      {stats.error ? (
        <ErrorState error={stats.error} onRetry={() => stats.refetch()} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label={`Collected, ${month}`} icon={WalletIcon} tone="teal" value={s ? inr(s.collectedPaise) : "—"} sub={s ? `${inr(s.onlinePaise)} online · ${inr(s.offlinePaise)} paid to owners` : ""} />
          <StatCard label="Due, not yet paid" icon={ReceiptIcon} tone="blue" value={s ? inr(s.duePaise) : "—"} sub={s ? `${fmtCount(s.paidInvoicesThisMonth)} of ${fmtCount(s.invoicesThisMonth)} ${month} rent invoices paid` : ""} />
          <StatCard label="Overdue" icon={TriangleAlertIcon} tone="pink" value={s ? inr(s.overduePaise) : "—"} valueClass={s?.overduePaise ? "text-bad-fg" : undefined} sub={s ? `${fmtCount(s.overdueCount)} ${s.overdueCount === 1 ? "invoice" : "invoices"} · ${fmtCount(s.pendingConfirmationCount)} awaiting owner confirmation` : ""} />
          <StatCard
            label="Transfers to owners" icon={ArrowLeftRightIcon} tone="indigo"
            value={s ? (s.transfersFailed ? `${s.transfersFailed} failed` : s.transfersPending ? `${s.transfersPending} pending` : "All settled") : "—"}
            valueClass={s?.transfersFailed ? "text-bad-fg" : undefined}
            sub={s ? `${fmtCount(s.payoutAccountsPending)} payout ${s.payoutAccountsPending === 1 ? "account needs" : "accounts need"} linking · ${fmtCount(s.failedThisMonth)} failed checkouts` : ""}
          />
        </div>
      )}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <Card className="gap-0 py-0 shadow-none">
          <div className="p-4">
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList>
                <TabsTrigger value="payments" className="px-3">Payments</TabsTrigger>
                <TabsTrigger value="payouts" className="px-3">
                  Payout accounts{s?.payoutAccountsPending ? <Badge variant="warn" className="ml-1.5 px-1.5">{s.payoutAccountsPending}</Badge> : null}
                </TabsTrigger>
                <TabsTrigger value="ledger" className="px-3">Ledger</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
          {tab === "payments" && <PaymentsTable />}
          {tab === "payouts" && <PayoutAccountsTable />}
          {tab === "ledger" && <LedgerTable />}
        </Card>
        <div className="flex flex-col gap-5">
          <Card className="shadow-none">
            <CardHeader>
              <CardTitle>Ledger checks</CardTitle>
              <CardDescription>Payments and invoices vs the ledger, live</CardDescription>
              <CardAction>{s && <Badge variant={allOk ? "good" : "bad"}>{allOk ? "All good" : "Mismatch"}</Badge>}</CardAction>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {s?.checks.map((c) => (
                <div key={c.name} className="flex items-start gap-2.5 text-[13.5px]">
                  {c.ok ? <CheckCircle2Icon className="mt-0.5 size-4 shrink-0 text-primary" /> : <TriangleAlertIcon className="mt-0.5 size-4 shrink-0 text-bad-fg" />}
                  <div>
                    <div className="font-medium">{c.name}</div>
                    {!c.ok && <div className="text-[12.5px] text-muted-foreground">{c.detail}</div>}
                  </div>
                </div>
              ))}
              <Separator />
              <p className="text-[12.5px] text-muted-foreground">
                Gateway settlement reports aren&apos;t imported yet, so this checks HomeLedger&apos;s own records. Last billing run: {s?.lastBillingRunAt ? fmtDateTime(s.lastBillingRunAt) : "not since the server started"}.
              </p>
            </CardContent>
          </Card>
          <Card className="shadow-none">
            <CardHeader>
              <CardTitle>Ledger accounts</CardTitle>
              <CardDescription>Balances today (debits positive)</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableBody>
                  {s?.accounts.map((a) => (
                    <TableRow key={a.account}>
                      <TableCell className="text-[13px]">{billingLabel(a.account)}</TableCell>
                      <TableCell className="text-right text-[13px] font-semibold tabular">{a.balancePaise < 0 ? `−${inr(-a.balancePaise)}` : inr(a.balancePaise)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}

export default function PaymentsPage() {
  return (
    <RequirePermission p="payments.read">
      <Payments />
    </RequirePermission>
  );
}
