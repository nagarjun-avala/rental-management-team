"use client";
import { Building2Icon, ClockIcon, DownloadIcon, GaugeIcon, IdCardIcon, ScaleIcon, UsersIcon, WalletIcon } from "lucide-react";
import { PageHeader, PhaseButton, SampleTag } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DEMO_CITY_PERF, DEMO_REPORTS, DEMO_SCHEDULED } from "@/lib/demo";

const ICONS = { collections: WalletIcon, occupancy: Building2Icon, kyc: IdCardIcon, disputes: ScaleIcon, fairness: GaugeIcon, growth: UsersIcon };

export default function ReportsPage() {
  return (
    <>
      <PageHeader
        title="Reports"
        tag={<SampleTag phase={5} />}
        description="Ready-made reports for finance, operations and compliance. Download as CSV or PDF, or schedule by email."
      />
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {DEMO_REPORTS.map((r) => {
          const Icon = ICONS[r.key];
          return (
            <Card key={r.key} className="gap-0 px-5 py-[18px] shadow-none">
              <div className="flex items-center">
                <div className="flex size-8 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                  <Icon className="size-4" />
                </div>
                <Badge variant="outline" className="ml-auto">
                  {r.tag}
                </Badge>
              </div>
              <b className="mt-3 text-[15px]">{r.title}</b>
              <div className="mt-1 min-h-10 text-[13px] text-muted-foreground">{r.body}</div>
              <div className="mt-3 flex gap-2">
                <PhaseButton phase={5} variant="outline" size="sm">
                  <DownloadIcon /> Download
                </PhaseButton>
                <PhaseButton phase={5} variant="ghost" size="sm">
                  <ClockIcon /> Schedule
                </PhaseButton>
              </div>
            </Card>
          );
        })}
      </div>
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>City performance, November</CardTitle>
            <CardDescription>Collections and occupancy by city</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>City</TableHead>
                  <TableHead className="text-right">Active leases</TableHead>
                  <TableHead className="text-right">Rent billed</TableHead>
                  <TableHead className="text-right">On time</TableHead>
                  <TableHead className="text-right">Occupancy</TableHead>
                  <TableHead className="text-right">Days to let</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {DEMO_CITY_PERF.map(([city, ...rest]) => (
                  <TableRow key={city}>
                    <TableCell className="font-semibold">{city}</TableCell>
                    {rest.map((v, i) => (
                      <TableCell key={i} className="text-right tabular">
                        {v}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>Scheduled</CardTitle>
            <CardDescription>Sent by email</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3.5">
            {DEMO_SCHEDULED.map((s) => (
              <div key={s.title} className="flex items-center gap-3">
                <div className="flex-1">
                  <b className="text-[13.5px] font-semibold">{s.title}</b>
                  <div className="text-[13px] text-muted-foreground">{s.when}</div>
                </div>
                <Switch defaultChecked={s.on} aria-label={`Schedule for ${s.title}`} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
