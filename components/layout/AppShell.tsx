import * as React from "react";

import { cn } from "@/lib/utils";
import { BottomNav } from "@/components/layout/BottomNav";

export interface AppShellProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Show the bottom navigation. Defaults to true. Set false on route flow
   * transactional screens that use their own navigation (per Figma audit). */
  showBottomNav?: boolean;
  /** Hide only the center Rencana FAB while keeping the other tabs. */
  hideFab?: boolean;
  /** Override the desktop max content width. Defaults to max-w-2xl. */
  contentWidth?: string;
  /** Render content edge-to-edge (no horizontal padding). Use for full-bleed
   * maps or lists that manage their own padding. */
  fullWidth?: boolean;
}

export function AppShell({
  showBottomNav = true,
  hideFab = false,
  contentWidth = "max-w-2xl",
  fullWidth = false,
  className,
  children,
  ...props
}: AppShellProps) {
  return (
    <div
      className={cn("flex min-h-dvh flex-col bg-background", className)}
      {...props}
    >
      <main
        className={cn(
          "mx-auto flex w-full flex-1 flex-col",
          contentWidth,
          fullWidth ? "" : "px-5",
        )}
      >
        {children}
      </main>
      {showBottomNav ? (
        <div className={cn("mx-auto w-full", contentWidth)}>
          <BottomNav hideFab={hideFab} />
        </div>
      ) : null}
    </div>
  );
}