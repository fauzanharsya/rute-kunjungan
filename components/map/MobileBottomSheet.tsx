"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import {
  computeControlsOpacity,
  CONTROLS_OPACITY_VAR,
  CONTROLS_POINTER_VAR,
  CONTROLS_TRANSITION,
  CONTROLS_TRANSITION_VAR,
  SHEET_HEIGHT_VAR,
  SNAP_TRANSITION,
} from "@/lib/map/map-controls-motion";

export { SNAP_TRANSITION };

export type SheetSnap = "collapsed" | "medium" | "expanded";

export interface MobileBottomSheetProps {
  title: string;
  handleClassName: string;
  occlusionId: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  panelRef?: (element: HTMLDivElement | null) => void;
  metricsHost?: HTMLElement | null;
  onSnapChange?: (snap: SheetSnap) => void;
  onSettled?: (snap: SheetSnap) => void;
}

const COLLAPSED_HEIGHT = 80;
const MEDIUM_RATIO = 0.5;
const EXPANDED_RATIO = 0.85;
const TAP_THRESHOLD_PX = 8;
const SETTLE_FALLBACK_MS = 450;
const DESKTOP_QUERY = "(min-width: 768px)";
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

interface SnapHeights {
  collapsed: number;
  medium: number;
  expanded: number;
}

const SNAP_ORDER: SheetSnap[] = ["collapsed", "medium", "expanded"];

function measureSnaps(
  root: HTMLElement | null,
  header: HTMLElement | null,
): SnapHeights {
  const viewport =
    typeof window === "undefined" ? 844 : window.innerHeight;
  const container = root?.parentElement?.clientHeight ?? 0;
  const max = container > 0 ? Math.max(120, container - 8) : viewport;
  const expanded = Math.round(Math.min(viewport * EXPANDED_RATIO, max));
  const medium = Math.round(Math.min(viewport * MEDIUM_RATIO, expanded));
  const headerHeight = header?.offsetHeight ?? COLLAPSED_HEIGHT;
  const collapsed = Math.round(
    Math.min(Math.max(headerHeight, 56), COLLAPSED_HEIGHT, medium),
  );
  return { collapsed, medium, expanded };
}

function nearestSnap(snaps: SnapHeights, height: number): SheetSnap {
  let best: SheetSnap = "collapsed";
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const snap of SNAP_ORDER) {
    const distance = Math.abs(height - snaps[snap]);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = snap;
    }
  }
  return best;
}

