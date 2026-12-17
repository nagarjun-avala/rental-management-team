"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangleIcon, CheckIcon, ClockIcon, ExternalLinkIcon, FileTextIcon, SearchIcon, XIcon, IdCardIcon, CircleCheckIcon, CircleXIcon, UsersIcon } from "lucide-react";
import { BADGE_LABELS, KYC_DOC_INFO, type AdminKycItemDTO, type KycDocStatus } from "@/contracts";
import { Count, EmptyState, ErrorState, LiveTag, PageHeader, Pager, StatCard, TableSkeleton, UserAvatar, type Tone } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { RequirePermission, useCan } from "@/lib/auth";
import { fmtCount, fmtDate, fmtDateTime, inr } from "@/lib/format";
import { useDecideKyc, useKycQueue, useKycUser } from "@/lib/queries";
import { cn } from "@/lib/utils";

const STATUS_TONE: Record<KycDocStatus, Tone> = { PENDING: "warn", APPROVED: "good", REJECTED: "bad", EXPIRED: "muted", REPLACED: "muted" };
const STATUS_LABEL: Record<KycDocStatus, string> = { PENDING: "Pending", APPROVED: "Approved", REJECTED: "Rejected", EXPIRED: "Expired", REPLACED: "Replaced" };
const waitTone = (h: number): Tone => (h >= 48 ? "bad" : h >= 24 ? "warn" : "muted");
const waitLabel = (h: number) => (h < 1 ? "<1h" : h < 48 ? `${Math.round(h)}h` : `${Math.round(h / 24)}d`);

function DocDetails({ d }: { d: AdminKycItemDTO }) {
  const rows: [string, string][] = [];
  if (d.last4) rows.push([d.type === "ID_PAN" ? "PAN" : "Last 4 digits", d.type === "ID_PAN" ? (d.details.panMasked ?? `••••${d.last4}`) : `XXXX XXXX ${d.last4}`]);
  if (d.details.monthlyIncomePaise) rows.push(["Monthly income (stated)", inr(d.details.monthlyIncomePaise)]);
  if (d.details.employer) rows.push(["Employer", d.details.employer]);
  if (d.details.propertyTitle) rows.push(["Property", d.details.propertyTitle]);
  if (d.details.note) rows.push(["Note from user", d.details.note]);
  rows.push(["Submitted", fmtDateTime(d.createdAt)]);
  if (d.reviewedAt) rows.push(["Reviewed", `${fmtDateTime(d.reviewedAt)}${d.reviewedBy ? ` by ${d.reviewedBy.name}` : d.verifiedBy ? ` by ${d.verifiedBy}` : ""}`]);
  if (d.expiresAt) rows.push(["Counts until", fmtDate(d.expiresAt)]);
  if (d.rejectReason) rows.push(["Reason given", d.rejectReason]);
  return (
    <dl className="grid grid-cols-[170px_1fr] gap-x-3 gap-y-2 text-[13.5px]">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="font-medium break-words">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function DecidePanel({ d, legalName }: { d: AdminKycItemDTO; legalName: string | null }) {
  const decide = useDecideKyc();
  const [reason, setReason] = useState("");
  const [name, setName] = useState(legalName ?? "");
  const [income, setIncome] = useState(d.details.monthlyIncomePaise ? String(d.details.monthlyIncomePaise / 100) : "");
  const [expires, setExpires] = useState("");
  const group = KYC_DOC_INFO[d.type].group;
  const approve = () =>
    decide.mutate({
      id: d.id,
      decision: "APPROVE",
      legalName: name.trim() || undefined,
      monthlyIncomePaise: group === "INCOME" && Number(income) > 0 ? Math.round(Number(income) * 100) : undefined,
      expiresAt: expires ? new Date(`${expires}T23:59:59+05:30`).toISOString() : undefined,
    });
  const reject = () => decide.mutate({ id: d.id, decision: "REJECT", reason: reason.trim() });
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 md:grid-cols-3">
        {group !== "OWNERSHIP" && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="kyc-name">Name on the document</Label>
            <Input id="kyc-name" value={name} onChange={(e) => setName(e.target.value)} placeholder={d.user.name} />
          </div>
        )}
        {group === "INCOME" && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="kyc-income">Monthly income on the document (₹)</Label>
            <Input id="kyc-income" inputMode="numeric" value={income} onChange={(e) => setIncome(e.target.value.replace(/[^\d.]/g, ""))} />
          </div>
        )}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="kyc-exp">Counts until (optional)</Label>
          <Input id="kyc-exp" type="date" value={expires} onChange={(e) => setExpires(e.target.value)} />
          {group === "INCOME" && !expires && <span className="text-[12px] text-muted-foreground">Income proof counts for 12 months by default.</span>}
        </div>
      </div>
      <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason for rejecting, shown to the user (e.g. the photo is blurred, the name doesn't match)" aria-label="Reason for rejecting" />
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" className="text-bad-fg" disabled={decide.isPending || reason.trim().length < 5} onClick={reject}>
          <XIcon /> Reject
        </Button>
        <span className="ml-auto text-[13px] text-muted-foreground">Approving updates the user&apos;s badges and HomeTrust score.</span>
        <Button disabled={decide.isPending} onClick={approve}>
          <CheckIcon /> Approve
        </Button>
      </div>
      {decide.error && <p className="text-[13px] text-bad-fg">{decide.error.message}</p>}
    </div>
  );
}

