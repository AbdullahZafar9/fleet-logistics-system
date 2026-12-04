"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowUpRight,
  BarChart3,
  Bell,
  ChevronDown,
  Fuel,
  LayoutDashboard,
  LogOut,
  MapPinned,
  Menu,
  Route,
  ShieldCheck,
  Truck,
  UserCog,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Avatar } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { ROLE_META } from "@/lib/format";
import type { SessionRole } from "@/lib/jwt";

type NavItem = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles?: SessionRole[];
  section: "Operations" | "Fleet" | "Insights" | "Administration";
};

const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard, section: "Operations" },
  { href: "/trips", label: "Trips", icon: Route, section: "Operations" },
  { href: "/map", label: "Live map", icon: MapPinned, section: "Operations" },
  {
    href: "/vehicles",
    label: "Vehicles",
    icon: Truck,
    section: "Fleet",
    roles: ["ADMIN", "DISPATCHER"],
  },
  {
    href: "/drivers",
    label: "Drivers",
    icon: Users,
    section: "Fleet",
    roles: ["ADMIN", "DISPATCHER"],
  },
  { href: "/fuel", label: "Fuel logs", icon: Fuel, section: "Fleet" },
  {
    href: "/maintenance",
    label: "Maintenance",
    icon: Wrench,
    section: "Fleet",
    roles: ["ADMIN", "DISPATCHER"],
  },
  {
    href: "/reports",
    label: "Reports",
    icon: BarChart3,
    section: "Insights",
    roles: ["ADMIN", "DISPATCHER"],
  },
  {
    href: "/users",
    label: "Users & roles",
    icon: UserCog,
    section: "Administration",
    roles: ["ADMIN"],
  },
];

const PAGE_TITLES: Record<string, string> = {
  dashboard: "Operations overview",
  trips: "Trips & dispatch",
  map: "Live fleet map",
  vehicles: "Vehicle registry",
  drivers: "Driver roster",
  fuel: "Fuel logs",
  maintenance: "Maintenance",
  reports: "Reports & exports",
  users: "Users & roles",
  notifications: "Notifications",
};

const SECTIONS = ["Operations", "Fleet", "Insights", "Administration"] as const;

type AppShellProps = {
  user: { id: string; name: string; email: string; role: SessionRole };
  unreadCount: number;
  children: React.ReactNode;
};

