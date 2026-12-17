import {
  BookOpenIcon,
  Building2Icon,
  ChartColumnIcon,
  GaugeIcon,
  IdCardIcon,
  LayoutDashboardIcon,
  ScaleIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
  StarIcon,
  UserCogIcon,
  UsersIcon,
  WalletIcon,
  type LucideIcon,
} from "lucide-react";
import type { AdminPermission, AdminStatsDTO } from "@/contracts";

export interface NavItem {
  href: string;
  /** Full name, used in breadcrumbs and menus. */
  label: string;
  /** Short name for the header tabs. */
  tab: string;
  icon: LucideIcon;
  count?: "reported" | "disputes" | "kyc" | "reviews";
  /** Hidden unless the admin's role has this permission. */
  needs?: AdminPermission;
  /** Lives under the "More" menu instead of a header tab. */
  more?: boolean;
}

export const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: "Platform",
    items: [
      { href: "/", label: "Overview", tab: "Overview", icon: LayoutDashboardIcon },
      { href: "/users", label: "Users", tab: "Users", icon: UsersIcon },
      { href: "/listings", label: "Listings", tab: "Listings", icon: Building2Icon, count: "reported" },
    ],
  },
  {
    group: "Trust and safety",
    items: [
      { href: "/kyc", label: "KYC review", tab: "KYC", icon: IdCardIcon, count: "kyc", needs: "kyc.read" },
      { href: "/disputes", label: "Disputes", tab: "Disputes", icon: ScaleIcon, count: "disputes", needs: "disputes.read" },
      { href: "/hometrust", label: "HomeTrust scores", tab: "HomeTrust", icon: GaugeIcon, needs: "scores.read" },
      { href: "/reviews", label: "Review moderation", tab: "Reviews", icon: StarIcon, count: "reviews", needs: "users.read" },
    ],
  },
  { group: "Money", items: [{ href: "/payments", label: "Payments and ledger", tab: "Payments", icon: WalletIcon, needs: "payments.read" }] },
  {
    group: "Insights",
    items: [
      { href: "/reports", label: "Reports", tab: "Reports", icon: ChartColumnIcon, needs: "reports.read" },
      { href: "/audit", label: "Audit log", tab: "Audit log", icon: BookOpenIcon, needs: "audit.read", more: true },
    ],
  },
  {
    group: "Settings",
    items: [
      { href: "/settings", label: "Platform settings", tab: "Settings", icon: SlidersHorizontalIcon, more: true },
      { href: "/team", label: "Admin team", tab: "Team", icon: ShieldCheckIcon, needs: "admins.manage", more: true },
      { href: "/account", label: "My account", tab: "Account", icon: UserCogIcon, more: true },
    ],
  },
];

export function isActive(path: string, href: string) {
  return href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`);
}

/** Items the admin's role can open, in menu order. */
export function visibleItems(permissions: readonly string[] | undefined) {
  return NAV.flatMap((g) => g.items).filter((it) => !it.needs || permissions?.includes(it.needs));
}

/** Badge count for a nav item; `hot` marks a queue past its target. */
export function navCount(stats: AdminStatsDTO | undefined, c: NavItem["count"]) {
  if (!stats || !c) return null;
  if (c === "kyc") return stats.kyc.pending ? { n: stats.kyc.pending, hot: stats.kyc.oldestWaitingHours >= 24 } : null;
  if (c === "reviews") return stats.reviews.openReports ? { n: stats.reviews.openReports, hot: true } : null;
  if (c === "disputes") return stats.disputes.open ? { n: stats.disputes.open, hot: stats.disputes.unassigned > 0 } : null;
  return stats.listings.reported ? { n: stats.listings.reported, hot: true } : null;
}
