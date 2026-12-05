"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

/** Lets a detail page add its own last breadcrumb (e.g. the user's name). */
const Ctx = createContext<{ tail: string | null; setTail: (t: string | null) => void }>({ tail: null, setTail: () => undefined });

export function CrumbProvider({ children }: { children: ReactNode }) {
  const [tail, setTail] = useState<string | null>(null);
  return <Ctx.Provider value={{ tail, setTail }}>{children}</Ctx.Provider>;
}

export const useCrumbTail = () => useContext(Ctx).tail;

export function useSetCrumb(label: string | null | undefined) {
  const { setTail } = useContext(Ctx);
  useEffect(() => {
    setTail(label ?? null);
    return () => setTail(null);
  }, [label, setTail]);
}
