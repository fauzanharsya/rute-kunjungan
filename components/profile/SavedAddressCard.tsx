"use client";

import * as React from "react";
import Link from "next/link";
import { Building2, ChevronRight, Home, MapPin, Store } from "lucide-react";

import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import type { SavedAddress } from "@/types/domain";

const LONG_PRESS_MS = 500;
const LONG_PRESS_MOVE_CANCEL_PX = 10;

export interface SavedAddressCardProps {
  address: SavedAddress;
  selectionMode?: boolean;
  selected?: boolean;
  onStartSelection?: () => void;
  onToggleSelection?: () => void;
}

function AddressIcon({ category }: { category?: string | null }) {
  const normalizedCategory = category?.toLowerCase() ?? "";

  if (normalizedCategory.includes("rumah")) {
    return <Home className="h-5 w-5" aria-hidden />;
  }

  if (
    normalizedCategory.includes("toko") ||
    normalizedCategory.includes("usaha")
  ) {
    return <Store className="h-5 w-5" aria-hidden />;
  }

  if (
    normalizedCategory.includes("kantor") ||
    normalizedCategory.includes("gudang")
  ) {
    return <Building2 className="h-5 w-5" aria-hidden />;
  }

  return <MapPin className="h-5 w-5" aria-hidden />;
}

function AddressCardContent({
  address,
  labelId,
  trailing,
}: {
  address: SavedAddress;
  labelId?: string;
  trailing: React.ReactNode;
}) {
  return (
    <>
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent text-primary">
        <AddressIcon category={address.category} />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h2 id={labelId} className="text-base font-semibold text-foreground">
            {address.label}
          </h2>
          {address.category ? (
            <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-secondary-foreground">
              {address.category}
            </span>
          ) : null}
        </div>
        <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">
          {address.address}
        </p>
      </div>

      {trailing}
    </>
  );
}

export function SavedAddressCard({
  address,
  selectionMode = false,
  selected = false,
  onStartSelection,
  onToggleSelection,
}: SavedAddressCardProps) {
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

  if (selectionMode) {
    return (
      <div
        className={cn(
          "relative flex w-full items-center gap-4 rounded-xl border bg-card p-4 shadow-[0px_1px_1px_rgba(0,0,0,0.05)] transition-[background-color,border-color,box-shadow] duration-150",
          selected ? "border-primary bg-secondary/60" : "border-border",
        )}
      >
        <button
          type="button"
          aria-labelledby={labelId}
          aria-pressed={selected}
          onClick={onToggleSelection}
          className="absolute inset-[1px] cursor-pointer touch-pan-y rounded-xl bg-transparent transition-[background-color,box-shadow] duration-150 hover:bg-secondary/50 hover:shadow-[0_2px_10px_rgba(0,0,0,0.05)] active:bg-secondary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        />

        <div className="pointer-events-none relative flex min-w-0 flex-1 select-none items-center gap-4">
          <AddressCardContent address={address} labelId={labelId} trailing={null} />
        </div>

        {onToggleSelection ? (
          <div className="relative flex shrink-0 items-center self-stretch">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center"
              onClick={(event) => event.stopPropagation()}
            >
              <Checkbox
                checked={selected}
                onCheckedChange={onToggleSelection}
                aria-label={`Pilih ${address.label}`}
                className="relative h-6 w-6 rounded-md after:absolute after:-inset-2 after:content-['']"
              />
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <Link
      href={`/profil/alamat/${address.id}`}
      aria-label={`Lihat detail alamat ${address.label}`}
      className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      onClick={(event) => {
        if (longPressTriggeredRef.current) {
          longPressTriggeredRef.current = false;
          event.preventDefault();
        }
      }}
      onPointerDown={(event) => {
        longPressTriggeredRef.current = false;
        if (
          !onStartSelection ||
          !event.isPrimary ||
          (event.pointerType === "mouse" && event.button !== 0)
        )
          return;
        pointerStartRef.current = { x: event.clientX, y: event.clientY };
        longPressTimerRef.current = setTimeout(() => {
          longPressTriggeredRef.current = true;
          longPressTimerRef.current = null;
          onStartSelection();
        }, LONG_PRESS_MS);
      }}
      onPointerMove={(event) => {
        const start = pointerStartRef.current;
        if (!start) return;
        if (
          Math.hypot(event.clientX - start.x, event.clientY - start.y) >
          LONG_PRESS_MOVE_CANCEL_PX
        ) {
          cancelLongPress();
        }
      }}
      onPointerUp={cancelLongPress}
      onPointerCancel={cancelLongPress}
      onPointerLeave={cancelLongPress}
    >
      <Card className="flex min-h-24 w-full items-center gap-4 rounded-xl border-border p-4 transition-colors hover:bg-accent">
        <AddressCardContent
          address={address}
          trailing={
            <ChevronRight
              className="h-4 w-4 shrink-0 text-muted-foreground"
              aria-hidden
            />
          }
        />
      </Card>
    </Link>
  );
}
