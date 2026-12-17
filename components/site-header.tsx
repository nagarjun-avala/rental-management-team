"use client";
import { Fragment, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDownIcon, HouseIcon, LogOutIcon, MenuIcon, SearchIcon, UserCogIcon } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { moderationLabel } from "@/contracts";
import { logout } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { fmtCount, initials } from "@/lib/format";
import { useStats } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { useCrumbTail } from "./crumbs";
import { useSetHeroSlot } from "./hero";
import { NAV, isActive, navCount, visibleItems, type NavItem } from "./nav";
import { ThemeToggle } from "./theme";

function CountPill({ item }: { item: NavItem }) {
  const { data: stats } = useStats();
  const c = navCount(stats, item.count);
  if (!c) return null;
  return (
    <span className={cn("ml-1.5 rounded-full px-1.5 text-[10.5px] leading-[17px] font-bold tabular text-white", c.hot ? "bg-[#ff6b5e]" : "bg-[#ff8a5b]")}>
      {fmtCount(c.n)}
    </span>
  );
}

/** `notice` shows under the page title, e.g. the two-factor reminder. */
export function SiteHeader({ notice }: { notice?: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { admin } = useAuth();
  const [q, setQ] = useState("");
  const tail = useCrumbTail();
  const setSlot = useSetHeroSlot();

  const items = visibleItems(admin?.permissions);
  const tabs = items.filter((i) => !i.more);
  const more = items.filter((i) => i.more);
  const moreActive = more.find((i) => isActive(path, i.href));

  const group = NAV.find((g) => g.items.some((i) => isActive(path, i.href)));
  const item = group?.items.find((i) => isActive(path, i.href));
  const crumbs: { label: string; href?: string }[] = [];
  if (item && item.href !== "/") {
    crumbs.push({ label: "Admin", href: "/" });
    if (group && group.group !== "Platform") crumbs.push({ label: group.group });
    crumbs.push({ label: item.label, href: tail ? item.href : undefined });
    if (tail) crumbs.push({ label: tail });
  }

  const signOut = async () => {
    await logout();
    router.replace("/login");
  };

  return (
    <header className="hl-hero">
      <div className="mx-auto w-full max-w-[1600px] px-4 md:px-9">
        <div className="flex h-[68px] items-center gap-3 lg:gap-6">
          <Link href="/" className="flex shrink-0 items-center gap-2.5 font-extrabold tracking-tight">
            <span className="hl-glass flex size-8 items-center justify-center rounded-[10px]">
              <HouseIcon className="size-[17px]" />
            </span>
            <span className="text-base">HomeLedger</span>
          </Link>

          <nav aria-label="Main" className="hl-glass hidden items-center gap-0.5 rounded-xl p-1 xl:flex">
            {tabs.map((t) => {
              const on = isActive(path, t.href);
              return (
                <Link
                  key={t.href}
                  href={t.href}
                  aria-current={on ? "page" : undefined}
                  className={cn(
                    "flex items-center rounded-[9px] px-3 py-1.5 text-[13px] font-semibold whitespace-nowrap transition-colors",
                    on ? "bg-white text-[#0b1b3a]" : "text-white/75 hover:bg-white/10 hover:text-white",
                  )}
                >
                  {t.tab}
                  <CountPill item={t} />
                </Link>
              );
            })}
            {more.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger
                  className={cn(
                    "flex items-center gap-1 rounded-[9px] px-3 py-1.5 text-[13px] font-semibold outline-none",
                    moreActive ? "bg-white text-[#0b1b3a]" : "text-white/75 hover:bg-white/10 hover:text-white",
                  )}
                >
                  {moreActive?.tab ?? "More"} <ChevronDownIcon className="size-3.5" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-52">
                  {more.map((m) => (
                    <DropdownMenuItem key={m.href} asChild className={isActive(path, m.href) ? "bg-accent text-accent-foreground" : undefined}>
                      <Link href={m.href}>
                        <m.icon /> {m.label}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <form
              className="relative hidden w-56 md:block 2xl:w-72"
              onSubmit={(e) => {
                e.preventDefault();
                if (q.trim()) router.push(`/users?q=${encodeURIComponent(q.trim())}`);
              }}
            >
              <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-white/60" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Find a user"
                aria-label="Find a user by name, email or phone"
                className="hl-glass h-[38px] w-full rounded-[11px] pr-3 pl-9 text-sm text-white outline-none placeholder:text-white/60 focus:border-white/40"
              />
            </form>
            <ThemeToggle className="hl-glass size-[38px] rounded-[11px] border-0 shadow-none dark:bg-transparent" />

            <DropdownMenu>
              <DropdownMenuTrigger aria-label="Menu" className="hl-glass flex size-[38px] items-center justify-center rounded-[11px] outline-none xl:hidden">
                <MenuIcon className="size-[18px]" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="max-h-[80vh] min-w-60 overflow-y-auto">
                {NAV.map((g) => {
                  const gi = items.filter((i) => g.items.includes(i));
                  if (!gi.length) return null;
                  return (
                    <Fragment key={g.group}>
                      <DropdownMenuLabel className="text-xs text-muted-foreground">{g.group}</DropdownMenuLabel>
                      {gi.map((m) => (
                        <DropdownMenuItem key={m.href} asChild className={isActive(path, m.href) ? "bg-accent text-accent-foreground" : undefined}>
                          <Link href={m.href}>
                            <m.icon /> {m.label}
                            <span className="ml-auto">
                              <CountPill item={m} />
                            </span>
                          </Link>
                        </DropdownMenuItem>
                      ))}
                    </Fragment>
                  );
                })}
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="Your account"
                className="flex size-[38px] items-center justify-center rounded-[11px] bg-white text-[13px] font-extrabold text-[#0b1b3a] outline-none focus-visible:ring-2 focus-visible:ring-white/60"
              >
                {initials(admin?.name ?? "Admin")}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-60">
                <DropdownMenuLabel className="font-normal">
                  <div className="text-sm font-semibold">{admin?.name}</div>
                  <div className="text-xs text-muted-foreground">{admin?.email}</div>
                  <div className="mt-1 text-xs text-muted-foreground">{admin ? moderationLabel(admin.role) : ""}</div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => router.push("/account")}>
                  <UserCogIcon /> My account
                </DropdownMenuItem>
                <DropdownMenuItem onClick={signOut}>
                  <LogOutIcon /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <div className="pt-5 pb-20 md:pt-6">
          {crumbs.length > 0 && (
            <nav aria-label="Breadcrumb" className="mb-1.5 flex flex-wrap items-center gap-1.5 text-[12.5px] font-semibold text-white/60">
              {crumbs.map((c, i) => (
                <Fragment key={i}>
                  {i > 0 && <span aria-hidden>/</span>}
                  {c.href ? (
                    <Link href={c.href} className="hover:text-white">
                      {c.label}
                    </Link>
                  ) : (
                    <span className={i === crumbs.length - 1 ? "text-white" : undefined}>{c.label}</span>
                  )}
                </Fragment>
              ))}
            </nav>
          )}
          {/* Pages render their PageHeader here. When a page has none, show the section name instead. */}
          <div ref={setSlot} className="peer" />
          <h1 className="hidden text-[28px] leading-tight font-extrabold tracking-tight peer-empty:block md:text-[30px]">{tail ?? item?.label ?? "Overview"}</h1>
          {notice && <div className="mt-5 text-foreground empty:hidden">{notice}</div>}
        </div>
      </div>
    </header>
  );
}
