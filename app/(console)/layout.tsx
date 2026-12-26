"use client";
import type { ReactNode } from "react";
import { CrumbProvider } from "@/components/crumbs";
import { HeroProvider } from "@/components/hero";
import { SiteHeader } from "@/components/site-header";
import { VersionFooter } from "@/components/version-footer";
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
        <HeroProvider>
          <div className="min-h-svh">
            <SiteHeader notice={admin && <TwoFactorNudge admin={admin} />} />
            {/* Pulled up so the first cards overlap the bottom of the gradient header. */}
            <main className="relative mx-auto -mt-14 flex w-full max-w-[1600px] min-w-0 flex-col gap-5 px-4 pb-10 md:px-9">
              {children}
            </main>
            <VersionFooter />
          </div>
        </HeroProvider>
      </CrumbProvider>
    </>
  );
}
