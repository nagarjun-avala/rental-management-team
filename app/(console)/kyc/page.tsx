"use client";
import { useState } from "react";
import { AlertTriangleIcon, CheckIcon, ClockIcon, EyeIcon, FileTextIcon, IdCardIcon, ImageIcon, MessageSquareIcon, SearchIcon } from "lucide-react";
import { PageHeader, PhaseButton, SampleTag, UserAvatar } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DEMO_KYC_QUEUE } from "@/lib/demo";
import { cn } from "@/lib/utils";

function DocCard({ title, line1, line2, check, tone = "good", icon = "id" }: { title: string; line1?: string; line2?: string; check: string; tone?: "good" | "warn"; icon?: "id" | "selfie" }) {
  return (
    <div className="overflow-hidden rounded-xl border">
      <div className="flex h-36 items-center justify-center bg-gradient-to-br from-muted to-accent">
        {icon === "selfie" ? (
          <ImageIcon className="size-7 text-muted-foreground" />
        ) : (
          <div className="w-[78%] rounded-lg bg-card p-2.5 text-[11px] shadow-sm">
            <b>{title}</b>
            <div className="mt-1 text-muted-foreground">{line1}</div>
            <div className="mt-1.5 font-semibold tracking-wider tabular">{line2}</div>
          </div>
        )}
      </div>
      <div className="flex items-center gap-2 border-t px-3 py-2.5 text-[13px]">
        {icon === "selfie" ? <EyeIcon className="size-4" /> : <IdCardIcon className="size-4" />}
        {icon === "selfie" ? "Selfie" : title}
        <Badge variant={tone} className="ml-auto">
          {tone === "good" && <CheckIcon />} {check}
        </Badge>
      </div>
    </div>
  );
}

export default function KycPage() {
  const [sel, setSel] = useState(0);
  const p = DEMO_KYC_QUEUE[sel]!;
  return (
    <>
      <PageHeader
        title="KYC review"
        tag={<SampleTag phase={5} />}
        description="Check identity and ownership documents. Aadhaar is shown masked; the full number is never stored."
        actions={
          <Tabs defaultValue="pending" className="max-w-full min-w-0">
            <TabsList className="max-w-full justify-start overflow-x-auto">
              <TabsTrigger value="pending" className="px-3">Pending 42</TabsTrigger>
              <TabsTrigger value="info" className="px-3">Needs info 6</TabsTrigger>
              <TabsTrigger value="approved" className="px-3">Approved</TabsTrigger>
              <TabsTrigger value="rejected" className="px-3">Rejected</TabsTrigger>
            </TabsList>
          </Tabs>
        }
      />
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[340px_minmax(0,1fr)]">
        <Card className="gap-0 overflow-hidden py-0 shadow-none">
          <div className="border-b p-3">
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Search" className="pl-8" />
            </div>
          </div>
          {DEMO_KYC_QUEUE.map((k, i) => (
            <button
              key={k.name}
              type="button"
              onClick={() => setSel(i)}
              className={cn("flex w-full items-start gap-3 border-b px-4 py-3 text-left last:border-b-0 hover:bg-muted/50", i === sel && "bg-selected hover:bg-selected")}
            >
              <UserAvatar name={k.name} owner={k.role === "Owner"} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center">
                  <b className="font-semibold">{k.name}</b>
                  <Badge variant={k.tone} className="ml-auto text-[11px]">
                    <ClockIcon /> {k.waiting}
                  </Badge>
                </div>
                <div className="text-[13px] text-muted-foreground">
                  {k.role} · {k.docs}
                </div>
              </div>
            </button>
          ))}
        </Card>
        <Card className="gap-0 py-0 shadow-none">
          <div className="flex items-start gap-3 border-b p-5">
            <UserAvatar name={p.name} owner={p.role === "Owner"} className="size-11" />
            <div>
              <h3 className="text-lg font-semibold">{p.name}</h3>
              <div className="text-[13px] text-muted-foreground">
                {p.role} · submitted 3 Dec, 11:20 pm · first submission
              </div>
            </div>
            <Badge variant={p.tone} className="ml-auto">
              Waiting {p.waiting.replace("h", " hours")}
            </Badge>
          </div>
          <div className="flex flex-col gap-4 p-5">
            <div className="grid gap-3.5 md:grid-cols-3">
              <DocCard title="Aadhaar" line1={p.name} line2="XXXX XXXX 4821" check="DigiLocker" />
              <DocCard title="PAN" line1={p.name.toUpperCase()} line2="ABCPD••••K" check="Name match" />
              <DocCard title="Selfie" icon="selfie" check="94% face match" />
            </div>
            {p.role === "Owner" && (
              <>
                <div className="flex items-center gap-3 rounded-xl border px-4 py-3">
                  <div className="flex size-8 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                    <FileTextIcon className="size-4" />
                  </div>
                  <div className="flex-1">
                    <b className="font-semibold">Sale deed · Flat 1204, Prestige Lakeside, Whitefield</b>
                    <div className="text-[13px] text-muted-foreground">PDF · 14 pages · linked to property &quot;3BHK, Prestige Lakeside&quot;</div>
                  </div>
                  <Badge variant="warn">Name differs</Badge>
                </div>
                <div className="flex gap-2.5 rounded-xl bg-warn-bg px-3.5 py-3 text-[13px] text-warn-fg">
                  <AlertTriangleIcon className="mt-0.5 size-4 shrink-0" />
                  <span>
                    The deed is in the name of <b>Ramesh K Desai</b>. Ask for a power of attorney or a no-objection letter before approving ownership.
                  </span>
                </div>
              </>
            )}
            <dl className="grid grid-cols-[140px_1fr] gap-x-3 gap-y-2 text-[13.5px] md:grid-cols-[140px_1fr_140px_1fr]">
              <dt className="text-muted-foreground">Phone</dt>
              <dd className="font-medium">OTP verified</dd>
              <dt className="text-muted-foreground">Duplicate check</dt>
              <dd className="font-medium">No other account</dd>
              <dt className="text-muted-foreground">Prior rejections</dt>
              <dd className="font-medium">None</dd>
              <dt className="text-muted-foreground">Score effect</dt>
              <dd className="font-medium">Verification 40 → 96</dd>
            </dl>
            <Separator />
            <div className="flex flex-wrap items-center gap-2">
              <PhaseButton phase={5} variant="outline">
                <MessageSquareIcon /> Request more info
              </PhaseButton>
              <PhaseButton phase={5} variant="outline" className="text-bad-fg">
                Reject
              </PhaseButton>
              <span className="ml-auto text-[13px] text-muted-foreground">{p.role === "Owner" ? "2 of 3 checks passed" : "All checks passed"}</span>
              <PhaseButton phase={5}>
                <CheckIcon /> {p.role === "Owner" ? "Approve ID only" : "Approve"}
              </PhaseButton>
            </div>
          </div>
        </Card>
      </div>
    </>
  );
}
