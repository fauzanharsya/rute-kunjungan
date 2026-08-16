"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardList,
  History,
  Home,
  User,
  Users,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  matchPrefix: string;
};

const NAV_ITEMS: NavItem[] = [
  { label: "Beranda", href: "/beranda", icon: Home, matchPrefix: "/beranda" },
  {
    label: "Pelanggan",
    href: "/pelanggan",
    icon: Users,
    matchPrefix: "/pelanggan",
  },
  {
    label: "Rencana",
    href: "/rute",
    icon: ClipboardList,
    matchPrefix: "/rute",
  },
  {
    label: "Riwayat",
    href: "/riwayat",
    icon: History,
    matchPrefix: "/riwayat",
  },
  { label: "Akun", href: "/profil", icon: User, matchPrefix: "/profil" },
];

function isPathActive(pathname: string | null, prefix: string): boolean {
  if (!pathname) return false;
  if (prefix === "/rute") return pathname === "/rute" || pathname.startsWith("/rute/");
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export interface BottomNavProps extends React.HTMLAttributes<HTMLElement> {
  /** Hide the center Rencana FAB (used on route flow transactional screens). */
  hideFab?: boolean;
  innerClassName?: string;
}

export function BottomNav({
  hideFab,
  innerClassName,
  className,
  ...props
}: BottomNavProps) {
  const pathname = usePathname();

  const [beranda, pelanggan, rencana, riwayat, akun] = NAV_ITEMS as [
    NavItem,
    NavItem,
    NavItem,
    NavItem,
    NavItem,
  ];

  return (
    <nav
      aria-label="Navigasi utama"
      className={cn(
        "border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur supports-[backdrop-filter]:bg-card/80",
        className,
      )}
      {...props}
    >
      <div
        className={cn(
          "mx-auto flex h-[84px] w-full items-stretch justify-between overflow-visible px-2",
          innerClassName,
        )}
      >
        <NavTab
          item={beranda}
          active={isPathActive(pathname, beranda.matchPrefix)}
        />
        <NavTab
          item={pelanggan}
          active={isPathActive(pathname, pelanggan.matchPrefix)}
        />
        {!hideFab ? (
          <RencanaFab item={rencana} active={isPathActive(pathname, rencana.matchPrefix)} />
        ) : (
          <div className="flex w-16 shrink-0" aria-hidden />
        )}
        <NavTab
          item={riwayat}
          active={isPathActive(pathname, riwayat.matchPrefix)}
        />
        <NavTab item={akun} active={isPathActive(pathname, akun.matchPrefix)} />
      </div>
    </nav>
  );
}

interface NavTabProps {
  item: NavItem;
  active: boolean;
}

function NavTab({ item, active }: NavTabProps) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex flex-1 flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-md",
        active
          ? "text-primary"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      <Icon className="h-5 w-5" aria-hidden />
      <span className="leading-none">{item.label}</span>
    </Link>
  );
}

interface RencanaFabProps {
  item: NavItem;
  active: boolean;
}

function RencanaFab({ item, active }: RencanaFabProps) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-label={item.label}
      aria-current={active ? "page" : undefined}
      className="flex w-16 shrink-0 flex-col items-center justify-end pb-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-md"
    >
      <span
        className={cn(
          "flex h-14 w-14 -translate-y-3 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg ring-4 ring-card transition-transform hover:-translate-y-3.5",
          active && "ring-primary/20",
        )}
      >
        <Icon className="h-6 w-6" aria-hidden />
      </span>
      <span
        className={cn(
          "-mt-1 whitespace-nowrap text-[11px] font-medium leading-none",
          active ? "text-primary" : "text-muted-foreground",
        )}
      >
        {item.label}
      </span>
    </Link>
  );
}
