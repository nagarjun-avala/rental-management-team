"use client";
import type { AppVersionDTO } from "@/contracts";
import { useVersions } from "@/lib/queries";

const ADMIN: AppVersionDTO = {
  version: process.env.NEXT_PUBLIC_APP_VERSION ?? "dev",
  commit: process.env.NEXT_PUBLIC_APP_COMMIT || null,
};

function Item({ label, v, loading }: { label: string; v: AppVersionDTO | null | undefined; loading?: boolean }) {
  const text = v ? `v${v.version}` : loading ? "…" : "unavailable";
  return (
    <span className="whitespace-nowrap" title={v?.commit ? `Commit ${v.commit}` : undefined}>
      <span className="font-medium text-foreground/70">{label}</span>{" "}
      <span className="tabular">{text}</span>
      {v?.commit && <span className="ml-1 font-mono text-[10.5px] opacity-70">({v.commit})</span>}
    </span>
  );
}

/** Versions of every deployed part, so staff can tell what is live when reporting a problem. */
export function VersionFooter() {
  const { data, isPending } = useVersions();
  return (
    <footer className="mx-auto flex w-full max-w-[1600px] flex-wrap items-center justify-end gap-x-5 gap-y-1 border-t px-4 py-4 text-xs text-muted-foreground md:px-9">
      <Item label="Admin" v={ADMIN} />
      <Item label="Tenant" v={data?.tenant} loading={isPending} />
      <Item label="Owner" v={data?.owner} loading={isPending} />
      <Item label="API" v={data?.api} loading={isPending} />
    </footer>
  );
}
