"use client";

import * as React from "react";
import { MoreVertical, Pencil, Trash2 } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  chooseCollisionMenuPlacement,
  type CollisionMenuPlacement,
} from "@/lib/ui/menu-placement";

const BOTTOM_NAV_FALLBACK_RESERVE = 84;
const MENU_EDGE_GAP = 8;
const MENU_TRIGGER_GAP = 4;
const MENU_FALLBACK_HEIGHT = 92;

export interface CustomerActionMenuProps {
  customerName: string;
  onEdit: () => void;
  onDelete: () => void;
}

export function CustomerActionMenu({
  customerName,
  onEdit,
  onDelete,
}: CustomerActionMenuProps) {
  const [open, setOpen] = React.useState(false);
  const [placement, setPlacement] =
    React.useState<CollisionMenuPlacement>("below");
  const containerRef = React.useRef<HTMLDivElement>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  React.useLayoutEffect(() => {
    if (!open) return;

    const compute = () => {
      const trigger = triggerRef.current;
      if (!trigger) return;
      const menuHeight =
        menuRef.current?.getBoundingClientRect().height ??
        MENU_FALLBACK_HEIGHT;
      const viewportHeight = window.innerHeight;
      const nav = document.querySelector<HTMLElement>(
        'nav[aria-label="Navigasi utama"]',
      );
      const navTop = nav
        ? nav.getBoundingClientRect().top
        : viewportHeight - BOTTOM_NAV_FALLBACK_RESERVE;
      const lowerLimit = Math.min(navTop, viewportHeight) - MENU_EDGE_GAP;
      const rect = trigger.getBoundingClientRect();
      setPlacement(
        chooseCollisionMenuPlacement({
          triggerTop: rect.top,
          triggerBottom: rect.bottom,
          menuHeight,
          upperBound: MENU_EDGE_GAP,
          lowerLimit,
          gap: MENU_TRIGGER_GAP,
        }),
      );
    };

    compute();
    window.addEventListener("scroll", compute, true);
    window.addEventListener("resize", compute);
    return () => {
      window.removeEventListener("scroll", compute, true);
      window.removeEventListener("resize", compute);
    };
  }, [open]);

  const runAction = (action: () => void) => {
    setOpen(false);
    action();
  };

  return (
    <div
      ref={containerRef}
      className="relative shrink-0"
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          setOpen(false);
          triggerRef.current?.focus();
          return;
        }
        event.stopPropagation();
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-label={`Opsi lainnya untuk ${customerName}`}
        aria-expanded={open}
        className="flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <MoreVertical className="h-4 w-4" aria-hidden />
      </button>

      {open ? (
        <div
          ref={menuRef}
          className={cn(
            "absolute right-0 z-30 min-w-36 overflow-hidden rounded-xl border border-border bg-card p-1.5 shadow-lg",
            placement === "above" ? "bottom-11" : "top-11",
          )}
        >
          <button
            type="button"
            onClick={() => runAction(onEdit)}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:bg-accent"
          >
            <Pencil className="h-4 w-4 text-primary" aria-hidden />
            Edit
          </button>
          <button
            type="button"
            onClick={() => runAction(onDelete)}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-none focus-visible:bg-destructive/10"
          >
            <Trash2 className="h-4 w-4" aria-hidden />
            Hapus
          </button>
        </div>
      ) : null}
    </div>
  );
}
