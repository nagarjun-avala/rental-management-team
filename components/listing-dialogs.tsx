"use client";
import { useState } from "react";
import { toast } from "sonner";
import { moderationLabel, TAKEDOWN_REASONS, type TakedownReason } from "@/contracts";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useListingAction, useTakedown } from "@/lib/queries";

export type ListingAction = "takedown" | "restore" | "dismiss";

const COPY: Record<ListingAction, { title: string; body: string; cta: string; done: string }> = {
  takedown: {
    title: "Take down this listing?",
    body: "It disappears from search straight away and the owner can't put it back live. The owner sees the reason you choose. Open reports are closed as actioned.",
    cta: "Take down",
    done: "Listing taken down",
  },
  restore: {
    title: "Restore this listing?",
    body: "It comes back as paused, so the owner decides when it goes live again.",
    cta: "Restore listing",
    done: "Listing restored as paused",
  },
  dismiss: {
    title: "Dismiss the open reports?",
    body: "The listing stays live. Use this when you've checked the listing and it's accurate.",
    cta: "Dismiss reports",
    done: "Reports dismissed",
  },
};

export function ListingActionDialog({
  action,
  listing,
  suggested,
  onClose,
}: {
  action: ListingAction | null;
  listing: { id: string; title: string } | null;
  suggested?: TakedownReason | null;
  onClose: () => void;
}) {
  const [reason, setReason] = useState<TakedownReason | "">("");
  const [note, setNote] = useState("");
  const takedown = useTakedown();
  const restore = useListingAction("restore");
  const dismiss = useListingAction("reports/dismiss");
  const busy = takedown.isPending || restore.isPending || dismiss.isPending;
  const c = action ? COPY[action] : null;
  const chosen = reason || suggested || "";

  const close = () => {
    setReason("");
    setNote("");
    onClose();
  };

  async function submit() {
    if (!action || !listing) return;
    try {
      if (action === "takedown") {
        if (!chosen) return;
        await takedown.mutateAsync({ id: listing.id, reason: chosen, note: note || undefined });
      } else if (action === "restore") {
        await restore.mutateAsync({ id: listing.id, note: note || undefined });
      } else {
        await dismiss.mutateAsync({ id: listing.id, note: note || undefined });
      }
      toast.success(c!.done);
      close();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That didn't work. Try again.");
    }
  }

  return (
    <Dialog open={!!action && !!listing} onOpenChange={(o) => !o && close()}>
      <DialogContent className="sm:max-w-[480px]">
        {c && listing && (
          <>
            <DialogHeader>
              <DialogTitle>{c.title}</DialogTitle>
              <DialogDescription>
                <span className="font-medium text-foreground">{listing.title}</span>. {c.body}
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4">
              {action === "takedown" && (
                <div className="grid gap-1.5">
                  <Label htmlFor="td-reason">Reason the owner will see</Label>
                  <Select value={chosen} onValueChange={(v) => setReason(v as TakedownReason)}>
                    <SelectTrigger id="td-reason" className="w-full">
                      <SelectValue placeholder="Choose a reason" />
                    </SelectTrigger>
                    <SelectContent>
                      {TAKEDOWN_REASONS.map((r) => (
                        <SelectItem key={r} value={r}>
                          {moderationLabel(r)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="grid gap-1.5">
                <Label htmlFor="td-note">
                  Note for the audit log <span className="font-normal text-muted-foreground">(admins only)</span>
                </Label>
                <Textarea id="td-note" value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} placeholder="What you checked" />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={close} disabled={busy}>
                Cancel
              </Button>
              <Button variant={action === "takedown" ? "destructive" : "default"} onClick={submit} disabled={busy || (action === "takedown" && !chosen)}>
                {busy ? "Working…" : c.cta}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
