import * as React from "react";

import { cn } from "@/lib/utils";
import {
  getShellWidthClass,
  type ShellWidth,
} from "@/components/layout/shell-width";

export interface ActionBarSurfaceProps
  extends React.HTMLAttributes<HTMLDivElement> {
  width?: ShellWidth;
  innerClassName?: string;
}

export function ActionBarSurface({
  width = "standard",
  innerClassName,
  className,
  children,
  ...props
}: ActionBarSurfaceProps) {
  return (
    <div
      className={cn(
        "sticky bottom-0 z-30 w-full border-t border-border bg-card shadow-[0_-4px_12px_rgba(0,0,0,0.08)]",
        className,
      )}
      {...props}
    >
      <div
        className={cn(
          "mx-auto w-full px-9 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4",
          getShellWidthClass(width),
          innerClassName,
        )}
      >
        {children}
      </div>
    </div>
  );
}
