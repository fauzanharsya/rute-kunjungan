"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { cn } from "@/lib/utils";

export interface TopAppBarProps {
  as?: "header" | "div";
  title: string;
  onBack?: () => void;
  backHref?: string;
  hideBackButton?: boolean;
  rightAction?: React.ReactNode;
  className?: string;
}

export function TopAppBar({
  as: Component = "header",
  title,
  onBack,
  backHref,
  hideBackButton = false,
  rightAction,
  className,
}: TopAppBarProps) {
  const router = useRouter();

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else if (backHref) {
      router.push(backHref);
    } else {
      router.back();
    }
  };

  return (
    <Component
      className={cn(
        "sticky top-0 z-40 flex h-14 items-center gap-2 border-b border-border bg-card/95 px-2 backdrop-blur supports-[backdrop-filter]:bg-card/80",
        className,
      )}
    >
      {hideBackButton ? (
        <div className="h-10 w-10 shrink-0" aria-hidden />
      ) : (
        <button
          type="button"
          onClick={handleBack}
          aria-label="Kembali"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden />
        </button>
      )}
      <h1 className="flex-1 truncate text-center text-base font-semibold tracking-tight text-foreground">
        {title}
      </h1>
      <div className="flex h-10 min-w-10 shrink-0 items-center justify-end">
        {rightAction}
      </div>
    </Component>
  );
}

export interface TopAppBarLinkProps {
  title: string;
  backHref: string;
  rightAction?: React.ReactNode;
  className?: string;
}

export function TopAppBarLink({
  title,
  backHref,
  rightAction,
  className,
}: TopAppBarLinkProps) {
  return (
    <header
      className={cn(
        "sticky top-0 z-40 flex h-14 items-center gap-2 border-b border-border bg-card/95 px-2 backdrop-blur supports-[backdrop-filter]:bg-card/80",
        className,
      )}
    >
      <Link
        href={backHref}
        aria-label="Kembali"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <ArrowLeft className="h-5 w-5" aria-hidden />
      </Link>
      <h1 className="flex-1 truncate text-center text-base font-semibold tracking-tight text-foreground">
        {title}
      </h1>
      <div className="flex h-10 min-w-10 shrink-0 items-center justify-end">
        {rightAction}
      </div>
    </header>
  );
}