export function AppShell({ user, unreadCount, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const visibleItems = NAV_ITEMS.filter((item) => !item.roles || item.roles.includes(user.role));
  const segments = pathname.split("/").filter(Boolean);
  const pageTitle = PAGE_TITLES[segments[0] ?? "dashboard"] ?? "FleetFlow";
  const roleMeta = ROLE_META[user.role];

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    toast.success("Signed out safely.");
    router.push("/login");
    router.refresh();
  }

  const sidebar = (
    <div className="flex h-full flex-col bg-slate-950">
      <div className="flex h-16 items-center justify-between border-b border-white/5 px-5">
        <Link href="/dashboard" className="flex items-center gap-2.5" onClick={() => setMobileOpen(false)}>
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-amber-500 text-slate-950">
            <Truck className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-semibold tracking-tight text-white">FleetFlow</p>
            <p className="text-[9px] font-medium uppercase tracking-[0.22em] text-amber-400/80">
              Control room
            </p>
          </div>
        </Link>
        <button
          type="button"
          className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-5">
        {SECTIONS.map((section) => {
          const items = visibleItems.filter((item) => item.section === section);
          if (!items.length) return null;

          return (
            <div key={section}>
              <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                {section}
              </p>
              <ul className="space-y-0.5">
                {items.map((item) => {
                  const active =
                    item.href === "/dashboard"
                      ? pathname === "/dashboard"
                      : pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        className={cn(
                          "group flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors",
                          active
                            ? "bg-amber-500 text-slate-950 shadow-sm"
                            : "text-slate-400 hover:bg-white/[0.06] hover:text-white",
                        )}
                      >
                        <item.icon
                          className={cn(
                            "h-4 w-4",
                            active ? "text-slate-950" : "text-slate-500 group-hover:text-amber-400",
                          )}
                        />
                        <span className="flex-1">{item.label}</span>
                        {item.href === "/trips" ? (
                          <ArrowUpRight
                            className={cn(
                              "h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100",
                              active && "text-slate-900",
                            )}
                          />
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-white/5 p-3">
        <Link
          href="/notifications"
          onClick={() => setMobileOpen(false)}
          className="mb-2 flex items-center justify-between rounded-lg px-3 py-2 text-[13px] font-medium text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-white"
        >
          <span className="flex items-center gap-2.5">
            <Bell className="h-4 w-4 text-slate-500" />
            Notifications
          </span>
          {unreadCount > 0 ? (
            <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
              {unreadCount}
            </span>
          ) : null}
        </Link>

        <div className="rounded-xl border border-white/5 bg-white/[0.03] p-3">
          <div className="flex items-center gap-2.5">
            <Avatar name={user.name} className="h-8 w-8" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">{user.name}</p>
              <p className="truncate text-[10px] text-slate-500">{user.email}</p>
            </div>
          </div>
          <div className="mt-2.5 flex items-center justify-between">
            <span
              className={cn(
                "rounded-full border px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide",
                roleMeta?.className,
              )}
            >
              {roleMeta?.label ?? user.role}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500 transition-colors hover:text-rose-400"
            >
              <LogOut className="h-3 w-3" /> Sign out
            </button>
          </div>
        </div>
        <p className="mt-3 px-2 text-[9px] uppercase tracking-wider text-slate-600">
          FleetFlow v1.0 · Demo workspace
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{sidebar}</aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          />
          <aside className="absolute inset-y-0 left-0 w-72 shadow-2xl">{sidebar}</aside>
        </div>
      ) : null}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-slate-400">
                FleetFlow / {segments[0] ?? "dashboard"}
              </p>
              <h2 className="text-sm font-semibold text-slate-900">{pageTitle}</h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700 sm:inline-flex">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
              Live operations
            </span>

            <Link
              href="/notifications"
              className="relative rounded-lg border border-slate-200 bg-white p-2 text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 ? (
                <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              ) : null}
            </Link>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white py-1 pl-1 pr-2 transition-colors hover:bg-slate-50"
                >
                  <Avatar name={user.name} className="h-7 w-7" />
                  <span className="hidden text-left sm:block">
                    <span className="block max-w-32 truncate text-xs font-semibold text-slate-800">
                      {user.name}
                    </span>
                    <span className="block text-[9px] uppercase tracking-wide text-slate-400">
                      {roleMeta?.label ?? user.role}
                    </span>
                  </span>
                  <ChevronDown className="h-3 w-3 text-slate-400" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>Signed in as</DropdownMenuLabel>
                <div className="px-2 pb-2">
                  <p className="truncate text-sm font-medium text-slate-900">{user.name}</p>
                  <p className="truncate text-xs text-slate-500">{user.email}</p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/notifications">
                    <Bell className="h-4 w-4" /> Notifications
                    {unreadCount > 0 ? (
                      <span className="ml-auto rounded-full bg-amber-100 px-1.5 text-[10px] font-semibold text-amber-700">
                        {unreadCount}
                      </span>
                    ) : null}
                  </Link>
                </DropdownMenuItem>
                {user.role === "ADMIN" ? (
                  <DropdownMenuItem asChild>
                    <Link href="/users">
                      <ShieldCheck className="h-4 w-4" /> Manage access
                    </Link>
                  </DropdownMenuItem>
                ) : null}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={handleLogout}
                  className="text-rose-600 focus:bg-rose-50 focus:text-rose-700"
                >
                  <LogOut className="h-4 w-4" /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
