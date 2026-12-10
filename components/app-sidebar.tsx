"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpenIcon,
  Building2Icon,
  ChartColumnIcon,
  ChevronsUpDownIcon,
  GaugeIcon,
  HouseIcon,
  IdCardIcon,
  LayoutDashboardIcon,
  LogOutIcon,
  ScaleIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
  StarIcon,
  UserCogIcon,
  UsersIcon,
  WalletIcon,
  type LucideIcon,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { moderationLabel, type AdminPermission } from "@/contracts";
import { logout } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { fmtCount } from "@/lib/format";
import { useStats } from "@/lib/queries";
import { UserAvatar } from "./common";

interface Item {
  href: string;
  label: string;
  icon: LucideIcon;
  count?: "users" | "reported" | "disputes" | "kyc" | "reviews";
  /** Hidden unless the admin's role has this permission. */
  needs?: AdminPermission;
}

export const NAV: { group: string; items: Item[] }[] = [
  {
    group: "Platform",
    items: [
      { href: "/", label: "Overview", icon: LayoutDashboardIcon },
      { href: "/users", label: "Users", icon: UsersIcon, count: "users" },
      { href: "/listings", label: "Listings", icon: Building2Icon, count: "reported" },
    ],
  },
  {
    group: "Trust and safety",
    items: [
      { href: "/kyc", label: "KYC review", icon: IdCardIcon, count: "kyc", needs: "kyc.read" },
      { href: "/disputes", label: "Disputes", icon: ScaleIcon, count: "disputes", needs: "disputes.read" },
      { href: "/hometrust", label: "HomeTrust scores", icon: GaugeIcon, needs: "scores.read" },
      { href: "/reviews", label: "Review moderation", icon: StarIcon, count: "reviews", needs: "users.read" },
    ],
  },
  { group: "Money", items: [{ href: "/payments", label: "Payments and ledger", icon: WalletIcon, needs: "payments.read" }] },
  {
    group: "Insights",
    items: [
      { href: "/reports", label: "Reports", icon: ChartColumnIcon, needs: "reports.read" },
      { href: "/audit", label: "Audit log", icon: BookOpenIcon, needs: "audit.read" },
    ],
  },
  {
    group: "Settings",
    items: [
      { href: "/settings", label: "Platform settings", icon: SlidersHorizontalIcon },
      { href: "/team", label: "Admin team", icon: ShieldCheckIcon, needs: "admins.manage" },
      { href: "/account", label: "My account", icon: UserCogIcon },
    ],
  },
];

export function isActive(path: string, href: string) {
  return href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`);
}

export function AppSidebar() {
  const path = usePathname();
  const router = useRouter();
  const { admin } = useAuth();
  const { data: stats } = useStats();

  const countFor = (c: Item["count"]) => {
    if (!stats || !c) return null;
    if (c === "users") return { n: stats.users.owners + stats.users.tenants, hot: false };
    if (c === "kyc") return stats.kyc.pending ? { n: stats.kyc.pending, hot: stats.kyc.oldestWaitingHours >= 24 } : null;
    if (c === "reviews") return stats.reviews.openReports ? { n: stats.reviews.openReports, hot: true } : null;
    if (c === "disputes") return stats.disputes.open ? { n: stats.disputes.open, hot: stats.disputes.unassigned > 0 } : null;
    return stats.listings.reported ? { n: stats.listings.reported, hot: true } : null;
  };

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href="/">
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                  <HouseIcon className="size-[18px]" />
                </div>
                <div className="grid flex-1 text-left leading-tight">
                  <span className="truncate text-base font-semibold tracking-tight">HomeLedger</span>
                  <span className="truncate text-xs text-muted-foreground">Admin console</span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        {NAV.map((g) => ({ ...g, items: g.items.filter((it) => !it.needs || admin?.permissions.includes(it.needs)) }))
          .filter((g) => g.items.length > 0)
          .map((g) => (
          <SidebarGroup key={g.group}>
            <SidebarGroupLabel>{g.group}</SidebarGroupLabel>
            <SidebarMenu>
              {g.items.map((it) => {
                const c = countFor(it.count);
                return (
                  <SidebarMenuItem key={it.href}>
                    <SidebarMenuButton asChild isActive={isActive(path, it.href)} tooltip={it.label}>
                      <Link href={it.href}>
                        <it.icon />
                        <span>{it.label}</span>
                      </Link>
                    </SidebarMenuButton>
                    {c && (
                      <SidebarMenuBadge className={c.hot ? "bg-bad-bg text-bad-fg" : "bg-muted text-muted-foreground"}>{fmtCount(c.n)}</SidebarMenuBadge>
                    )}
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton size="lg" className="data-[state=open]:bg-sidebar-accent">
                  <UserAvatar name={admin?.name ?? "Admin"} owner className="rounded-lg" />
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-semibold">{admin?.name}</span>
                    <span className="truncate text-xs text-muted-foreground">{admin ? moderationLabel(admin.role) : ""}</span>
                  </div>
                  <ChevronsUpDownIcon className="ml-auto size-4" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="start" className="w-(--radix-dropdown-menu-trigger-width) min-w-56">
                <DropdownMenuLabel className="font-normal">
                  <div className="text-sm font-semibold">{admin?.name}</div>
                  <div className="text-xs text-muted-foreground">{admin?.email}</div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => router.push("/account")}>
                  <UserCogIcon /> My account
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={async () => {
                    await logout();
                    router.replace("/login");
                  }}
                >
                  <LogOutIcon /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
