"use client";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useIsFetching, useIsMutating } from "@tanstack/react-query";
import { HomeIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Top progress bar                                                     */
/* ------------------------------------------------------------------ */

/**
 * A thin bar at the top of the window while a page or its data loads. It starts when a link is
 * clicked and while any React Query fetch or mutation runs (polling queries are ignored), and only
 * shows if the wait lasts longer than a moment, so fast loads don't flicker.
 */
export function TopProgressBar() {
  return (
    <Suspense fallback={null}>
      <ProgressBar />
    </Suspense>
  );
}

const SHOW_AFTER_MS = 150;
const NAV_TIMEOUT_MS = 10_000;

type Bar = { phase: "idle" | "running" | "done"; run: number };

function ProgressBar() {
  const fetching = useIsFetching({ predicate: (q) => !q.observers.some((o) => o.options.refetchInterval) });
  const mutating = useIsMutating();
  const navigating = useNavigationPending();
  const busy = fetching + mutating > 0 || navigating;

  const [bar, setBar] = useState<Bar>({ phase: "idle", run: 0 });
  // Work finished: run the bar to the end and fade it out.
  const [wasBusy, setWasBusy] = useState(busy);
  if (busy !== wasBusy) {
    setWasBusy(busy);
    if (!busy && bar.phase === "running") setBar({ ...bar, phase: "done" });
  }
  useEffect(() => {
    if (!busy) return;
    const t = window.setTimeout(() => setBar((b) => (b.phase === "running" ? b : { phase: "running", run: b.run + 1 })), SHOW_AFTER_MS);
    return () => window.clearTimeout(t);
  }, [busy]);
  useEffect(() => {
    if (bar.phase !== "done") return;
    const t = window.setTimeout(() => setBar((b) => (b.phase === "done" ? { ...b, phase: "idle" } : b)), 700);
    return () => window.clearTimeout(t);
  }, [bar.phase]);

  if (bar.phase === "idle") return null;
  // A new key per run restarts the creep animation from zero.
  return <div key={bar.run} className="hl-progress" data-state={bar.phase} role="progressbar" aria-label="Loading" aria-busy={bar.phase === "running"} />;
}

/** True from a click on an in-app link until the new URL renders (or 10 seconds pass). */
function useNavigationPending() {
  const pathname = usePathname();
  const search = useSearchParams();
  const url = `${pathname}?${search?.toString() ?? ""}`;
  // The URL the click happened on; pending while we are still on it.
  const [from, setFrom] = useState<string | null>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || !a.href || a.target === "_blank" || a.hasAttribute("download")) return;
      const to = new URL(a.href, location.href);
      if (to.origin !== location.origin) return;
      if (to.pathname === location.pathname && to.search === location.search) return;
      setFrom(`${location.pathname}?${new URLSearchParams(location.search).toString()}`);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  // Arrived somewhere new: forget the click (so coming back to that URL later doesn't look pending).
  if (from !== null && from !== url) setFrom(null);
  const pending = from !== null;
  useEffect(() => {
    if (!pending) return;
    const t = window.setTimeout(() => setFrom(null), NAV_TIMEOUT_MS);
    return () => window.clearTimeout(t);
  }, [pending]);

  return pending;
}

/* ------------------------------------------------------------------ */
/* Full-page loader                                                     */
/* ------------------------------------------------------------------ */

const WAKE_AFTER_S = 4;
const ALMOST_AFTER_S = 25;
const RETRY_AFTER_S = 90;

/**
 * Full-screen brand loader for the first load (session check). The free server sleeps when idle,
 * so after a few seconds it explains the wait, and after 90 seconds it offers a retry.
 */
