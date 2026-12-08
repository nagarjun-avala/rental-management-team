"use client";
import { useState } from "react";
import { SERIOUS_EVENT_KINDS, type SeriousEventKind } from "@/contracts";
import { EmptyState, ErrorState, LiveTag } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useCan } from "@/lib/auth";
import { fmtDate } from "@/lib/format";
import { useRecordSeriousEvent, useUserScores } from "@/lib/queries";
import { cn } from "@/lib/utils";

const bandVariant = { Excellent: "good", Good: "good", Fair: "warn", Rebuilding: "bad" } as const;
const impact = (v: number) => (Math.abs(v) < 0.5 ? (v === 0 ? "0" : v > 0 ? "+<1" : "−<1") : v > 0 ? `+${Math.round(v)}` : `−${Math.abs(Math.round(v))}`);

function SeriousEventDialog({ userId, name, open, onClose }: { userId: string; name: string; open: boolean; onClose: () => void }) {
  const rec = useRecordSeriousEvent(userId);
  const [kind, setKind] = useState<SeriousEventKind>("FRAUD");
  const [severity, setSeverity] = useState<string>(String(SERIOUS_EVENT_KINDS.FRAUD.severity));
  const [occurredOn, setOccurredOn] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState("");
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record a serious event for {name}</DialogTitle>
          <DialogDescription>Serious events cut the score by their severity (up to 50% in total), fading over 36 months. Only for verified findings such as a court order. The user is notified, and this is written to the audit log.</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            rec.mutate({ kind, severity: Number(severity), occurredOn, reason }, { onSuccess: () => { setReason(""); onClose(); } });
          }}
        >
          <Label className="flex flex-col items-stretch gap-1.5">What happened
            <Select value={kind} onValueChange={(v) => { setKind(v as SeriousEventKind); setSeverity(String(SERIOUS_EVENT_KINDS[v as SeriousEventKind].severity)); }}>
              <SelectTrigger aria-label="Kind of serious event"><SelectValue /></SelectTrigger>
              <SelectContent>{(Object.keys(SERIOUS_EVENT_KINDS) as SeriousEventKind[]).map((k) => <SelectItem key={k} value={k}>{SERIOUS_EVENT_KINDS[k].label}</SelectItem>)}</SelectContent>
            </Select>
          </Label>
          <div className="flex gap-3">
            <Label className="flex flex-1 flex-col items-stretch gap-1.5">Severity (0.05 to 0.30)<Input type="number" step="0.01" min={0.05} max={0.3} value={severity} onChange={(e) => setSeverity(e.target.value)} required /></Label>
            <Label className="flex flex-1 flex-col items-stretch gap-1.5">Date<Input type="date" value={occurredOn} onChange={(e) => setOccurredOn(e.target.value)} required /></Label>
          </div>
          <Label className="flex flex-col items-stretch gap-1.5">Evidence and reason<Textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} minLength={10} required placeholder="Case number, document checked, who confirmed it" /></Label>
          {rec.error && <p className="text-[13px] text-bad-fg">{rec.error.message}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="destructive" disabled={rec.isPending}>Record serious event</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Stage 4: one user's live HomeTrust score, breakdown, events and appeals (admin user profile). */
export function UserScoreCard({ userId, name, isOwner }: { userId: string; name: string; isOwner: boolean }) {
  const can = useCan("scores.read");
  const canSerious = useCan("scores.serious");
  const q = useUserScores(userId, can);
  const [serious, setSerious] = useState(false);
  const [all, setAll] = useState(false);
  if (!can) return null;
  const s = q.data?.score;
  const events = q.data?.events ?? [];
  return (
    <Card id="hometrust" className="scroll-mt-20 shadow-none">
      <CardHeader>
        <CardTitle>{isOwner ? "Owner" : "Tenant"} HomeTrust</CardTitle>
        <CardAction><LiveTag /></CardAction>
      </CardHeader>
      <CardContent>
        {q.error ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : !s ? (
          <Skeleton className="h-40 rounded-xl" />
        ) : (
          <>
            <div className="flex items-center gap-3.5">
              <div className="text-[40px] font-bold tracking-tighter">{s.score}</div>
              <div>
                <Badge variant={bandVariant[s.band]}>{s.band}</Badge>
                <div className="mt-1 text-[13px] text-muted-foreground">
                  {s.change3m ? `${s.change3m > 0 ? "+" : "−"}${Math.abs(s.change3m)} in 3 months · ` : ""}confidence {Math.round(s.confidence * 100)}%{s.lowConfidence ? " (building history)" : ""}
                </div>
                {(s.trend !== 0 || s.seriousPenalty > 0) && <div className="text-[12.5px] text-muted-foreground">{s.trend !== 0 ? `Trend ${s.trend > 0 ? "+" : ""}${s.trend}` : ""}{s.trend !== 0 && s.seriousPenalty > 0 ? " · " : ""}{s.seriousPenalty > 0 ? `serious-event penalty ${Math.round(s.seriousPenalty * 100)}%` : ""}</div>}
              </div>
            </div>
            <div className="mt-3.5 flex flex-col gap-2.5">
              {s.categories.map((c) => (
                <div key={c.category} className={cn(!c.ready && "opacity-60")}>
                  <div className="mb-1 flex text-[13px]">
                    <span>{c.label} <span className="text-muted-foreground">· {c.weightPct}%{c.ready ? ` · ${c.events} event${c.events === 1 ? "" : "s"}` : ` · Phase ${c.readyInPhase}`}</span></span>
                    <b className="ml-auto font-semibold">{c.value}</b>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div className={`h-full rounded-full ${c.value < 60 ? "bg-chart-3" : "bg-primary"}`} style={{ width: `${c.value}%` }} />
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 text-xs font-semibold tracking-wider text-muted-foreground uppercase">Events</div>
            {events.length ? (
              <ul className="mt-1.5 flex flex-col">
                {(all ? events : events.slice(0, 8)).map((e) => (
                  <li key={e.id} className="flex items-start gap-2.5 border-t py-2 text-[13px] first:border-t-0">
                    <span className={cn("w-10 shrink-0 rounded-md py-0.5 text-center font-semibold tabular", e.voidedAt ? "bg-muted text-muted-foreground line-through" : e.category === "SERIOUS" ? "bg-bad-bg text-bad-fg" : e.impact >= 0 ? "bg-accent text-accent-foreground" : "bg-warn-bg text-warn-fg")}>{e.voidedAt ? "0" : impact(e.impact)}</span>
                    <div className="min-w-0">
                      <div className={cn(e.voidedAt && "text-muted-foreground line-through")}>{e.reason}</div>
                      <div className="text-muted-foreground">{fmtDate(e.occurredAt)} · {e.categoryLabel} · outcome {e.outcome}{e.weight !== 1 ? ` × ${e.weight}` : ""}{e.voidedAt ? ` · voided: ${e.voidReason}` : ""}{e.appeal ? ` · ${e.appeal.no} ${e.appeal.status.toLowerCase()}` : ""}</div>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState>No events yet: this user sits at the neutral prior.</EmptyState>
            )}
            {events.length > 8 && <Button variant="link" size="sm" className="px-0" onClick={() => setAll((a) => !a)}>{all ? "Show fewer" : `Show all ${events.length}`}</Button>}
            {canSerious && (
              <div className="mt-3 border-t pt-3">
                <Button variant="outline" size="sm" onClick={() => setSerious(true)}>Record a serious event</Button>
              </div>
            )}
            <SeriousEventDialog userId={userId} name={name} open={serious} onClose={() => setSerious(false)} />
          </>
        )}
      </CardContent>
    </Card>
  );
}
