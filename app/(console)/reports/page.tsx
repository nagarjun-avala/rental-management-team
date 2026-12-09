"use client";
import { useState } from "react";
import { Building2Icon, DownloadIcon, GaugeIcon, IdCardIcon, PlayIcon, PlusIcon, ScaleIcon, Trash2Icon, UsersIcon, WalletIcon } from "lucide-react";
import { ADMIN_REPORTS, ADMIN_REPORT_KEYS, REPORT_FREQUENCIES, type AdminReportKey, type ReportFrequency, type ReportTableDTO } from "@/contracts";
import { EmptyState, ErrorState, LiveTag, PageHeader, TableSkeleton } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RequirePermission, useCan } from "@/lib/auth";
import { fmtAgo, fmtCount, fmtDateTime, inr } from "@/lib/format";
import { useDeleteSchedule, useReport, useReportsOverview, useRunReport, useSaveSchedule } from "@/lib/queries";
import { cn } from "@/lib/utils";

const ICONS: Record<AdminReportKey, typeof WalletIcon> = { collections: WalletIcon, occupancy: Building2Icon, kyc_funnel: IdCardIcon, disputes: ScaleIcon, score_fairness: GaugeIcon, growth: UsersIcon };
const FREQ_LABEL: Record<ReportFrequency, string> = { DAILY: "Daily", WEEKLY: "Weekly (Mondays)", MONTHLY: "Monthly (1st)" };

function cell(v: string | number | null, kind: ReportTableDTO["columns"][number]["kind"]) {
  if (v === null || v === undefined || v === "") return "–";
  if (typeof v === "string") return v;
  if (kind === "money") return inr(v);
  if (kind === "pct") return `${Math.round(v * 10) / 10}%`;
  if (kind === "number") return fmtCount(v);
  return String(v);
}

