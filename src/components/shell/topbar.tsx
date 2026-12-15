"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import type { MouseEvent } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Lock, LogOut, MenuSquare, Settings, ShieldCheck, UserCircle } from "lucide-react";
import { getInitials } from "@/lib/utils";
import type { NavItem } from "./sidebar";
import { icons } from "./icons";
import { ROLE, ROLE_LABELS, getDefaultDestination, isAdmin } from "@/lib/roles";
import { isRoutePermitted } from "@/lib/menu-catalogue";

interface TopbarProps {
  user: { name: string; email: string; role: string; allowedRoutes?: string[] | null };
  items: readonly NavItem[];
  onNavigate?: (href: string, event: MouseEvent<HTMLAnchorElement>) => void;
}

export function Topbar({ user, items, onNavigate }: TopbarProps) {
  const pathname = usePathname();
  const currentPath = pathname ?? "";
  const current = [...items]
    .sort((a, b) => b.href.length - a.href.length)
    .find((i) => currentPath === i.href || currentPath.startsWith(i.href + "/"));
  const adminUser = isAdmin(user.role);
  const isSuper = user.role === ROLE.SUPER_ADMIN;
  const roleLabel = adminUser
    ? (ROLE_LABELS[user.role as keyof typeof ROLE_LABELS] ?? user.role)
    : "Karyawan";
  const hasAssignedMenus = Array.isArray(user.allowedRoutes) && user.allowedRoutes.length > 0;
  const hasLeaderWorkspaces = user.role === ROLE.MANAGER || hasAssignedMenus;

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-background/95 backdrop-blur px-4 lg:px-8">
      <div className="relative z-10 flex-1 min-w-0">
        <h1 className="text-base font-semibold truncate">{current?.label ?? "Dashboard"}</h1>
      </div>

      {/* Mobile nav dropdown */}
      <div className="lg:hidden shrink-0">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="gap-1.5">
              {(() => {
                const c = current;
                const Icon = (c?.icon ? icons[c.icon] : null) ?? icons.LayoutDashboard;
                return <Icon className="h-4 w-4" />;
              })()}
              <span className="sr-only">Menu</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            {items.map((item) => {
              const Icon = (item.icon ? icons[item.icon] : null) ?? icons.LayoutDashboard;
              const permitted = isRoutePermitted(item.href, user.role, user.allowedRoutes);

              if (!permitted) {
                return (
                  <DropdownMenuItem key={item.href} disabled className="opacity-50 text-slate-400 flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <Icon className="h-4 w-4 text-slate-400" />
                      <span className="line-through">{item.label}</span>
                    </span>
                    <Lock className="h-3 w-3 text-amber-500" />
                  </DropdownMenuItem>
                );
              }

              return (
                <DropdownMenuItem key={item.href} asChild>
                  <Link href={item.href} onClick={(event: MouseEvent<HTMLAnchorElement>) => onNavigate?.(item.href, event)} className="cursor-pointer">
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="min-w-0 shrink-0 gap-2 overflow-hidden rounded-full px-2 hover:bg-accent/70 data-[state=open]:bg-accent/70"
              aria-label="Buka menu akun"
            >
              <Avatar className="h-8 w-8 shrink-0">
                <AvatarFallback className="bg-primary/15 text-primary text-xs">
                  {getInitials(user.name)}
                </AvatarFallback>
              </Avatar>
              <div className="hidden min-w-0 sm:flex flex-col items-start leading-tight">
                <span className="max-w-[11rem] truncate text-sm font-medium">{user.name}</span>
                <span className="max-w-[11rem] truncate text-[11px] text-muted-foreground">
                  {roleLabel}
                </span>
              </div>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={8} className="w-60">
            <DropdownMenuLabel>
              <div className="flex flex-col">
                <span className="text-sm font-medium">{user.name}</span>
                <span className="text-xs text-muted-foreground font-normal">{user.email}</span>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {adminUser && (
              <>
                <DropdownMenuItem asChild>
                  <Link href="/admin" onClick={(event: MouseEvent<HTMLAnchorElement>) => onNavigate?.("/admin", event)} className="cursor-pointer">
                    <MenuSquare className="h-4 w-4" /> Menu Admin
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/choose-role" className="cursor-pointer font-medium text-emerald-800 bg-emerald-50/70 hover:bg-emerald-100/70">
                    <UserCircle className="h-4 w-4 text-emerald-700" /> Ganti Peran (Role Gateway)
                  </Link>
                </DropdownMenuItem>
              </>
            )}
            {isSuper && (
              <DropdownMenuItem asChild>
                <Link href="/admin/user-management" onClick={(event: MouseEvent<HTMLAnchorElement>) => onNavigate?.("/admin/user-management", event)} className="cursor-pointer font-medium text-emerald-700 bg-emerald-50/50">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" /> Manajemen Pengguna
                </Link>
              </DropdownMenuItem>
            )}
            {!adminUser && hasLeaderWorkspaces && (
              <DropdownMenuItem asChild>
                <Link href="/employee-gateway" onClick={(event: MouseEvent<HTMLAnchorElement>) => onNavigate?.("/employee-gateway", event)} className="cursor-pointer font-medium text-emerald-800 bg-emerald-50/70 hover:bg-emerald-100/70">
                  <MenuSquare className="h-4 w-4 text-emerald-700" /> Pilih Workspace
                </Link>
              </DropdownMenuItem>
            )}
            {!adminUser && (
              <DropdownMenuItem asChild>
                <Link href="/dashboard" onClick={(event: MouseEvent<HTMLAnchorElement>) => onNavigate?.("/dashboard", event)} className="cursor-pointer">
                  <UserCircle className="h-4 w-4" /> My Employee Workspace
                </Link>
              </DropdownMenuItem>
            )}
            <DropdownMenuItem asChild>
              <Link href="/account" onClick={(event: MouseEvent<HTMLAnchorElement>) => onNavigate?.("/account", event)} className="cursor-pointer">
                <Settings className="h-4 w-4" /> Account
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link
                href="/signout"
                className="cursor-pointer text-destructive focus:text-destructive"
              >
                <LogOut className="h-4 w-4" /> Sign Out
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
