"use client";
import { Fragment, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { SearchIcon } from "lucide-react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { ThemeToggle } from "./theme";
import { NAV, isActive } from "./app-sidebar";
import { useCrumbTail } from "./crumbs";

export function SiteHeader() {
  const path = usePathname();
  const router = useRouter();
  const [q, setQ] = useState("");
  const tail = useCrumbTail();

  const group = NAV.find((g) => g.items.some((i) => isActive(path, i.href)));
  const item = group?.items.find((i) => isActive(path, i.href));
  const crumbs: { label: string; href?: string }[] = [{ label: "Admin", href: "/" }];
  if (item && item.href !== "/") {
    if (group && group.group !== "Platform") crumbs.push({ label: group.group });
    crumbs.push({ label: item.label, href: item.href });
  } else crumbs.push({ label: "Overview" });
  if (tail) crumbs.push({ label: tail });

  return (
    <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-3 border-b bg-card px-4 md:px-6">
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="data-[orientation=vertical]:h-5" />
      <Breadcrumb>
        <BreadcrumbList>
          {crumbs.map((c, i) => {
            const last = i === crumbs.length - 1;
            return (
              <Fragment key={i}>
                <BreadcrumbItem>
                  {last ? (
                    <BreadcrumbPage>{c.label}</BreadcrumbPage>
                  ) : c.href ? (
                    <BreadcrumbLink asChild>
                      <Link href={c.href}>{c.label}</Link>
                    </BreadcrumbLink>
                  ) : (
                    <span>{c.label}</span>
                  )}
                </BreadcrumbItem>
                {!last && <BreadcrumbSeparator />}
              </Fragment>
            );
          })}
        </BreadcrumbList>
      </Breadcrumb>
      <form
        className="relative ml-auto hidden w-72 md:block"
        onSubmit={(e) => {
          e.preventDefault();
          if (q.trim()) router.push(`/users?q=${encodeURIComponent(q.trim())}`);
        }}
      >
        <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a user by name, email or phone" className="bg-background pl-8" aria-label="Find a user" />
      </form>
      <ThemeToggle />
    </header>
  );
}
