"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ExternalLinkIcon, FlagIcon, HouseIcon, SearchIcon, XIcon } from "lucide-react";
import { History } from "@/components/activity";
import { Count, EmptyState, ErrorState, ListingStatusBadge, LiveTag, PageHeader, Pager, TableSkeleton } from "@/components/common";
import { ListingActionDialog, type ListingAction } from "@/components/listing-dialogs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { label, moderationLabel, type ReportReason, type TakedownReason } from "@/contracts";
import { fmtAgo, fmtDate, inr } from "@/lib/format";
import { useCan } from "@/lib/auth";
import { useListing, useListings } from "@/lib/queries";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "ALL", label: "All", count: "all" },
  { key: "REPORTED", label: "Reported", count: "reported" },
  { key: "LIVE", label: "Live", count: "live" },
  { key: "TAKEN_DOWN", label: "Taken down", count: "takenDown" },
] as const;

const TENANT_URL = process.env.NEXT_PUBLIC_TENANT_APP_URL ?? "http://localhost:3000";

function Thumb({ url, className }: { url: string | null; className?: string }) {
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="" className={cn("rounded-md object-cover", className)} />
  ) : (
    <div className={cn("flex items-center justify-center rounded-md bg-gradient-to-br from-accent to-muted text-accent-foreground", className)}>
      <HouseIcon className="size-4 opacity-60" />
    </div>
  );
}

function DetailPanel({ id, onClose }: { id: string; onClose: () => void }) {
  const { data, error, refetch } = useListing(id);
  const [action, setAction] = useState<ListingAction | null>(null);
  if (error) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (!data) return <Skeleton className="h-[520px] rounded-xl" />;
  const { listing: l, reports, owner, history } = data;
  const open = reports.filter((r) => r.status === "OPEN");
  const price = l.kind === "RENT" ? `${inr(l.rentPaise ?? 0)} / month` : `${inr(l.salePricePaise ?? 0)} sale`;
  // Suggest the most common open report reason as the takedown reason.
  const top = Object.entries(
    open.reduce<Record<string, number>>((acc, r) => ({ ...acc, [r.reason]: (acc[r.reason] ?? 0) + 1 }), {}),
  ).sort((a, b) => b[1] - a[1])[0]?.[0] as ReportReason | undefined;
  const canModerate = useCan("listings.moderate");
  const canTakeDown = canModerate && !l.takedown && ["DRAFT", "ACTIVE", "PAUSED"].includes(l.status);

  return (
    <Card className="gap-0 overflow-hidden py-0 shadow-none">
      <div className="relative h-44 bg-muted">
        {l.property.photos[0] ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={l.property.photos[0].url} alt="" className="size-full object-cover" />
        ) : (
          <div className="flex size-full items-center justify-center bg-gradient-to-br from-accent to-muted text-sm text-muted-foreground">No photos uploaded</div>
        )}
        {l.property.photos.length > 1 && (
          <div className="absolute bottom-2.5 left-3 flex gap-1.5">
            {l.property.photos.slice(1, 5).map((p) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={p.id} src={p.url} alt="" className="h-8 w-11 rounded-md border-2 border-white/70 object-cover" />
            ))}
          </div>
        )}
        <Button variant="secondary" size="icon" className="absolute top-2.5 right-2.5 size-8" onClick={onClose} aria-label="Close">
          <XIcon />
        </Button>
      </div>
      <div className="flex flex-col gap-4 p-5">
        <div>
          <h3 className="text-[17px] font-semibold">{l.title}</h3>
          <div className="text-[13px] text-muted-foreground">
            {l.property.locality}, {l.property.city} · {price} · created {fmtDate(l.createdAt)}
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <ListingStatusBadge status={l.status} takenDown={!!l.takedown} />
            <Badge variant="outline">{label(l.property.furnishing)}</Badge>
            <Badge variant="outline">{label(l.property.type)}</Badge>
            <Badge variant="outline">{data.enquiryCount} enquiries</Badge>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-[13px]">
          <span className="text-muted-foreground">Owner</span>
          <Link href={`/users/${owner.id}`} className="font-medium hover:underline">
            {owner.name}
          </Link>
          <span className="truncate text-muted-foreground">{owner.email}</span>
          {!owner.isActive && <Badge variant="bad">Disabled</Badge>}
        </div>
        {l.takedown && (
          <div className="rounded-lg bg-bad-bg px-3 py-2.5 text-[13px] text-bad-fg">
            Taken down {fmtAgo(l.takedown.at).toLowerCase()} for <b>{moderationLabel(l.takedown.reason).toLowerCase()}</b>. The owner sees this reason.
          </div>
        )}
        <Separator />
        <div>
          <div className="mb-2.5 flex items-center">
            <b>
              {open.length} open report{open.length === 1 ? "" : "s"}
            </b>
            {reports.length > open.length && <span className="ml-2 text-[13px] text-muted-foreground">· {reports.length - open.length} closed</span>}
          </div>
          <div className="flex flex-col gap-2">
            {reports.length === 0 && <p className="text-sm text-muted-foreground">Nobody has reported this listing.</p>}
            {reports.map((r) => (
              <div key={r.id} className={cn("rounded-lg border px-3 py-2.5", r.status !== "OPEN" && "opacity-60")}>
                <div className="flex items-center gap-2 text-[13px]">
                  <b className="font-semibold">{moderationLabel(r.reason)}</b>
                  {r.status !== "OPEN" && <Badge variant="muted">{moderationLabel(r.status)}</Badge>}
                  <span className="ml-auto text-muted-foreground">
                    <Link href={`/users/${r.reporter.id}`} className="hover:underline">
                      {r.reporter.name}
                    </Link>{" "}
                    · {fmtAgo(r.createdAt)}
                  </span>
                </div>
                {r.details && <div className="mt-1 text-[13px] text-muted-foreground">{r.details}</div>}
              </div>
            ))}
          </div>
        </div>
        <Separator />
        <div className="flex flex-wrap gap-2">
          {canModerate && open.length > 0 && (
            <Button variant="outline" className="flex-1" onClick={() => setAction("dismiss")}>
              Dismiss reports
            </Button>
          )}
          {l.status === "ACTIVE" && (
            <Button variant="outline" asChild>
              <a href={`${TENANT_URL}/listings/${l.id}`} target="_blank" rel="noreferrer">
                <ExternalLinkIcon /> Public page
              </a>
            </Button>
          )}
          {canTakeDown && (
            <Button variant="destructive" onClick={() => setAction("takedown")}>
              Take down
            </Button>
          )}
          {canModerate && l.takedown && <Button onClick={() => setAction("restore")}>Restore listing</Button>}
        </div>
        {history.length > 0 && (
          <>
            <Separator />
            <History items={history} empty="" />
          </>
        )}
      </div>
      <ListingActionDialog action={action} listing={l} suggested={(top as TakedownReason) ?? null} onClose={() => setAction(null)} />
    </Card>
  );
}

