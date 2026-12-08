"use client";
import { use, useState } from "react";
import Link from "next/link";
import { BanIcon, KeyRoundIcon, MonitorSmartphoneIcon, RefreshCwIcon } from "lucide-react";
import { History } from "@/components/activity";
import { EmptyState, ErrorState, ListingStatusBadge, LiveTag, RoleBadge, SampleTag, UserAvatar } from "@/components/common";
import { useSetCrumb } from "@/components/crumbs";
import { UserActionDialog, type UserAction } from "@/components/user-dialogs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatINR, label, maintenanceLabel, moderationLabel } from "@/contracts";
import { DEMO_OWNER_SCORE, DEMO_TENANT_SCORE } from "@/lib/demo";
import { fmtAgo, fmtDate, inr } from "@/lib/format";
import { useCan } from "@/lib/auth";
import { useUser } from "@/lib/queries";
import { cn } from "@/lib/utils";

function device(ua: string | null) {
  if (!ua) return "Unknown device";
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const os = /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Windows/.test(ua) ? "Windows" : /Mac OS/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "";
  return os ? `${browser} on ${os}` : browser;
}

export default function UserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: u, error, refetch } = useUser(id);
  const [action, setAction] = useState<UserAction | null>(null);
  const canSessions = useCan("users.sessions");
  const canDisable = useCan("users.disable");
  const canAudit = useCan("audit.read");
  useSetCrumb(u?.name);

  if (error) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (!u) return <Skeleton className="h-64 rounded-xl" />;

  const isOwner = u.role === "OWNER";
  const score = isOwner ? DEMO_OWNER_SCORE : DEMO_TENANT_SCORE;

  return (
    <>
      <Card className="gap-0 px-6 py-5 shadow-none">
        <div className="flex flex-wrap items-center gap-4">
          <UserAvatar name={u.name} owner={isOwner} className="size-14 text-lg" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[22px] font-bold tracking-tight">{u.name}</h1>
              <RoleBadge role={u.role} />
              {u.isActive ? <Badge variant="good">Active</Badge> : <Badge variant="bad">Disabled</Badge>}
            </div>
            <div className="mt-1 text-[13px] text-muted-foreground">
              {u.email}
              {u.phone && ` · ${u.phone}`} · Joined {fmtDate(u.createdAt)} · Last sign-in {fmtAgo(u.lastLoginAt).toLowerCase()}
            </div>
          </div>
          {(canSessions || canDisable) && (
            <div className="ml-auto flex gap-2">
              {canSessions && (
                <Button variant="outline" onClick={() => setAction("revoke")} disabled={u.sessions.activeCount === 0}>
                  <KeyRoundIcon /> Sign out all sessions
                </Button>
              )}
              {canDisable &&
                (u.isActive ? (
                  <Button variant="outline" className="text-bad-fg" onClick={() => setAction("disable")}>
                    <BanIcon /> Disable account
                  </Button>
                ) : (
                  <Button onClick={() => setAction("enable")}>
                    <RefreshCwIcon /> Re-enable account
                  </Button>
                ))}
            </div>
          )}
        </div>
        {!u.isActive && (
          <div className="mt-4 rounded-lg bg-bad-bg px-3.5 py-2.5 text-[13px] text-bad-fg">
            Disabled {fmtAgo(u.disabledAt).toLowerCase()}
            {u.disabledReason && ` · ${moderationLabel(u.disabledReason)}`}. They can't sign in to HomeLedger until an admin re-enables the account.
          </div>
        )}
      </Card>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          {isOwner && (
            <Card className="shadow-none">
              <CardHeader>
                <CardTitle>Properties and listings</CardTitle>
                <CardAction>
                  <LiveTag />
                </CardAction>
              </CardHeader>
              <CardContent>
                {u.properties.length === 0 ? (
                  <EmptyState>No properties yet.</EmptyState>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Property</TableHead>
                        <TableHead>Latest listing</TableHead>
                        <TableHead>Tenant</TableHead>
                        <TableHead className="text-right">Rent / price</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {u.properties.map((p) => (
                        <TableRow key={p.id}>
                          <TableCell>
                            <div className="font-semibold">{p.title}</div>
                            <div className="text-[12.5px] text-muted-foreground">
                              {p.locality}, {p.city}
                            </div>
                          </TableCell>
                          <TableCell>
                            {p.listing ? (
                              <Link href={`/listings?id=${p.listing.id}`} className="flex items-center gap-1.5">
                                <ListingStatusBadge status={p.listing.status} />
                                {p.listing.openReports > 0 && <Badge variant="warn">{p.listing.openReports} reported</Badge>}
                              </Link>
                            ) : (
                              <span className="text-[13px] text-muted-foreground">Not listed</span>
                            )}
                          </TableCell>
                          <TableCell className="text-[13px]">{p.tenant ? <Link href={`/users/${p.tenant.id}`} className="hover:underline">{p.tenant.name}</Link> : "—"}</TableCell>
                          <TableCell className="text-right tabular">
                            {p.listing ? `${inr(p.listing.pricePaise)}${p.listing.kind === "SALE" ? " sale" : ""}` : "—"}
                          </TableCell>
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
              <CardTitle>Leases</CardTitle>
              <CardAction>
                <LiveTag />
              </CardAction>
            </CardHeader>
            <CardContent>
              {u.leases.length === 0 ? (
                <EmptyState>No leases yet.</EmptyState>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Property</TableHead>
                      <TableHead>{isOwner ? "Tenant" : "Owner"}</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Term</TableHead>
                      <TableHead className="text-right">Rent</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {u.leases.map((l) => (
                      <TableRow key={l.id}>
                        <TableCell className="font-medium">{l.propertyTitle}</TableCell>
                        <TableCell className="text-[13px]">
                          <Link href={`/users/${l.counterparty.id}`} className="hover:underline">
                            {l.counterparty.name}
                          </Link>
                        </TableCell>
                        <TableCell>
                          <Badge variant={l.status === "ACTIVE" ? "good" : l.status === "NOTICE" ? "warn" : "muted"}>{label(l.status)}</Badge>
                        </TableCell>
                        <TableCell className="text-[13px] whitespace-nowrap text-muted-foreground">
                          {fmtDate(l.startDate)} – {fmtDate(l.endDate)}
                        </TableCell>
                        <TableCell className="text-right tabular">{inr(l.rentPaise)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {canAudit && (
            <Card className="shadow-none">
              <CardHeader>
                <CardTitle>Admin history</CardTitle>
              </CardHeader>
              <CardContent>
                <History items={u.history} empty="No admin actions on this account yet." />
              </CardContent>
            </Card>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <Card className="shadow-none">
            <CardHeader>
              <CardTitle>Account</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-[130px_1fr] gap-x-3 gap-y-2.5 text-[13.5px]">
                <dt className="text-muted-foreground">User ID</dt>
                <dd className="font-mono text-[12.5px]">{u.id}</dd>
                {isOwner ? (
                  <>
                    <dt className="text-muted-foreground">Properties</dt>
                    <dd className="font-medium">{u.propertyCount}</dd>
                  </>
                ) : (
                  <>
                    <dt className="text-muted-foreground">Enquiries sent</dt>
                    <dd className="font-medium">{u.enquiryCount}</dd>
                  </>
                )}
                <dt className="text-muted-foreground">Active leases</dt>
                <dd className="font-medium">{u.activeLeaseCount}</dd>
                <dt className="text-muted-foreground">Reports filed</dt>
                <dd className="font-medium">{u.reportsFiled}</dd>
              </dl>
            </CardContent>
          </Card>

          <Card className="shadow-none">
            <CardHeader>
              <CardTitle>Signed-in devices</CardTitle>
              <CardAction>
                <Badge variant="muted">{u.sessions.activeCount}</Badge>
              </CardAction>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {u.sessions.devices.length === 0 && <p className="text-sm text-muted-foreground">Not signed in anywhere.</p>}
              {u.sessions.devices.map((d, i) => (
                <div key={i} className="flex items-center gap-3 text-sm">
                  <MonitorSmartphoneIcon className="size-4 text-muted-foreground" />
                  <div className="flex-1">
                    <div className="font-medium">{device(d.userAgent)}</div>
                    <div className="text-xs text-muted-foreground">
                      {d.app} app · last active {fmtAgo(d.lastUsedAt).toLowerCase()}
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {(u.tickets || u.disputes) && (
            <Card className="shadow-none">
              <CardHeader>
                <CardTitle>Maintenance and disputes</CardTitle>
                <CardAction>
                  <LiveTag />
                </CardAction>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 text-sm">
                {u.tickets && (
                  <>
                    <div className="flex gap-4">
                      <div><div className="text-[22px] font-bold tabular">{u.tickets.open}</div><div className="text-xs text-muted-foreground">Open tickets</div></div>
                      <div><div className={cn("text-[22px] font-bold tabular", u.tickets.breached > 0 && "text-bad-fg")}>{u.tickets.breached}</div><div className="text-xs text-muted-foreground">{isOwner ? "Missed response times" : "Tickets answered late"}</div></div>
                    </div>
                    {u.tickets.items.slice(0, 5).map((t) => (
                      <div key={t.id} className="flex items-center gap-2">
                        <span className="min-w-0 flex-1 truncate">{t.number} · {t.title}</span>
                        {(t.ackBreached || t.resolveBreached) && <Badge variant="bad">Late</Badge>}
                        <Badge variant="muted">{maintenanceLabel(t.status)}</Badge>
                      </div>
                    ))}
                  </>
                )}
                {!!u.disputes?.length && (
                  <div className="flex flex-col gap-2 border-t pt-3">
                    {u.disputes.slice(0, 5).map((d) => (
                      <Link key={d.id} href="/disputes" className="flex items-center gap-2 hover:underline">
                        <span className="min-w-0 flex-1 truncate">{d.number} · {maintenanceLabel(d.kind)}{d.amountPaise != null ? ` · ${formatINR(d.amountPaise)}` : ""}</span>
                        <Badge variant={d.status === "RESOLVED" ? "good" : d.status === "WITHDRAWN" ? "muted" : "bad"}>{maintenanceLabel(d.status)}</Badge>
                      </Link>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          <Card className="shadow-none">
            <CardHeader>
              <CardTitle>{isOwner ? "Owner" : "Tenant"} HomeTrust</CardTitle>
              <CardAction>
                <SampleTag phase={4} />
              </CardAction>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-3.5">
                <div className="text-[40px] font-bold tracking-tighter">{score.value}</div>
                <div>
                  <Badge variant="good">{score.band}</Badge>
                  <div className="mt-1 text-[13px] text-muted-foreground">{score.trend}</div>
                </div>
              </div>
              <div className="mt-3.5 flex flex-col gap-2.5">
                {score.categories.map((c) => (
                  <div key={c.name}>
                    <div className="mb-1 flex text-[13px]">
                      <span>{c.name}</span>
                      <b className="ml-auto font-semibold">{c.val}</b>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                      <div className={`h-full rounded-full ${c.val < 65 ? "bg-chart-3" : "bg-primary"}`} style={{ width: `${c.val}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
      <UserActionDialog action={action} target={u} onClose={() => setAction(null)} />
    </>
  );
}
