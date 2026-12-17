"use client";
import { createContext, useContext, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * The console header is a gradient band; each page's title, description and actions render inside it.
 * The header owns a slot element and pages portal their PageHeader into it.
 */
const Ctx = createContext<{ slot: HTMLElement | null; setSlot: (el: HTMLElement | null) => void }>({ slot: null, setSlot: () => undefined });

export function HeroProvider({ children }: { children: ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  return <Ctx.Provider value={{ slot, setSlot }}>{children}</Ctx.Provider>;
}

export const useSetHeroSlot = () => useContext(Ctx).setSlot;

/** Renders children in the header band; outside the console (no header) renders them in place. */
export function InHero({ children }: { children: ReactNode }) {
  const { slot } = useContext(Ctx);
  return slot ? createPortal(children, slot) : null;
}
