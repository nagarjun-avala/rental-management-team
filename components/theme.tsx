"use client";
import { useEffect, useState } from "react";
import { MoonIcon, SunIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

const KEY = "hl-admin-theme";

/** Runs before paint (inlined in <head>) so the saved theme applies without a flash. */
export const themeScript = `(function(){try{var t=localStorage.getItem('${KEY}');if(!t)t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';if(t==='dark')document.documentElement.classList.add('dark')}catch(e){}})()`;

export function useThemeMode() {
  const [mode, setMode] = useState<"light" | "dark">("light");
  useEffect(() => {
    const read = () => setMode(document.documentElement.classList.contains("dark") ? "dark" : "light");
    read();
    const obs = new MutationObserver(read);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => obs.disconnect();
  }, []);
  const toggle = () => {
    const next = mode === "dark" ? "light" : "dark";
    document.documentElement.classList.toggle("dark", next === "dark");
    localStorage.setItem(KEY, next);
  };
  return { mode, toggle };
}

export function ThemeToggle({ className }: { className?: string }) {
  const { mode, toggle } = useThemeMode();
  const next = mode === "dark" ? "light" : "dark";
  return (
    <Button variant="outline" size="icon" className={className} aria-label={`Switch to ${next} mode`} title={`Switch to ${next} mode`} onClick={toggle}>
      {mode === "dark" ? <SunIcon /> : <MoonIcon />}
    </Button>
  );
}
