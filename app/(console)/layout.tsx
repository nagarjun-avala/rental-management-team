"use client";
import type { ReactNode } from "react";
import { AppSidebar } from "@/components/app-sidebar";
import { CrumbProvider } from "@/components/crumbs";
import { SiteHeader } from "@/components/site-header";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { RequireAdmin } from "@/lib/auth";

export default function ConsoleLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAdmin>
      <CrumbProvider>
        <SidebarProvider>
          <AppSidebar />
          <SidebarInset className="min-w-0">
            <SiteHeader />
            <div className="flex flex-col gap-5 px-4 pt-7 pb-10 md:px-8">{children}</div>
          </SidebarInset>
        </SidebarProvider>
      </CrumbProvider>
    </RequireAdmin>
  );
}