export function MobileBottomSheet({
  title,
  handleClassName,
  occlusionId,
  children,
  footer,
  panelRef,
  metricsHost,
  onSnapChange,
  onSettled,
}: MobileBottomSheetProps) {
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const sheetRef = React.useRef<HTMLDivElement | null>(null);
  const headerRef = React.useRef<HTMLDivElement | null>(null);
  const [snap, setSnap] = React.useState<SheetSnap>("medium");
  const snapRef = React.useRef<SheetSnap>("medium");
  const heightRef = React.useRef(0);
  const dragRef = React.useRef<{
    id: number;
    startY: number;
    startHeight: number;
    moved: boolean;
    snaps: SnapHeights;
  } | null>(null);
  const settleRunRef = React.useRef(0);
  const transitionCleanupRef = React.useRef<(() => void) | null>(null);
  const suppressTapRef = React.useRef(0);
  const callbacksRef = React.useRef({ onSnapChange, onSettled });

  React.useEffect(() => {
    callbacksRef.current = { onSnapChange, onSettled };
  }, [onSettled, onSnapChange]);

  const setSheetNode = React.useCallback(
    (element: HTMLDivElement | null) => {
      sheetRef.current = element;
      panelRef?.(element);
    },
    [panelRef],
  );

  const writeMetrics = React.useCallback(
    (phase: "drag" | "snap" | "idle", snaps?: SnapHeights) => {
      const host = metricsHost;
      if (!host) return;
      if (window.matchMedia(DESKTOP_QUERY).matches) {
        host.style.removeProperty(SHEET_HEIGHT_VAR);
        host.style.setProperty(CONTROLS_OPACITY_VAR, "1");
        host.style.setProperty(CONTROLS_POINTER_VAR, "auto");
        host.style.setProperty(CONTROLS_TRANSITION_VAR, "none");
        return;
      }
      const resolved = snaps ?? measureSnaps(rootRef.current, headerRef.current);
      const opacity = computeControlsOpacity(
        heightRef.current,
        resolved.medium,
        resolved.expanded,
      );
      host.style.setProperty(SHEET_HEIGHT_VAR, `${heightRef.current}px`);
      host.style.setProperty(CONTROLS_OPACITY_VAR, String(opacity));
      host.style.setProperty(
        CONTROLS_POINTER_VAR,
        opacity <= 0 ? "none" : "auto",
      );
      host.style.setProperty(
        CONTROLS_TRANSITION_VAR,
        phase === "drag" ? "none" : CONTROLS_TRANSITION,
      );
    },
    [metricsHost],
  );

  const applyHeight = React.useCallback(
    (height: number, phase: "drag" | "snap" | "idle", snaps?: SnapHeights) => {
      const sheet = sheetRef.current;
      if (!sheet) return;
      sheet.style.height = `${height}px`;
      heightRef.current = height;
      writeMetrics(phase, snaps);
    },
    [writeMetrics],
  );

  const setSettling = React.useCallback((settling: boolean) => {
    const sheet = sheetRef.current;
    if (!sheet) return;
    if (settling) {
      sheet.dataset.sheetSettling = "true";
    } else {
      delete sheet.dataset.sheetSettling;
    }
  }, []);

  const settle = React.useCallback(
    (target: SheetSnap, run: number) => {
      if (settleRunRef.current !== run) return;
      const sheet = sheetRef.current;
      if (sheet) {
        heightRef.current = Math.round(sheet.getBoundingClientRect().height);
      }
      setSettling(false);
      writeMetrics("idle");
      callbacksRef.current.onSettled?.(target);
    },
    [setSettling, writeMetrics],
  );

  const cancelPendingSettle = React.useCallback(() => {
    settleRunRef.current += 1;
    transitionCleanupRef.current?.();
    transitionCleanupRef.current = null;
  }, []);

  const snapTo = React.useCallback(
    (target: SheetSnap) => {
      const sheet = sheetRef.current;
      cancelPendingSettle();
      snapRef.current = target;
      setSnap(target);
      callbacksRef.current.onSnapChange?.(target);
      if (!sheet || window.matchMedia(DESKTOP_QUERY).matches) return;
      const snaps = measureSnaps(rootRef.current, headerRef.current);
      const targetHeight = snaps[target];
      const delta = targetHeight - heightRef.current;
      const run = ++settleRunRef.current;
      const reducedMotion = window.matchMedia(REDUCED_MOTION_QUERY).matches;
      if (delta === 0 || reducedMotion) {
        sheet.style.transition = "none";
        sheet.style.transform = "translateY(0px)";
        applyHeight(targetHeight, "idle", snaps);
        settle(target, run);
        return;
      }
      setSettling(true);
      sheet.style.transition = "none";
      sheet.style.height = `${targetHeight}px`;
      heightRef.current = targetHeight;
      sheet.style.transform = `translateY(${delta}px)`;
      writeMetrics("snap", snaps);
      void sheet.offsetHeight;
      sheet.style.transition = SNAP_TRANSITION;
      sheet.style.transform = "translateY(0px)";
      const finish = () => settle(target, run);
      const cleanup = () => {
        sheet.removeEventListener("transitionend", handleTransitionEnd);
        window.clearTimeout(timer);
        if (transitionCleanupRef.current === cleanup) {
          transitionCleanupRef.current = null;
        }
      };
      function handleTransitionEnd(event: TransitionEvent) {
        if (event.propertyName !== "transform") return;
        cleanup();
        finish();
      }
      const timer = window.setTimeout(() => {
        cleanup();
        finish();
      }, SETTLE_FALLBACK_MS);
      transitionCleanupRef.current = cleanup;
      sheet.addEventListener("transitionend", handleTransitionEnd);
    },
    [applyHeight, cancelPendingSettle, settle, setSettling, writeMetrics],
  );

  const toggleSnap = React.useCallback(() => {
    snapTo(snapRef.current === "medium" ? "collapsed" : "medium");
  }, [snapTo]);

  const stepSnap = React.useCallback(
    (direction: 1 | -1) => {
      const index = SNAP_ORDER.indexOf(snapRef.current);
      const next =
        SNAP_ORDER[
          Math.min(SNAP_ORDER.length - 1, Math.max(0, index + direction))
        ] ?? snapRef.current;
      snapTo(next);
    },
    [snapTo],
  );

  React.useLayoutEffect(() => {
    const query = window.matchMedia(DESKTOP_QUERY);
    const synchronizeLayout = () => {
      const sheet = sheetRef.current;
      if (!sheet) return;
      if (query.matches) {
        sheet.style.transition = "none";
        sheet.style.height = "";
        sheet.style.transform = "";
        setSettling(false);
        writeMetrics("idle");
        return;
      }
      sheet.style.transition = "none";
      sheet.style.transform = "translateY(0px)";
      const snaps = measureSnaps(rootRef.current, headerRef.current);
      applyHeight(snaps[snapRef.current], "idle", snaps);
    };
    synchronizeLayout();
    query.addEventListener("change", synchronizeLayout);
    return () => query.removeEventListener("change", synchronizeLayout);
  }, [applyHeight, setSettling, writeMetrics]);

  React.useEffect(() => {
    const handleResize = () => {
      if (window.matchMedia(DESKTOP_QUERY).matches) {
        writeMetrics("idle");
        return;
      }
      if (dragRef.current) return;
      const sheet = sheetRef.current;
      if (!sheet) return;
      sheet.style.transition = "none";
      sheet.style.transform = "translateY(0px)";
      const snaps = measureSnaps(rootRef.current, headerRef.current);
      applyHeight(snaps[snapRef.current], "idle", snaps);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [applyHeight, writeMetrics]);

  React.useEffect(
    () => () => {
      transitionCleanupRef.current?.();
    },
    [],
  );

  const beginDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (window.matchMedia(DESKTOP_QUERY).matches) return;
    const sheet = sheetRef.current;
    const header = headerRef.current;
    if (!sheet || !header) return;
    cancelPendingSettle();
    setSettling(true);
    sheet.style.transition = "none";
    sheet.style.transform = "translateY(0px)";
    const snaps = measureSnaps(rootRef.current, headerRef.current);
    applyHeight(snaps[snapRef.current], "drag", snaps);
    dragRef.current = {
      id: event.pointerId,
      startY: event.clientY,
      startHeight: heightRef.current,
      moved: false,
      snaps,
    };
    try {
      header.setPointerCapture(event.pointerId);
    } catch {}
    const onMove = (moveEvent: PointerEvent) => moveDrag(moveEvent);
    const onEnd = (endEvent: PointerEvent) => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
      endDrag(endEvent);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);
  };

  const moveDrag = (event: PointerEvent) => {
    const drag = dragRef.current;
    if (!drag || event.pointerId !== drag.id) return;
    if (Math.abs(event.clientY - drag.startY) > TAP_THRESHOLD_PX) {
      drag.moved = true;
    }
    const next = Math.min(
      drag.snaps.expanded,
      Math.max(drag.snaps.collapsed, drag.startHeight + (drag.startY - event.clientY)),
    );
    if (next !== heightRef.current) {
      applyHeight(next, "drag", drag.snaps);
    }
  };

  const endDrag = (event: PointerEvent) => {
    const drag = dragRef.current;
    if (!drag || event.pointerId !== drag.id) return;
    dragRef.current = null;
    try {
      headerRef.current?.releasePointerCapture(event.pointerId);
    } catch {}
    if (!drag.moved) {
      suppressTapRef.current = Date.now();
      toggleSnap();
      return;
    }
    snapTo(nearestSnap(drag.snaps, heightRef.current));
  };

  const handleHandleClick = () => {
    if (Date.now() - suppressTapRef.current < 600) return;
    toggleSnap();
  };

  const handleHandleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowUp") {
      event.preventDefault();
      stepSnap(1);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      stepSnap(-1);
    }
  };

  return (
    <div
      ref={rootRef}
      className="pointer-events-auto absolute inset-x-0 bottom-0 md:bottom-5 md:left-auto md:right-5 md:w-[28rem]"
    >
      <div
        ref={setSheetNode}
        data-map-occlusion={occlusionId}
        className="flex h-[50dvh] flex-col overflow-hidden rounded-t-2xl border-t border-border bg-card shadow-[0_-4px_12px_rgba(0,0,0,0.08)] md:h-auto md:rounded-2xl md:border md:pt-5"
      >
        <div
          ref={headerRef}
          onPointerDown={beginDrag}
          className="min-h-20 shrink-0 touch-none select-none md:min-h-0 md:touch-auto"
        >
          <div
            className={cn(
              "mx-auto mb-4 hidden rounded-full bg-border md:block",
              handleClassName,
            )}
            aria-hidden
          />
          <button
            type="button"
            onClick={handleHandleClick}
            onKeyDown={handleHandleKeyDown}
            aria-expanded={snap !== "collapsed"}
            aria-label="Perkecil atau perluas panel pilihan lokasi"
            className="flex w-full cursor-grab justify-center px-5 pb-4 pt-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring active:cursor-grabbing md:hidden"
          >
            <span
              className={cn("block rounded-full bg-border", handleClassName)}
              aria-hidden
            />
          </button>
          <h2 className="px-5 pb-3 text-base font-bold tracking-tight text-foreground">
            {title}
          </h2>
        </div>
        <div inert={snap === "collapsed"} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 md:overflow-visible">
            {children}
          </div>
          {footer ? (
            <div className="shrink-0 px-5 pb-5 pt-4">{footer}</div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
