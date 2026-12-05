"use client";
import { useState } from "react";
import { BanIcon, KeyRoundIcon, RefreshCwIcon } from "lucide-react";
import { toast } from "sonner";
import { DISABLE_REASONS, moderationLabel, type DisableReason } from "@/contracts";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useRevokeSessions, useSetUserActive } from "@/lib/queries";

export type UserAction = "disable" | "enable" | "revoke";
interface Target {
  id: string;
  name: string;
}

const COPY: Record<UserAction, { title: (n: string) => string; body: string; cta: string }> = {
  disable: {
    title: (n) => `Disable ${n}?`,
    body: "They will be signed out of every device and won't be able to sign in. Their properties, leases and history stay as they are.",
    cta: "Disable account",
  },
  enable: {
    title: (n) => `Re-enable ${n}?`,
    body: "They will be able to sign in again. Nothing else changes.",
    cta: "Re-enable account",
  },
  revoke: {
    title: (n) => `Sign ${n} out everywhere?`,
    body: "Every device will need to sign in again. The account stays active. Use this for a lost phone or a shared computer.",
    cta: "Sign out all sessions",
  },
};

/** One dialog for the three account actions, each with a note for the audit log. */
export function UserActionDialog({ action, target, onClose }: { action: UserAction | null; target: Target | null; onClose: () => void }) {
  const [reason, setReason] = useState<DisableReason | "">("");
  const [note, setNote] = useState("");
  const setActive = useSetUserActive();
  const revoke = useRevokeSessions();
  const busy = setActive.isPending || revoke.isPending;
  const open = !!action && !!target;
  const c = action ? COPY[action] : null;

  const close = () => {
    setReason("");
    setNote("");
    setActive.reset();
    revoke.reset();
    onClose();
  };

  async function submit() {
    if (!action || !target) return;
    try {
      if (action === "revoke") {
        const r = await revoke.mutateAsync({ id: target.id, note: note || undefined });
        toast.success(`Signed ${target.name} out of ${r.revoked} session${r.revoked === 1 ? "" : "s"}`);
      } else if (action === "disable") {
        if (!reason) return;
        await setActive.mutateAsync({ id: target.id, isActive: false, reason, note: note || undefined });
        toast.success(`${target.name}'s account is disabled`);
      } else {
        await setActive.mutateAsync({ id: target.id, isActive: true, note: note || undefined });
        toast.success(`${target.name}'s account is active again`);
      }
      close();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That didn't work. Try again.");
    }
  }

  const Icon = action === "disable" ? BanIcon : action === "enable" ? RefreshCwIcon : KeyRoundIcon;
  const iconTone = action === "disable" ? "bg-bad-bg text-bad-fg" : "bg-accent text-accent-foreground";

  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="sm:max-w-[480px]">
        {c && target && (
          <>
            <DialogHeader className="flex-row items-start gap-3 text-left">
              <div className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${iconTone}`}>
                <Icon className="size-4" />
              </div>
              <div className="grid gap-1.5">
                <DialogTitle>{c.title(target.name)}</DialogTitle>
                <DialogDescription>{c.body}</DialogDescription>
              </div>
            </DialogHeader>
            <div className="grid gap-4">
              {action === "disable" && (
                <div className="grid gap-1.5">
                  <Label htmlFor="reason">Reason</Label>
                  <Select value={reason} onValueChange={(v) => setReason(v as DisableReason)}>
                    <SelectTrigger id="reason" className="w-full">
                      <SelectValue placeholder="Choose a reason" />
                    </SelectTrigger>
                    <SelectContent>
                      {DISABLE_REASONS.map((r) => (
                        <SelectItem key={r} value={r}>
                          {moderationLabel(r)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="grid gap-1.5">
                <Label htmlFor="note">Note for the audit log {action !== "disable" && <span className="font-normal text-muted-foreground">(optional)</span>}</Label>
                <Textarea id="note" value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} placeholder="What happened, and what you checked" />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={close} disabled={busy}>
                Cancel
              </Button>
              <Button variant={action === "disable" ? "destructive" : "default"} onClick={submit} disabled={busy || (action === "disable" && !reason)}>
                {busy ? "Working…" : c.cta}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
