"use client";
import { useState } from "react";
import Link from "next/link";
import { EyeIcon, EyeOffIcon, FlagIcon, LockIcon, StarIcon } from "lucide-react";
import { REVIEW_QUESTIONS, type AdminReviewDTO } from "@/contracts";
import { Count, EmptyState, ErrorState, LiveTag, PageHeader, Pager, TableSkeleton } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { RequirePermission, useCan } from "@/lib/auth";
import { fmtAgo, fmtDate } from "@/lib/format";
import { useAdminReviews, useModerateReview } from "@/lib/queries";
import { cn } from "@/lib/utils";

function Stars({ n }: { n: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${n} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <StarIcon key={i} className={cn("size-3.5", i <= n ? "fill-amber-400 text-amber-400" : "text-muted-foreground/40")} />
      ))}
    </span>
  );
}

function ReviewRow({ r }: { r: AdminReviewDTO }) {
  const canModerate = useCan("listings.moderate");
  const mod = useModerateReview();
  const [hiding, setHiding] = useState(false);
  const [reason, setReason] = useState("");
  const open = r.reports.filter((x) => x.status === "OPEN");
  const questions = REVIEW_QUESTIONS[r.kind][r.rater.role];
  return (
    <div className="border-b px-5 py-4 last:border-b-0">
      <div className="flex flex-wrap items-center gap-2 text-[13.5px]">
        <Link href={`/users/${r.rater.id}`} className="font-semibold hover:underline">{r.rater.name}</Link>
        <span className="text-muted-foreground">rated</span>
        <Link href={`/users/${r.ratee.id}`} className="font-semibold hover:underline">{r.ratee.name}</Link>
        <Stars n={r.rating} />
        <Badge variant="outline">{r.kind === "TICKET" ? "Repair" : "Tenancy"}</Badge>
        {!r.visibleAt && (
          <Badge variant="muted">
            <LockIcon /> Sealed
          </Badge>
        )}
        {r.hidden && <Badge variant="bad">Comment hidden</Badge>}
        <span className="ml-auto text-[12.5px] text-muted-foreground">{r.subject} · {fmtDate(r.submittedAt)}</span>
      </div>
      <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-muted-foreground">
        {questions.map((q) => (
          <span key={q.key}>
            {q.label}: <b className="font-semibold text-foreground">{r.answers[q.key] ?? "–"}/5</b>
          </span>
        ))}
      </div>
      {r.comment ? (
        <p className={cn("mt-2 text-[13.5px] whitespace-pre-line", r.hidden && "text-muted-foreground line-through decoration-muted-foreground/40")}>&ldquo;{r.comment}&rdquo;</p>
      ) : (
        <p className="mt-2 text-[13px] text-muted-foreground">No comment, rating only.</p>
      )}
      {r.hidden && r.hiddenReason && <p className="mt-1 text-[12.5px] text-muted-foreground">Hidden because: {r.hiddenReason}</p>}
      {r.reports.length > 0 && (
        <div className="mt-2.5 flex flex-col gap-1.5 rounded-xl bg-muted/60 px-3.5 py-2.5">
          {r.reports.map((x) => (
            <div key={x.id} className="flex items-start gap-2 text-[13px]">
              <FlagIcon className={cn("mt-0.5 size-3.5 shrink-0", x.status === "OPEN" ? "text-warn-fg" : "text-muted-foreground")} />
              <span className="flex-1">
                <b className="font-semibold">{x.reporter.name}</b>: {x.reason}
              </span>
              <span className="shrink-0 text-[12px] text-muted-foreground">
                {x.status === "OPEN" ? fmtAgo(x.createdAt) : x.status === "ACTIONED" ? "Actioned" : "Dismissed"}
              </span>
            </div>
          ))}
        </div>
      )}
      {canModerate && r.hasComment && (
        <div className="mt-3 flex flex-col gap-2">
          {hiding && (
            <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why the comment is hidden, shown to the person who wrote it (at least 5 characters)" aria-label="Reason for hiding" />
          )}
          <div className="flex flex-wrap gap-1.5">
            {r.hidden ? (
              <Button size="sm" variant="outline" disabled={mod.isPending} onClick={() => mod.mutate({ id: r.id, action: "unhide" })}>
                <EyeIcon /> Show comment again
              </Button>
            ) : hiding ? (
              <>
                <Button size="sm" variant="ghost" onClick={() => setHiding(false)}>Cancel</Button>
                <Button size="sm" disabled={mod.isPending || reason.trim().length < 5} onClick={() => mod.mutate({ id: r.id, action: "hide", reason: reason.trim() })}>
                  <EyeOffIcon /> Hide comment
                </Button>
              </>
            ) : (
              <Button size="sm" variant="outline" onClick={() => setHiding(true)}>
                <EyeOffIcon /> Hide comment
              </Button>
            )}
            {open.length > 0 && !hiding && (
              <Button size="sm" variant="ghost" disabled={mod.isPending} onClick={() => mod.mutate({ id: r.id, action: "dismiss" })}>
                Dismiss {open.length === 1 ? "report" : `${open.length} reports`}
              </Button>
            )}
          </div>
          {mod.error && <p className="text-[13px] text-bad-fg">{mod.error.message}</p>}
        </div>
      )}
    </div>
  );
}

function Reviews() {
  const [filter, setFilter] = useState<"reported" | "hidden" | "all">("reported");
  const [page, setPage] = useState(1);
  const list = useAdminReviews(filter, page);
  const items = list.data?.items ?? [];
  return (
    <>
      <PageHeader
        title="Review moderation"
        tag={<LiveTag />}
        description="Ratings are double-blind and always count. Moderators can hide a comment that breaks the rules (abuse, personal details, discrimination); the stars stay."
        actions={
          <Tabs
            value={filter}
            onValueChange={(v) => {
              setFilter(v as typeof filter);
              setPage(1);
            }}
          >
            <TabsList>
              <TabsTrigger value="reported" className="gap-1.5 px-3">
                Reported {list.data && <Count n={list.data.openReports} />}
              </TabsTrigger>
              <TabsTrigger value="hidden" className="px-3">Hidden</TabsTrigger>
              <TabsTrigger value="all" className="px-3">All reviews</TabsTrigger>
            </TabsList>
          </Tabs>
        }
      />
      <Card className="gap-0 py-0 shadow-none">
        {list.isPending ? (
          <TableSkeleton rows={4} />
        ) : list.error ? (
          <ErrorState error={list.error} onRetry={() => list.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState>{filter === "reported" ? "No reported reviews right now." : filter === "hidden" ? "No hidden comments." : "No reviews yet."}</EmptyState>
        ) : (
          <>
            {items.map((r) => (
              <ReviewRow key={r.id} r={r} />
            ))}
            {list.data && list.data.total > list.data.pageSize && <Pager page={page} pageSize={list.data.pageSize} total={list.data.total} onPage={setPage} noun="reviews" />}
          </>
        )}
      </Card>
    </>
  );
}

export default function ReviewsPage() {
  return (
    <RequirePermission p="users.read">
      <Reviews />
    </RequirePermission>
  );
}