function ReportView({ k }: { k: AdminReportKey }) {
  const [months, setMonths] = useState(6);
  const report = useReport(k, months);
  const run = useRunReport();
  const t = report.data;
  const runAndDownload = () =>
    run.mutate(
      { key: k, months },
      {
        onSuccess: ({ run: r }) => {
          if (r.downloadUrl) window.location.assign(r.downloadUrl);
        },
      },
    );
  return (
    <Card className="mb-5 shadow-none">
      <CardHeader className="flex flex-row flex-wrap items-start gap-3">
        <div className="flex-1">
          <CardTitle>{ADMIN_REPORTS[k].label}</CardTitle>
          <CardDescription>{ADMIN_REPORTS[k].description}</CardDescription>
        </div>
        <Select value={String(months)} onValueChange={(v) => setMonths(Number(v))}>
          <SelectTrigger className="w-40" aria-label="Period">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {[3, 6, 12, 24].map((m) => (
              <SelectItem key={m} value={String(m)}>
                Last {m} months
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button onClick={runAndDownload} disabled={run.isPending}>
          <DownloadIcon /> {run.isPending ? "Preparing…" : "Download CSV"}
        </Button>
      </CardHeader>
      <CardContent>
        {run.error && <p className="mb-3 text-[13px] text-bad-fg">{run.error.message}</p>}
        {report.isPending ? (
          <TableSkeleton rows={4} />
        ) : report.error ? (
          <ErrorState error={report.error} onRetry={() => report.refetch()} />
        ) : t ? (
          <>
            {t.highlights.length > 0 && (
              <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {t.highlights.map((h) => (
                  <div key={h.label} className="rounded-xl border px-3.5 py-2.5">
                    <div className="text-[12.5px] text-muted-foreground">{h.label}</div>
                    <div className="text-lg font-semibold tabular">{h.value}</div>
                  </div>
                ))}
              </div>
            )}
            {t.rows.length === 0 ? (
              <EmptyState>No data for this period yet.</EmptyState>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    {t.columns.map((c) => (
                      <TableHead key={c.key} className={cn(c.kind !== "text" && "text-right")}>
                        {c.label}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {t.rows.map((r, i) => (
                    <TableRow key={i}>
                      {t.columns.map((c, j) => (
                        <TableCell key={c.key} className={cn(c.kind !== "text" && "text-right tabular", j === 0 && "font-medium")}>
                          {cell(r[c.key] ?? null, c.kind)}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
            <p className="mt-3 text-[12px] text-muted-foreground">Generated {fmtDateTime(t.generatedAt)}. CSV amounts are in rupees with two decimals.</p>
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}

function NewSchedule({ onDone }: { onDone: () => void }) {
  const save = useSaveSchedule();
  const [key, setKey] = useState<AdminReportKey>("collections");
  const [frequency, setFrequency] = useState<ReportFrequency>("WEEKLY");
  const [emails, setEmails] = useState("");
  const recipients = emails.split(/[,\s]+/).map((e) => e.trim()).filter(Boolean);
  return (
    <div className="flex flex-col gap-2 rounded-xl border p-3">
      <Select value={key} onValueChange={(v) => setKey(v as AdminReportKey)}>
        <SelectTrigger aria-label="Report"><SelectValue /></SelectTrigger>
        <SelectContent>
          {ADMIN_REPORT_KEYS.map((k) => (
            <SelectItem key={k} value={k}>{ADMIN_REPORTS[k].label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={frequency} onValueChange={(v) => setFrequency(v as ReportFrequency)}>
        <SelectTrigger aria-label="How often"><SelectValue /></SelectTrigger>
        <SelectContent>
          {REPORT_FREQUENCIES.map((f) => (
            <SelectItem key={f} value={f}>{FREQ_LABEL[f]}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Input value={emails} onChange={(e) => setEmails(e.target.value)} placeholder="Recipients, comma separated" aria-label="Recipients" />
      {save.error && <p className="text-[13px] text-bad-fg">{save.error.message}</p>}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onDone}>Cancel</Button>
        <Button size="sm" disabled={save.isPending || recipients.length === 0} onClick={() => save.mutate({ key, frequency, recipients, enabled: true }, { onSuccess: onDone })}>
          Save schedule
        </Button>
      </div>
    </div>
  );
}

function Reports() {
  const overview = useReportsOverview();
  const canManage = useCan("reports.manage");
  const save = useSaveSchedule();
  const del = useDeleteSchedule();
  const [open, setOpen] = useState<AdminReportKey | null>(null);
  const [adding, setAdding] = useState(false);
  const o = overview.data;
  return (
    <>
      <PageHeader title="Reports" tag={<LiveTag />} description="Ready-made reports for finance, operations and compliance. View them here, download as CSV, or schedule them." />
      {overview.error && <ErrorState error={overview.error} onRetry={() => overview.refetch()} />}
      <div className="mb-5 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {ADMIN_REPORT_KEYS.map((k) => {
          const Icon = ICONS[k];
          const last = o?.reports.find((r) => r.key === k)?.lastRun;
          return (
            <Card key={k} className={cn("gap-0 px-5 py-[18px] shadow-none", open === k && "ring-2 ring-primary")}>
              <div className="flex items-center">
                <div className="flex size-8 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                  <Icon className="size-4" />
                </div>
                {last && <span className="ml-auto text-[12px] text-muted-foreground">Last run {fmtAgo(last.createdAt)}</span>}
              </div>
              <b className="mt-3 text-[15px]">{ADMIN_REPORTS[k].label}</b>
              <div className="mt-1 min-h-10 text-[13px] text-muted-foreground">{ADMIN_REPORTS[k].description}</div>
              <div className="mt-3 flex gap-2">
                <Button variant={open === k ? "default" : "outline"} size="sm" onClick={() => setOpen(open === k ? null : k)}>
                  <PlayIcon /> {open === k ? "Close" : "View"}
                </Button>
                {last?.downloadUrl && (
                  <Button variant="ghost" size="sm" asChild>
                    <a href={last.downloadUrl}>
                      <DownloadIcon /> Last CSV
                    </a>
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
      </div>
      {open && <ReportView key={open} k={open} />}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-5">
          <Card className="shadow-none">
            <CardHeader>
              <CardTitle>City performance</CardTitle>
              <CardDescription>Live listings, leases and collections this month, by city</CardDescription>
            </CardHeader>
            <CardContent>
              {!o ? (
                <TableSkeleton rows={4} />
              ) : o.cities.length === 0 ? (
                <EmptyState>No cities yet.</EmptyState>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>City</TableHead>
                      <TableHead className="text-right">Live listings</TableHead>
                      <TableHead className="text-right">Active leases</TableHead>
                      <TableHead className="text-right">Avg rent</TableHead>
                      <TableHead className="text-right">Collected</TableHead>
                      <TableHead className="text-right">Overdue</TableHead>
                      <TableHead className="text-right">Open disputes</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {o.cities.map((c) => (
                      <TableRow key={c.city}>
                        <TableCell className="font-semibold">{c.city}</TableCell>
                        <TableCell className="text-right tabular">{fmtCount(c.liveListings)}</TableCell>
                        <TableCell className="text-right tabular">{fmtCount(c.activeLeases)}</TableCell>
                        <TableCell className="text-right tabular">{c.avgRentPaise ? inr(c.avgRentPaise) : "–"}</TableCell>
                        <TableCell className="text-right tabular">{inr(c.collectedPaise)}</TableCell>
                        <TableCell className={cn("text-right tabular", c.overdueInvoices > 0 && "text-bad-fg")}>{fmtCount(c.overdueInvoices)}</TableCell>
                        <TableCell className="text-right tabular">{fmtCount(c.openDisputes)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
          <Card className="shadow-none">
            <CardHeader>
              <CardTitle>Recent runs</CardTitle>
              <CardDescription>Download links last 5 minutes; reload for fresh ones</CardDescription>
            </CardHeader>
            <CardContent>
              {!o ? (
                <TableSkeleton rows={3} />
              ) : o.runs.length === 0 ? (
                <EmptyState>No reports run yet.</EmptyState>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Report</TableHead>
                      <TableHead>By</TableHead>
                      <TableHead>When</TableHead>
                      <TableHead className="text-right">Rows</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {o.runs.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell className="font-medium">{r.label}</TableCell>
                        <TableCell>{r.requestedBy}</TableCell>
                        <TableCell className="text-muted-foreground">{fmtDateTime(r.createdAt)}</TableCell>
                        <TableCell className="text-right tabular">{r.rowCount ?? "–"}</TableCell>
                        <TableCell className="text-right">
                          {r.status === "FAILED" ? (
                            <Badge variant="bad" title={r.error ?? undefined}>Failed</Badge>
                          ) : r.downloadUrl ? (
                            <a href={r.downloadUrl} className="inline-flex items-center gap-1 text-[13px] font-medium text-primary hover:underline">
                              <DownloadIcon className="size-3.5" /> CSV
                            </a>
                          ) : (
                            <Badge variant="muted">{r.status === "QUEUED" ? "Running" : "–"}</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-start">
            <div className="flex-1">
              <CardTitle>Scheduled</CardTitle>
              <CardDescription>Runs at 7:00 am IST and saves the CSV under Recent runs</CardDescription>
            </div>
            {canManage && !adding && (
              <Button size="sm" variant="outline" onClick={() => setAdding(true)}>
                <PlusIcon /> Add
              </Button>
            )}
          </CardHeader>
          <CardContent className="flex flex-col gap-3.5">
            {adding && <NewSchedule onDone={() => setAdding(false)} />}
            {o?.schedules.length === 0 && !adding && <p className="text-[13px] text-muted-foreground">No schedules yet.</p>}
            {o?.schedules.map((s) => (
              <div key={s.id} className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <b className="text-[13.5px] font-semibold">{s.label}</b>
                  <div className="text-[13px] text-muted-foreground">
                    {FREQ_LABEL[s.frequency]} · next {fmtDateTime(s.nextRunAt)}
                  </div>
                  <div className="truncate text-[12.5px] text-muted-foreground" title={s.recipients.join(", ")}>
                    For {s.recipients.join(", ")}
                  </div>
                </div>
                <Switch
                  checked={s.enabled}
                  disabled={!canManage || save.isPending}
                  onCheckedChange={(v) => save.mutate({ id: s.id, enabled: v })}
                  aria-label={`Schedule for ${s.label}`}
                />
                {canManage && (
                  <Button variant="ghost" size="icon" className="size-7" aria-label={`Delete schedule for ${s.label}`} disabled={del.isPending} onClick={() => del.mutate(s.id)}>
                    <Trash2Icon className="size-3.5" />
                  </Button>
                )}
              </div>
            ))}
            <p className="rounded-lg bg-muted px-3 py-2 text-[12.5px] text-muted-foreground">
              Email delivery is not switched on yet. Scheduled reports are generated on time and kept under Recent runs; recipients get them once email sending is set up.
            </p>
          </CardContent>
        </Card>
      </div>
    </>
  );
}

export default function ReportsPage() {
  return (
    <RequirePermission p="reports.read">
      <Reports />
    </RequirePermission>
  );
}
