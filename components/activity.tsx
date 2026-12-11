"use client";
import Link from "next/link";
import type { AuditEntryDTO } from "@/contracts";
import { moderationLabel } from "@/contracts";
import { Badge } from "@/components/ui/badge";
import { fmtAgo } from "@/lib/format";
import type { Tone } from "./common";

export const ACTION_TONE: Record<string, Tone> = {
  "user.disable": "bad",
  "user.enable": "good",
  "user.sessions.revoke": "muted",
  "listing.takedown": "bad",
  "listing.restore": "good",
  "listing.reports.dismiss": "info",
  "admin.create": "info",
  "admin.role.change": "info",
  "admin.disable": "bad",
  "admin.enable": "good",
};

export function ActionBadge({ action, mono = false }: { action: string; mono?: boolean }) {
  return (
    <Badge variant={ACTION_TONE[action] ?? "muted"} className={mono ? "font-mono font-medium" : undefined}>
      {mono ? action : moderationLabel(action)}
    </Badge>
  );
}

export function targetHref(a: Pick<AuditEntryDTO, "targetType" | "targetId">) {
  if (a.targetType === "user") return `/users/${a.targetId}`;
  if (a.targetType === "admin") return "/team";
  return `/listings?id=${a.targetId}`;
}

/** Who made an audit entry: an admin, or the owner/tenant themselves (self-service changes such as their email). */
export const actorName = (a: AuditEntryDTO) => a.admin?.name ?? "User (self-service)";

/** Compact timeline of audit entries (user and listing detail pages). */
export function History({ items, empty }: { items: AuditEntryDTO[]; empty: string }) {
  if (!items.length) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ol className="relative ml-1.5 border-l-2 pl-5">
      {items.map((h) => (
        <li key={h.id} className="relative pb-4 last:pb-0">
          <span className="absolute top-1 -left-[27px] size-3 rounded-full border-2 border-primary bg-card" />
          <div className="text-sm">
            <b className="font-semibold">{moderationLabel(h.action)}</b>
            <span className="text-muted-foreground"> · {actorName(h)} · {fmtAgo(h.createdAt)}</span>
          </div>
          {(h.reason || h.note) && (
            <div className="text-[13px] text-muted-foreground">
              {h.reason && <span className="font-medium text-foreground">{moderationLabel(h.reason)}. </span>}
              {h.note}
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}

export function TargetLink({ a }: { a: AuditEntryDTO }) {
  return (
    <Link href={targetHref(a)} className="font-medium hover:underline">
      {a.targetLabel}
    </Link>
  );
}