export function PageLoader({ name = "HomeLedger", label = "Loading" }: { name?: string; label?: string }) {
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const t = window.setInterval(() => setSecs(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => window.clearInterval(t);
  }, []);

  let msg: { title: string; body: string } | null = null;
  if (secs >= ALMOST_AFTER_S) msg = { title: "Almost there", body: "Thanks for waiting. This page opens as soon as the server answers." };
  else if (secs >= WAKE_AFTER_S)
    msg = { title: "Waking up the server…", body: "Our server sleeps when nobody is using it. This first load can take up to a minute." };

  return (
    <div className="hl-loader fixed inset-0 z-50 flex flex-col items-center justify-center px-6 text-center" role="status" aria-live="polite" aria-label={label}>
      <div className="hl-loader-mark grid size-16 place-items-center rounded-[18px]">
        <HomeIcon className="size-8" strokeWidth={2} />
      </div>
      <div className="mt-[18px] text-[26px] font-extrabold tracking-tight">{name}</div>
      <div className="hl-loader-track mt-6 h-1 w-56 rounded-full" />
      <div className="mt-6 min-h-16 max-w-md">
        {msg && (
          <div key={msg.title} className="hl-fade-in">
            <p className="text-base font-semibold">{msg.title}</p>
            <p className="mt-1.5 text-sm text-muted-foreground">{msg.body}</p>
          </div>
        )}
        {secs >= RETRY_AFTER_S && (
          <div className="hl-fade-in mt-4">
            <p className="text-sm text-muted-foreground">This is taking longer than usual.</p>
            <Button size="sm" className="mt-3" onClick={() => location.reload()}>
              Try again
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Skeleton presets                                                     */
/* ------------------------------------------------------------------ */

/** A few lines of text: the last one shorter, like a paragraph. */
export function LinesSkeleton({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div className={cn("space-y-2.5", className)}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={cn("h-3.5", i === lines - 1 && lines > 1 ? "w-3/5" : "w-full")} />
      ))}
    </div>
  );
}

/** Title + description, the shape of a page header. */
export function HeaderSkeleton({ action = false }: { action?: boolean }) {
  return (
    <div className="flex flex-wrap items-end gap-4">
      <div className="space-y-2.5">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-3.5 w-80 max-w-[70vw]" />
      </div>
      {action && <Skeleton className="ml-auto h-9 w-32 rounded-lg" />}
    </div>
  );
}

/** A grid of stat cards: label, big number, small line. */
export function StatsSkeleton({ count = 4, className }: { count?: number; className?: string }) {
  return (
    <div className={cn("grid gap-4 sm:grid-cols-2 xl:grid-cols-4", className)}>
      {Array.from({ length: count }, (_, i) => (
        <Card key={i} className="gap-0 px-5 py-[18px] shadow-none">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-3 h-7 w-28" />
          <Skeleton className="mt-3 h-3 w-36" />
        </Card>
      ))}
    </div>
  );
}

/** Table rows: avatar + two lines, then a few cells and a status pill. Use inside a table card. */
export function RowsSkeleton({ rows = 6, cols = 3, avatar = true }: { rows?: number; cols?: number; avatar?: boolean }) {
  return (
    <div className="divide-y" aria-hidden>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="flex items-center gap-4 px-4 py-3.5">
          {avatar && <Skeleton className="size-8 shrink-0 rounded-full" />}
          <div className="min-w-0 flex-[2] space-y-2">
            <Skeleton className="h-3.5" style={{ width: `${60 + ((r * 13) % 30)}%` }} />
            <Skeleton className="h-3 w-2/5" />
          </div>
          {Array.from({ length: cols }, (_, c) => (
            <Skeleton key={c} className={cn("hidden h-3.5 flex-1 md:block", c === cols - 1 && "max-w-20 rounded-full")} />
          ))}
        </div>
      ))}
    </div>
  );
}

/** A card with a title and some lines. */
export function CardSkeleton({ lines = 3, className, children }: { lines?: number; className?: string; children?: ReactNode }) {
  return (
    <Card className={cn("gap-0 p-5 shadow-none", className)}>
      <Skeleton className="h-4 w-40" />
      <Skeleton className="mt-2 h-3 w-56 max-w-full" />
      {children ?? <LinesSkeleton lines={lines} className="mt-5" />}
    </Card>
  );
}

/** A stack of list cards, e.g. tickets, reviews or invoices. */
export function ListSkeleton({ items = 4, className }: { items?: number; className?: string }) {
  return (
    <div className={cn("space-y-3", className)} aria-hidden>
      {Array.from({ length: items }, (_, i) => (
        <Card key={i} className="flex-row items-center gap-4 p-4 shadow-none">
          <Skeleton className="size-10 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-3.5" style={{ width: `${45 + ((i * 17) % 35)}%` }} />
            <Skeleton className="h-3 w-1/3" />
          </div>
          <Skeleton className="h-6 w-20 rounded-full" />
        </Card>
      ))}
    </div>
  );
}

/** Labelled form fields and a button. */
export function FormSkeleton({ fields = 4, className }: { fields?: number; className?: string }) {
  return (
    <div className={cn("space-y-5", className)} aria-hidden>
      {Array.from({ length: fields }, (_, i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-9 w-full rounded-lg" />
        </div>
      ))}
      <Skeleton className="h-9 w-32 rounded-lg" />
    </div>
  );
}

/** Profile/detail header: avatar, name, a meta line and actions. */
export function ProfileSkeleton({ className }: { className?: string }) {
  return (
    <Card className={cn("flex-row flex-wrap items-center gap-4 px-6 py-5 shadow-none", className)}>
      <Skeleton className="size-14 rounded-full" />
      <div className="space-y-2.5">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-3.5 w-72 max-w-[60vw]" />
      </div>
      <Skeleton className="ml-auto h-9 w-36 rounded-lg" />
    </Card>
  );
}

/** Generic page: header, stats, and a table/list card. Used by route-level loading files. */
export function PageSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-busy aria-label="Loading">
      <HeaderSkeleton />
      <StatsSkeleton count={3} className="xl:grid-cols-3" />
      <Card className="gap-0 overflow-hidden p-0 shadow-none">
        <div className="border-b px-4 py-3">
          <Skeleton className="h-3 w-40" />
        </div>
        <RowsSkeleton rows={5} />
      </Card>
    </div>
  );
}
