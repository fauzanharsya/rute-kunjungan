import * as React from "react";

import { cn } from "@/lib/utils";
import { BottomNav } from "@/components/layout/BottomNav";
import {
  getShellWidthClass,
  type ShellWidth,
} from "@/components/layout/shell-width";

export interface AppShellProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Show the bottom navigation. Defaults to true. Set false on route flow
   * transactional screens that use their own navigation (per Figma audit). */
  showBottomNav?: boolean;
  /** Hide only the center Rencana FAB while keeping the other tabs. */
  hideFab?: boolean;
  /** Override the desktop max content width. Defaults to max-w-2xl. */
  contentWidth?: string;
  width?: ShellWidth;
  /** Render content edge-to-edge (no horizontal padding). Use for full-bleed
   * maps or lists that manage their own padding. */
  fullWidth?: boolean;
  header?: React.ReactNode;
}

export function AppShell({
  showBottomNav = true,
  hideFab = false,
  contentWidth,
  width = "standard",
  fullWidth = false,
  header,
  className,
  children,
  ...props
}: AppShellProps) {
  const shellWidth = contentWidth ?? getShellWidthClass(width);

  return (
    <div
      className={cn("flex min-h-dvh flex-col bg-background", className)}
      {...props}
    >
      {header}
      <main
        className={cn(
          "mx-auto flex w-full flex-1 flex-col",
          showBottomNav &&
            "pb-[calc(84px+env(safe-area-inset-bottom))]",
          shellWidth,
          fullWidth ? "" : "px-5",
        )}
      >
        {children}
      </main>
      {showBottomNav ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40">
          <BottomNav
            hideFab={hideFab}
            innerClassName={shellWidth}
            className="pointer-events-auto"
          />
        </div>
      ) : null}
    </div>
  );
}
