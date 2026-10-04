"use client";

import * as React from "react";
import type { ReactNode } from "react";
import { Users, MapPin } from "lucide-react";

import { cn } from "@/lib/utils";
import type { Customer } from "@/types/domain";

export interface CustomerCardProps {
  customer: Customer;
  onClick?: () => void;
  actions?: ReactNode;
  distance?: string;
  selected?: boolean;
  selectionMode?: boolean;
  onLongPress?: () => void;
  className?: string;
}

export function CustomerCard({
  customer,
  onClick,
  actions,
  distance,
  selected = false,
  selectionMode = false,
  onLongPress,
  className,
}: CustomerCardProps) {
  const labelId = React.useId();
  const longPressTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const pointerStartRef = React.useRef<{ x: number; y: number } | null>(null);
  const longPressTriggeredRef = React.useRef(false);

  const cancelLongPress = () => {
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = null;
    pointerStartRef.current = null;
  };

  React.useEffect(
    () => () => {
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    },
    [],
  );

  const interactive = Boolean(onClick);

  return (
    <div
      className={cn(
        "relative flex w-full items-center gap-4 rounded-xl border bg-card p-4 shadow-[0px_1px_1px_rgba(0,0,0,0.05)] transition-[background-color,border-color,box-shadow] duration-150",
        selected ? "border-primary bg-secondary/60" : "border-border",
        className,
      )}
    >
      {interactive ? (
        <button
          type="button"
          aria-labelledby={labelId}
          aria-pressed={selectionMode ? selected : undefined}
          onClick={() => {
            if (longPressTriggeredRef.current) {
              longPressTriggeredRef.current = false;
              return;
            }
            onClick?.();
          }}
          onPointerDown={(event) => {
            longPressTriggeredRef.current = false;
            if (
              !onLongPress ||
              !event.isPrimary ||
              (event.pointerType === "mouse" && event.button !== 0)
            ) return;
            pointerStartRef.current = { x: event.clientX, y: event.clientY };
            longPressTimerRef.current = setTimeout(() => {
              longPressTriggeredRef.current = true;
              longPressTimerRef.current = null;
              onLongPress();
            }, 500);
          }}
          onPointerMove={(event) => {
            const start = pointerStartRef.current;
            if (!start) return;
            if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) {
              cancelLongPress();
            }
          }}
          onPointerUp={cancelLongPress}
          onPointerCancel={cancelLongPress}
          onPointerLeave={cancelLongPress}
          className="absolute inset-[1px] cursor-pointer touch-pan-y rounded-xl bg-transparent transition-[background-color,box-shadow] duration-150 hover:bg-secondary/50 hover:shadow-[0_2px_10px_rgba(0,0,0,0.05)] active:bg-secondary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        />
      ) : null}

      <div
        className={cn(
          "relative flex min-w-0 flex-1 items-center gap-4",
          interactive && "pointer-events-none select-none",
        )}
      >
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#eaefe7]">
          <Users className="h-5 w-5 text-primary" aria-hidden />
        </div>

        <div className="min-w-0 flex-1">
          <p id={labelId} className="text-base font-medium text-foreground">
            {customer.name}
          </p>
          <p className="mt-0.5 min-h-8 line-clamp-2 text-xs text-muted-foreground">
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
      </div>

      {actions ? (
        <div className="relative flex shrink-0 items-center self-stretch">
          {actions}
        </div>
      ) : null}
    </div>
  );
}
