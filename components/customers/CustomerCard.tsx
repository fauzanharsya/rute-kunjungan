"use client";

import { Users, MoreVertical, MapPin } from "lucide-react";

import { cn } from "@/lib/utils";
import type { Customer } from "@/types/domain";

export interface CustomerCardProps {
  customer: Customer;
  onClick?: () => void;
  onMoreOptions?: () => void;
  distance?: string;
  className?: string;
}

export function CustomerCard({
  customer,
  onClick,
  onMoreOptions,
  distance,
  className,
}: CustomerCardProps) {
  return (
    <div
      className={cn(
        "flex w-full items-center gap-4 rounded-xl border border-border bg-card p-4 shadow-[0px_1px_1px_rgba(0,0,0,0.05)] transition-colors",
        onClick && "cursor-pointer hover:bg-accent",
        className,
      )}
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={(e) => {
        if (onClick && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onClick();
        }
      }}
    >
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#eaefe7]">
        <Users className="h-5 w-5 text-primary" aria-hidden />
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-base font-medium text-foreground">
          {customer.name}
        </p>
        <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
          {customer.address}
        </p>
        {distance ? (
          <div className="mt-1 flex items-center gap-1">
            <MapPin className="h-3 w-3 text-[#2d9354]" aria-hidden />
            <span className="text-xs font-semibold tracking-wide text-[#2d9354]">
              {distance}
            </span>
          </div>
        ) : null}
      </div>

      {onMoreOptions ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onMoreOptions();
          }}
          aria-label="Opsi lainnya"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <MoreVertical className="h-4 w-4" aria-hidden />
        </button>
      ) : null}
    </div>
  );
}
