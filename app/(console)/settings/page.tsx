"use client";
/**
 * Platform settings (Phase 3). Any admin can see them; only a super admin (settings.manage) changes them.
 * Repair credit cap: the most of one month's rent that approved repair bills can take off a single rent
 * invoice. Owners can set their own limit per property; this default applies everywhere else.
 */
import { useState } from "react";
import { toast } from "sonner";
import { creditCapPaise, formatINR } from "@/contracts";
import { ErrorState, LiveTag, PageHeader, TableSkeleton } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCan } from "@/lib/auth";
import { fmtDateTime } from "@/lib/format";
import { useSaveSettings, useSettings } from "@/lib/queries";

const EXAMPLE_RENT = 25_000_00;

function CapForm({ current }: { current: number }) {
  const canManage = useCan("settings.manage");
  const save = useSaveSettings();
  const [value, setValue] = useState(String(current / 100));
  const bps = Math.round(Number(value) * 100);
  const valid = Number.isFinite(bps) && bps >= 0 && bps <= 10_000;
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate({ repairCreditCapBps: bps }, { onSuccess: () => toast.success("Repair credit limit saved. It applies to rent invoices issued from now on.") });
      }}
    >
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="cap">Limit (% of monthly rent per invoice)</Label>
          <Input id="cap" type="number" min={0} max={100} step="0.5" value={value} onChange={(e) => setValue(e.target.value)} disabled={!canManage} className="w-40" />
        </div>
        {canManage && <Button type="submit" disabled={save.isPending || !valid || bps === current}>Save</Button>}
      </div>
      {valid && <p className="text-[13px] text-muted-foreground">On {formatINR(EXAMPLE_RENT)} rent, up to {formatINR(creditCapPaise(EXAMPLE_RENT, bps))} of repair credit comes off each invoice. Anything more carries to the next invoice and is settled with the deposit at move-out.</p>}
      {!canManage && <p className="text-[13px] text-muted-foreground">Only a super admin can change this.</p>}
      {save.error != null && <ErrorState error={save.error} />}
    </form>
  );
}

export default function SettingsPage() {
  const q = useSettings();
  return (
    <>
      <PageHeader title="Platform settings" tag={<LiveTag />} description="Defaults that apply across HomeLedger. Changes are recorded in the audit log." />
      <Card className="max-w-2xl shadow-none">
        <CardHeader>
          <CardTitle>Repair credit limit</CardTitle>
          <CardDescription>
            When a tenant pays for a repair and the owner approves the bill, the amount comes off their rent. This is the most that can come off one rent invoice. Owners can set a different limit on their own properties.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {q.isLoading ? <TableSkeleton rows={2} /> : q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
            <>
              <CapForm key={q.data!.repairCreditCapBps} current={q.data!.repairCreditCapBps} />
              <div className="flex flex-wrap gap-x-6 gap-y-1 border-t pt-3 text-[13px] text-muted-foreground">
                <span>{q.data!.propertyOverrides === 0 ? "No properties override this" : `${q.data!.propertyOverrides} ${q.data!.propertyOverrides === 1 ? "property uses its" : "properties use their"} own limit`}</span>
                <span>{q.data!.updatedBy ? `Last changed by ${q.data!.updatedBy.name}, ${fmtDateTime(q.data!.updatedAt)}` : "Default (30%), never changed"}</span>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </>
  );
}