function Detail({ d }: { d: AdminKycItemDTO }) {
  const canManage = useCan("kyc.manage");
  const user = useKycUser(d.user.id);
  const others = (user.data?.documents ?? []).filter((x) => x.id !== d.id);
  const isPdf = d.fileUrl?.split("?")[0]?.toLowerCase().endsWith(".pdf");
  return (
    <Card className="gap-0 py-0 shadow-none">
      <div className="flex items-start gap-3 border-b p-5">
        <UserAvatar name={d.user.name} owner={d.user.role === "OWNER"} className="size-11" />
        <div className="min-w-0">
          <h3 className="text-lg font-semibold">
            <Link href={`/users/${d.user.id}`} className="hover:underline">{d.user.name}</Link>
          </h3>
          <div className="text-[13px] text-muted-foreground">
            {d.user.role === "OWNER" ? "Owner" : "Tenant"} · {d.user.email} · {d.no}
          </div>
          {user.data && (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {user.data.badges.length ? user.data.badges.map((b) => <Badge key={b} variant="good">{BADGE_LABELS[b]}</Badge>) : <span className="text-[12.5px] text-muted-foreground">No badges yet</span>}
            </div>
          )}
        </div>
        <Badge variant={d.status === "PENDING" ? waitTone(d.waitingHours) : STATUS_TONE[d.status]} className="ml-auto shrink-0">
          {d.status === "PENDING" ? `Waiting ${waitLabel(d.waitingHours)}` : STATUS_LABEL[d.status]}
        </Badge>
      </div>
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-center gap-3 rounded-xl border px-4 py-3">
          <div className="flex size-9 items-center justify-center rounded-lg bg-accent text-accent-foreground">
            <FileTextIcon className="size-4" />
          </div>
          <div className="min-w-0 flex-1">
            <b className="font-semibold">{d.label}</b>
            <div className="text-[13px] text-muted-foreground">{KYC_DOC_INFO[d.type].hint}</div>
          </div>
          {d.fileUrl ? (
            <Button variant="outline" size="sm" asChild>
              <a href={d.fileUrl} target="_blank" rel="noreferrer">
                <ExternalLinkIcon /> Open {isPdf ? "PDF" : "file"}
              </a>
            </Button>
          ) : (
            <span className="text-[13px] text-muted-foreground">File not available</span>
          )}
        </div>
        <p className="-mt-2 text-[12px] text-muted-foreground">The link is private and works for 5 minutes. Reload the page for a new one.</p>
        {d.flags.length > 0 && (
          <div className="flex gap-2.5 rounded-xl bg-warn-bg px-3.5 py-3 text-[13px] text-warn-fg">
            <AlertTriangleIcon className="mt-0.5 size-4 shrink-0" />
            <div>
              {d.flags.map((f) => (
                <div key={f}>{f}</div>
              ))}
            </div>
          </div>
        )}
        <DocDetails d={d} />
        {d.status === "PENDING" &&
          (canManage ? (
            <>
              <Separator />
              <DecidePanel key={`${d.id}-${user.data ? 1 : 0}`} d={d} legalName={user.data?.profile.legalName ?? null} />
            </>
          ) : (
            <p className="text-[13px] text-muted-foreground">Trust and safety or a super admin approves documents.</p>
          ))}
        {others.length > 0 && (
          <>
            <Separator />
            <div>
              <b className="text-[13.5px]">Other documents from {d.user.name.split(" ")[0]}</b>
              <div className="mt-2 flex flex-col gap-1.5">
                {others.map((o) => (
                  <div key={o.id} className="flex items-center gap-2 text-[13px]">
                    <span>{o.label}</span>
                    <span className="text-muted-foreground">{o.no} · {fmtDate(o.createdAt)}</span>
                    <Badge variant={STATUS_TONE[o.status]} className="ml-auto">{STATUS_LABEL[o.status]}</Badge>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
        {user.data && user.data.references.length > 0 && (
          <div className="text-[13px]">
            <b className="text-[13.5px]">References</b>
            {user.data.references.map((r) => (
              <div key={r.id} className="mt-1 flex gap-2">
                <span>{r.name} ({r.relation})</span>
                <Badge variant={r.status === "CONFIRMED" ? "good" : r.status === "DECLINED" ? "bad" : "muted"} className="ml-auto">
                  {r.status === "CONFIRMED" ? "Confirmed" : r.status === "DECLINED" ? "Declined" : "Waiting"}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}

function Kyc() {
  const [status, setStatus] = useState<KycDocStatus>("PENDING");
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selId, setSelId] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(q.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);
  const list = useKycQueue({ status, q: search || undefined, page });
  const items = list.data?.items ?? [];
  const sel = items.find((i) => i.id === selId) ?? items[0];
  const st = list.data?.stats;
  return (
    <>
      <PageHeader
        title="KYC review"
        tag={<LiveTag />}
        description="Check identity, income and ownership documents by hand. Aadhaar is kept as the last 4 digits only, and files open through short-lived private links."
        actions={
          <Tabs
            value={status}
            onValueChange={(v) => {
              setStatus(v as KycDocStatus);
              setPage(1);
              setSelId(null);
            }}
          >
            <TabsList>
              <TabsTrigger value="PENDING" className="gap-1.5 px-3">
                Pending {st && <Count n={st.pending} />}
              </TabsTrigger>
              <TabsTrigger value="APPROVED" className="px-3">Approved</TabsTrigger>
              <TabsTrigger value="REJECTED" className="px-3">Rejected</TabsTrigger>
              <TabsTrigger value="EXPIRED" className="px-3">Expired</TabsTrigger>
            </TabsList>
          </Tabs>
        }
      />
      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Waiting for review" icon={IdCardIcon} tone="amber" value={st ? fmtCount(st.pending) : "–"} sub={st?.pending ? `Oldest waiting ${waitLabel(st.oldestWaitingHours)}` : "Queue is clear"} />
        <StatCard label="Approved, last 7 days" icon={CircleCheckIcon} tone="teal" value={st ? fmtCount(st.approved7d) : "–"} />
        <StatCard label="Rejected, last 7 days" icon={CircleXIcon} tone="pink" value={st ? fmtCount(st.rejected7d) : "–"} />
        <StatCard label="Users with ID verified" icon={UsersIcon} tone="indigo" value={st ? fmtCount(st.verifiedUsers) : "–"} />
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-[360px_minmax(0,1fr)]">
        <Card className="gap-0 overflow-hidden py-0 shadow-none">
          <div className="border-b p-3">
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email or KYC number" className="pl-8" aria-label="Search KYC" />
            </div>
          </div>
          {list.isPending ? (
            <TableSkeleton rows={5} />
          ) : list.error ? (
            <ErrorState error={list.error} onRetry={() => list.refetch()} />
          ) : items.length === 0 ? (
            <EmptyState>{status === "PENDING" ? "No documents waiting. Nice." : "Nothing here."}</EmptyState>
          ) : (
            <>
              {items.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => setSelId(k.id)}
                  className={cn("flex w-full items-start gap-3 border-b px-4 py-3 text-left last:border-b-0 hover:bg-muted/50", k.id === sel?.id && "bg-selected hover:bg-selected")}
                >
                  <UserAvatar name={k.user.name} owner={k.user.role === "OWNER"} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <b className="truncate font-semibold">{k.user.name}</b>
                      {k.status === "PENDING" ? (
                        <Badge variant={waitTone(k.waitingHours)} className="ml-auto text-[11px]">
                          <ClockIcon /> {waitLabel(k.waitingHours)}
                        </Badge>
                      ) : (
                        <span className="ml-auto text-[12px] text-muted-foreground">{fmtDate(k.reviewedAt ?? k.createdAt)}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
                      {k.user.role === "OWNER" ? "Owner" : "Tenant"} · {k.label}
                      {k.flags.length > 0 && <AlertTriangleIcon className="size-3.5 text-warn-fg" aria-label="Flagged" />}
                    </div>
                  </div>
                </button>
              ))}
              {list.data && list.data.total > list.data.pageSize && <Pager page={page} pageSize={list.data.pageSize} total={list.data.total} onPage={setPage} noun="documents" />}
            </>
          )}
        </Card>
        {sel ? <Detail key={sel.id} d={sel} /> : !list.isPending && <Card className="p-8 text-center text-sm text-muted-foreground shadow-none">Pick a document to review.</Card>}
      </div>
    </>
  );
}

export default function KycPage() {
  return (
    <RequirePermission p="kyc.read">
      <Kyc />
    </RequirePermission>
  );
}
