"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ChevronDown, Loader2, Lock } from "lucide-react";
import type { MouseEvent } from "react";
import { toast } from "sonner";
import { icons } from "./icons";
import { cn } from "@/lib/utils";
import { isRoutePermitted } from "@/lib/menu-catalogue";

export interface NavItem {
  label: string;
  href: string;
  icon: string;
  children?: readonly { label: string; href: string }[];
}

export function Sidebar({
  items,
  isAdmin,
  userRole,
  allowedRoutes,
  workspaceLabel,
  workspaceDescription,
  pendingHref,
  onNavigate,
}: {
  items: readonly NavItem[];
  isAdmin: boolean;
  userRole?: string;
  allowedRoutes?: string[] | null;
  workspaceLabel?: string;
  workspaceDescription?: string;
  pendingHref?: string | null;
  onNavigate?: (href: string, event: MouseEvent<HTMLAnchorElement>) => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentPath = pathname ?? "";
  const currentTab = searchParams?.get("tab");
  const currentFullUrl = currentTab ? `${currentPath}?tab=${currentTab}` : currentPath;

  return (
    <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[hsl(222.2,47.4%,11.2%)] text-white">
      <div className="flex h-16 items-center gap-3 px-6 border-b border-white/10">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white overflow-hidden">
          <Image src="/harmoni-logo.png" alt="Harmoni logo" width={40} height={40} className="h-full w-full object-contain" />
        </div>
        <div className="leading-tight ml-1">
          <p className="text-sm font-bold">Harmoni</p>
          <p className="text-[11px] text-white/60">Human Resources Monitoring</p>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-white/40">
          {workspaceLabel ?? (isAdmin ? "HR Workspace" : "My Probation")}
        </p>
        {items.map((item) => {
          const Icon = icons[item.icon] ?? icons.LayoutDashboard;
          const hasDeeperSibling = items.some(
            (other) => other.href !== item.href && other.href.startsWith(item.href + "/")
          );
          const active = hasDeeperSibling
            ? currentPath === item.href
            : currentPath === item.href || currentPath.startsWith(item.href + "/");
          const pending = pendingHref === item.href;
          const permitted = isRoutePermitted(item.href, userRole, allowedRoutes);

          if (!permitted) {
            return (
              <div
                key={item.href}
                onClick={() => toast.error(`Menu "${item.label}" terkunci untuk akun Anda. Hubungi Super Admin.`)}
                className="flex min-h-10 items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-white/35 opacity-50 cursor-not-allowed select-none transition-colors hover:bg-white/5"
                title="Menu Terkunci - Tidak memiliki izin akses"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <Icon className="h-4.5 w-4.5 shrink-0 text-white/30" />
                  <span className="truncate line-through decoration-white/30">{item.label}</span>
                </div>
                <Lock className="h-3.5 w-3.5 shrink-0 text-amber-400/80" />
              </div>
            );
          }

          const hasChildren = Boolean(item.children && item.children.length > 0);
          return (
            <div key={item.href} className="space-y-1">
              <Link
                href={item.href}
                onClick={(event: MouseEvent<HTMLAnchorElement>) => onNavigate?.(item.href, event)}
                aria-busy={pending}
                className={cn(
                  "flex min-h-10 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  active ? "bg-primary text-white" : "text-white/70 hover:bg-white/10 hover:text-white",
                  pending && !active && "bg-white/10 text-white"
                )}
              >
                <Icon className="h-4.5 w-4.5 shrink-0" />
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                {pending && <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />}
                {!pending && hasChildren && (
                  <ChevronDown
                    className={cn(
                      "h-3.5 w-3.5 shrink-0 transition-transform duration-300 ease-out",
                      active ? "rotate-180 text-white" : "text-white/50"
                    )}
                  />
                )}
              </Link>
              {hasChildren && (
                <div
                  className={cn(
                    "grid transition-all duration-300 ease-out",
                    active ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0 pointer-events-none"
                  )}
                >
                  <div className="overflow-hidden">
                    <div className="ml-4 space-y-0.5 border-l border-white/15 pl-3 py-1">
                      {item.children!.map((child) => {
                        const childActive = currentFullUrl === child.href;
                        return (
                          <Link
                            key={child.href}
                            href={child.href}
                            onClick={(event: MouseEvent<HTMLAnchorElement>) => onNavigate?.(child.href, event)}
                            className={cn(
                              "flex items-center rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors duration-150",
                              childActive
                                ? "bg-white/15 text-white font-semibold"
                                : "text-white/65 hover:bg-white/10 hover:text-white"
                            )}
                          >
                            <span className="truncate">{child.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10">
        <div className="rounded-lg bg-white/5 p-3">
          <p className="text-[11px] font-medium text-white/80">
            {workspaceLabel ?? (isAdmin ? "Harmoni Workspace" : "Probation Period")}
          </p>
          <p className="text-xs text-white/50">
            {workspaceDescription ?? (isAdmin ? "Employee & probation monitoring" : "100-day monitoring")}
          </p>
        </div>
      </div>
    </aside>
  );
}
