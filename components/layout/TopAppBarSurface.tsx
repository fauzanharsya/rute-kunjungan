"use client";

import { cn } from "@/lib/utils";
import { TopAppBar, type TopAppBarProps } from "@/components/layout/TopAppBar";
import {
  getShellWidthClass,
  type ShellWidth,
} from "@/components/layout/shell-width";

export interface TopAppBarSurfaceProps extends Omit<TopAppBarProps, "as"> {
  width?: ShellWidth;
  surfaceClassName?: string;
}

export function TopAppBarSurface({
  width = "standard",
  surfaceClassName,
  className,
  ...props
}: TopAppBarSurfaceProps) {
  return (
    <header
      className={cn(
        "sticky top-0 z-40 h-14 w-full border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80",
        surfaceClassName,
      )}
    >
      <div
        className={cn(
          "mx-auto h-full w-full",
          getShellWidthClass(width),
        )}
      >
        <TopAppBar
          {...props}
          as="div"
          className={cn(
            "static h-full border-0 bg-transparent backdrop-blur-none supports-[backdrop-filter]:bg-transparent",
            className,
          )}
        />
      </div>
    </header>
  );
}