function ListingsView() {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const tab = params.get("tab") ?? "ALL";
  const q = params.get("q") ?? "";
  const city = params.get("city") ?? "";
  const page = Number(params.get("page") ?? 1) || 1;
  const selected = params.get("id");
  const [search, setSearch] = useState(q);

  const set = (next: Record<string, string | null>) => {
    const s = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) (v ? s.set(k, v) : s.delete(k));
    if (!("page" in next) && !("id" in next)) s.delete("page");
    router.replace(`${path}?${s.toString()}`, { scroll: false });
  };
  useEffect(() => {
    if (search === q) return;
    const t = setTimeout(() => set({ q: search || null }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const { data, error, isLoading, refetch } = useListings({ tab, q: q || undefined, city: city || undefined, page });

  return (
    <>
      <PageHeader title="Listings" description="Review reported listings and take down anything misleading. Owners see the reason you choose." />
      <div className={cn("grid grid-cols-1 items-start gap-5", selected && "xl:grid-cols-[minmax(0,1.7fr)_minmax(360px,1fr)]")}>
        <Card className="min-w-0 gap-0 py-0 shadow-none">
          <div className="flex flex-wrap items-center gap-2 border-b p-4">
            <Tabs className="max-w-full min-w-0" value={tab} onValueChange={(v) => set({ tab: v === "ALL" ? null : v })}>
              <TabsList className="max-w-full justify-start overflow-x-auto">
                {TABS.map((t) => (
                  <TabsTrigger key={t.key} value={t.key} className="px-3">
                    {t.label} {data && <Count n={data.counts[t.count]} />}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            <div className="relative min-w-48 flex-1">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Title, locality or owner" className="pl-8" aria-label="Search listings" />
            </div>
            <Select value={city || "all"} onValueChange={(v) => set({ city: v === "all" ? null : v })}>
              <SelectTrigger className="w-40" aria-label="City">
                <SelectValue placeholder="City" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All cities</SelectItem>
                {data?.cities.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {!selected && <LiveTag />}
          </div>
          {error ? (
            <ErrorState error={error} onRetry={() => refetch()} />
          ) : isLoading || !data ? (
            <TableSkeleton />
          ) : data.items.length === 0 ? (
            <EmptyState>{tab === "REPORTED" ? "No reported listings. Nice." : "No listings match these filters."}</EmptyState>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-4">Listing</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Rent / price</TableHead>
                  <TableHead>Reports</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((l) => (
                  <TableRow
                    key={l.id}
                    data-state={selected === l.id ? "selected" : undefined}
                    className="cursor-pointer data-[state=selected]:bg-selected"
                    onClick={() => set({ id: l.id })}
                  >
                    <TableCell className="pl-4">
                      <div className="flex items-center gap-3">
                        <Thumb url={l.coverUrl} className="h-10 w-[52px] shrink-0" />
                        <div className="min-w-0">
                          <div className="truncate font-semibold">{l.title}</div>
                          <div className="truncate text-[12.5px] text-muted-foreground">
                            {l.locality}, {l.city} · {l.kind === "RENT" ? "Rent" : "Sale"} · {l.owner.name}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <ListingStatusBadge status={l.status} takenDown={!!l.takedown} />
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap tabular">{inr(l.pricePaise)}</TableCell>
                    <TableCell>
                      {l.openReports > 0 ? (
                        <div>
                          <Badge variant={l.openReports > 2 ? "bad" : "warn"}>
                            <FlagIcon /> {l.openReports}
                          </Badge>
                          {l.latestReportReason && <div className="mt-0.5 max-w-44 text-[12.5px] whitespace-normal text-muted-foreground">{moderationLabel(l.latestReportReason)}</div>}
                        </div>
                      ) : (
                        <span className="text-[13px] text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          {data && data.total > 0 && <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={(p) => set({ page: String(p) })} noun="listings" />}
        </Card>
        {selected && <DetailPanel key={selected} id={selected} onClose={() => set({ id: null })} />}
      </div>
    </>
  );
}

export default function ListingsPage() {
  return (
    <Suspense>
      <ListingsView />
    </Suspense>
  );
}
