"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { AdminDTO, AdminPermission } from "@/contracts";
import { PageLoader } from "@/components/loading";
import { onSession, refreshSession } from "./api";

interface AuthState {
  admin: AdminDTO | null;
  ready: boolean;
}
const Ctx = createContext<AuthState>({ admin: null, ready: false });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ admin: null, ready: false });
  useEffect(() => {
    const off = onSession((r) => setState({ admin: r?.admin ?? null, ready: true }));
    refreshSession().then((r) => setState({ admin: r?.admin ?? null, ready: true }));
    return () => {
      off();
    };
  }, []);
  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);

/**
 * Whether the signed-in admin's role allows an action. The server enforces the same permissions;
 * this only hides buttons the admin couldn't use.
 */
export function useCan(p: AdminPermission) {
  const { admin } = useAuth();
  return !!admin?.permissions.includes(p);
}

/** Renders children only for a signed-in admin; otherwise sends them to /login?next=... */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const { admin, ready } = useAuth();
  const router = useRouter();
  const path = usePathname();
  useEffect(() => {
    if (ready && !admin) router.replace(`/login?next=${encodeURIComponent(path)}`);
  }, [ready, admin, router, path]);
  if (!ready || !admin) return <PageLoader name="HomeLedger Admin" label="Loading the console" />;
  return <>{children}</>;
}

/** Shown in place of a page the admin's role can't open. */
export function RequirePermission({ p, children }: { p: AdminPermission; children: ReactNode }) {
  const can = useCan(p);
  if (!can)
    return (
      <div className="mx-auto max-w-md p-10 text-center">
        <h1 className="text-lg font-semibold">Not available for your role</h1>
        <p className="mt-1 text-sm text-muted-foreground">Ask a super admin if you need access to this page.</p>
      </div>
    );
  return <>{children}</>;
}
