"use client";

import type { ReactNode } from "react";
import { Users, MapPin } from "lucide-react";

import { cn } from "@/lib/utils";
import type { Customer } from "@/types/domain";

export interface CustomerCardProps {
  customer: Customer;
  onClick?: () => void;
  actions?: ReactNode;
  distance?: string;
  className?: string;
}

export function CustomerCard({
  customer,
  onClick,
  actions,
  distance,
  className,
}: CustomerCardProps) {
  const content = (
    <>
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
    </>
  );

  return (
    <div
      className={cn(
        "relative flex w-full items-center gap-4 rounded-xl border border-border bg-card p-4 shadow-[0px_1px_1px_rgba(0,0,0,0.05)] transition-colors",
        className,
      )}
    >
      {onClick ? (
        <button
          type="button"
          onClick={onClick}
          className="flex min-w-0 flex-1 items-center gap-4 rounded-lg text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          {content}
        </button>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-4">{content}</div>
      )}

      {actions}
    </div>
  );
}
