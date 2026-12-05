"use client";
import { DownloadIcon, SearchIcon } from "lucide-react";
import { PageHeader, PhaseButton, SampleTag, StatCard } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DEMO_LEDGER, DEMO_PAYMENT_KPIS, DEMO_PAYMENTS, DEMO_RECON } from "@/lib/demo";

export default function PaymentsPage() {
  return (
    <>
      <PageHeader
        title="Payments and ledger"
        tag={<SampleTag phase={2} />}
        description="Rent collected online, payouts to owners and the double-entry ledger behind them."
        actions={
          <PhaseButton phase={2} variant="outline">
            <DownloadIcon /> Export
          </PhaseButton>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {DEMO_PAYMENT_KPIS.map((k) => (
          <StatCard key={k.label} label={k.label} value={k.value} sub={k.sub} valueClass={k.bad ? "text-bad-fg" : undefined} />
        ))}
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <Card className="gap-0 py-0 shadow-none">
          <div className="flex flex-wrap items-center gap-2 border-b p-4">
            <Tabs defaultValue="payments">
              <TabsList>
                <TabsTrigger value="payments" className="px-3">Payments</TabsTrigger>
                <TabsTrigger value="payouts" className="px-3">Payouts</TabsTrigger>
                <TabsTrigger value="refunds" className="px-3">Refunds</TabsTrigger>
                <TabsTrigger value="ledger" className="px-3">Ledger</TabsTrigger>
              </TabsList>
            </Tabs>
            <div className="relative min-w-48 flex-1">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Payment ID, invoice or name" className="pl-8" />
            </div>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Payment</TableHead>
                <TableHead>Invoice</TableHead>
                <TableHead>Paid by</TableHead>
                <TableHead>Method</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {DEMO_PAYMENTS.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="pl-4">
                    <div className="font-mono text-[12.5px] font-semibold">{p.id}</div>
                    <div className="text-[12.5px] text-muted-foreground">{p.when}</div>
                  </TableCell>
                  <TableCell className="text-[13px]">{p.invoice}</TableCell>
                  <TableCell className="text-[13px]">{p.payer}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{p.method}</Badge>
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular">{p.amount}</TableCell>
                  <TableCell>
                    <Badge variant={p.tone}>{p.status}</Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
        <div className="flex flex-col gap-5">
          <Card className="shadow-none">
            <CardHeader>
              <CardTitle>Reconciliation</CardTitle>
              <CardDescription>Gateway settlement vs ledger, 3 Dec</CardDescription>
              <CardAction>
                <Badge variant="warn">2 mismatches</Badge>
              </CardAction>
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-[1fr_auto] gap-y-2 text-[13.5px]">
                {DEMO_RECON.rows.map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="text-muted-foreground">{k}</dt>
                    <dd className="font-medium tabular">{v}</dd>
                  </div>
                ))}
                <dt className="font-semibold">Difference</dt>
                <dd className="font-semibold text-bad-fg tabular">{DEMO_RECON.difference}</dd>
              </dl>
              <Separator className="my-4" />
              {DEMO_RECON.mismatches.map(([id, why, amt]) => (
                <div key={id} className="flex items-center gap-2 py-1.5 text-[13px]">
                  <span className="font-mono text-xs">{id}</span>
                  <span className="text-muted-foreground">{why}</span>
                  <b className="ml-auto tabular">{amt}</b>
                </div>
              ))}
            </CardContent>
          </Card>
          <Card className="shadow-none">
            <CardHeader>
              <CardTitle>Ledger accounts</CardTitle>
              <CardDescription>Balances today</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableBody>
                  {DEMO_LEDGER.map(([k, v]) => (
                    <TableRow key={k}>
                      <TableCell className="text-[13px]">{k}</TableCell>
                      <TableCell className="text-right text-[13px] font-semibold tabular">{v}</TableCell>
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
