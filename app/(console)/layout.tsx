"use client";
import type { ReactNode } from "react";
import { AppSidebar } from "@/components/app-sidebar";
import { CrumbProvider } from "@/components/crumbs";
import { SiteHeader } from "@/components/site-header";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { ForcedPasswordChange, TwoFactorNudge } from "@/components/security";
import { RequireAdmin, useAuth } from "@/lib/auth";

export default function ConsoleLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAdmin>
      <Console>{children}</Console>
    </RequireAdmin>
  );
}

function Console({ children }: { children: ReactNode }) {
  const { admin } = useAuth();
  // Signed in with a first or temporary password from a super admin: nothing else works until it's replaced (the server enforces this too).
  if (admin?.mustChangePassword) return <ForcedPasswordChange admin={admin} />;
  return (
    <>
      <CrumbProvider>
        <SidebarProvider>
          <AppSidebar />
          <SidebarInset className="min-w-0">
            <SiteHeader />
            <div className="flex flex-col gap-5 px-4 pt-7 pb-10 md:px-8">
              {admin && <TwoFactorNudge admin={admin} />}
              {children}
            </div>
          </SidebarInset>
        </SidebarProvider>
      </CrumbProvider>
    </>
  );
}
