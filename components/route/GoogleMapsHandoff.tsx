"use client";

import * as React from "react";
import {
  Navigation,
  MapPin,
  AlertTriangle,
  Copy,
  Check,
  Flag,
  Eye,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Bike,
  Car,
} from "lucide-react";

import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  buildGoogleMapsNavigationUrl,
  type NavigationTravelMode,
} from "@/lib/google-maps/handoff";
import {
  getHandoffIdentity,
  getSegmentStopIndices,
  resolveHandoffProgression,
  selectHandoffStop,
  type HandoffProgression,
} from "@/lib/google-maps/handoff-progress";
import type {
  GoogleMapsHandoffSegment,
  LocationPoint,
  RouteStopSnapshot,
} from "@/types/domain";

export interface GoogleMapsHandoffProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  segments: GoogleMapsHandoffSegment[];
  stops: RouteStopSnapshot[];
  routePlanId: string;
  ownerIdentity: string;
  progression: HandoffProgression | null;
  onProgressionChange: (progression: HandoffProgression) => void;
  restoreFocusRef?: React.RefObject<HTMLElement | null>;
  className?: string;
}

function getSegmentPoints(
  segment: GoogleMapsHandoffSegment,
): LocationPoint[] {
  return [segment.origin, ...segment.waypoints, segment.destination];
}

function subscribeCoarsePointer(onChange: () => void) {
  const query = window.matchMedia("(pointer: coarse)");
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function getCoarsePointerSnapshot() {
  return window.matchMedia("(pointer: coarse)").matches;
}

function getCoarsePointerServerSnapshot() {
  return false;
}

export function GoogleMapsHandoff({
  open,
  onOpenChange,
  segments,
  stops,
  routePlanId,
  ownerIdentity,
  progression,
  onProgressionChange,
  restoreFocusRef,
  className,
}: GoogleMapsHandoffProps) {
  const [copied, setCopied] = React.useState(false);
  const [detailsOpen, setDetailsOpen] = React.useState(false);
  const [travelMode, setTravelMode] =
    React.useState<NavigationTravelMode | null>(null);
  const isTouchDevice = React.useSyncExternalStore(
    subscribeCoarsePointer,
    getCoarsePointerSnapshot,
    getCoarsePointerServerSnapshot,
  );

  const candidateOrderedIndices = stops.flatMap((stop, index) =>
    stop.stopType === "start" ? [] : [index],
  );
  const currentProgression = resolveHandoffProgression(
    progression,
    getHandoffIdentity(ownerIdentity, routePlanId),
    candidateOrderedIndices.length,
    segments.length,
  );
  const selectedStopIndex = currentProgression.selectedStopIndex;
  const activeSegmentIdx = currentProgression.activeSegmentIndex;

  const candidateStops = React.useMemo(
    () => stops.filter((s) => s.stopType !== "start"),
    [stops],
  );
  const clampedStopIndex = Math.min(
    selectedStopIndex,
    Math.max(candidateStops.length - 1, 0),
  );
  const selectedStop = candidateStops[clampedStopIndex] ?? null;

  const selectStopAt = (nextIndex: number) => {
    setTravelMode(null);
    onProgressionChange(selectHandoffStop(
      currentProgression,
      nextIndex,
      candidateOrderedIndices,
      segments,
      stops.length,
    ));
  };

  const chooseSegment = (idx: number) => {
    setTravelMode(null);
    onProgressionChange({
      ...currentProgression,
      selectedStopIndex: clampedStopIndex,
      activeSegmentIndex: idx,
    });
  };

  const handleOpen = (nextOpen: boolean) => {
    if (nextOpen) {
      setCopied(false);
      setTravelMode(null);
    } else {
      setTravelMode(null);
    }
    onOpenChange(nextOpen);
  };

  const hasMultipleSegments = segments.length > 1;
  const activeSegment =
    segments[Math.min(activeSegmentIdx, segments.length - 1)] ?? null;
  const segmentPoints = activeSegment ? getSegmentPoints(activeSegment) : [];
  const segmentStopIndices = getSegmentStopIndices(segments, stops.length, activeSegmentIdx);
  const totalPoints = stops.length;

  const flashCopied = () => {
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleNavigateToSelectedStop = () => {
    if (!selectedStop || travelMode === null) return;
    const launchMode = travelMode;
    try {
      window.open(
        buildGoogleMapsNavigationUrl(
          {
            latitude: selectedStop.latitude,
            longitude: selectedStop.longitude,
          },
          launchMode,
        ),
        "_blank",
        "noopener,noreferrer",
      );
    } finally {
      setTravelMode(null);
    }
  };

  const handlePreviewSegment = () => {
    if (!activeSegment?.url) return;
    window.open(activeSegment.url, "_blank", "noopener,noreferrer");
  };

  const handleCopyLink = async () => {
    if (!activeSegment?.url) return;
    try {
      await navigator.clipboard.writeText(activeSegment.url);
      flashCopied();
    } catch {
      setCopied(false);
    }
  };

  const handleCopyAllLinks = async () => {
    if (segments.length === 0) return;
    const text = segments.map((s) => `${s.label}: ${s.url}`).join("\n");
    try {
      await navigator.clipboard.writeText(text);
      flashCopied();
    } catch {
      setCopied(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpen}>
      <DialogContent
        onCloseAutoFocus={(event) => {
          const target = restoreFocusRef?.current;
          if (target) {
            event.preventDefault();
            target.focus();
          }
        }}
        className={cn(
          "flex max-h-[calc(100dvh_-_2rem)] w-[calc(100vw_-_2rem)] max-w-md flex-col gap-0 overflow-hidden rounded-2xl p-0",
          className,
        )}
      >
        <DialogHeader className="sr-only">
          <DialogTitle>Navigasi Google Maps</DialogTitle>
          <DialogDescription>
            Pilih titik berikutnya secara manual, navigasi dari lokasi Anda ke
            satu titik tersebut, atau pratinjau urutan lengkap tiap bagian rute
            di Google Maps.
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
          <div className="flex items-center gap-3 px-5 pb-3 pt-5 sm:px-6 sm:pb-4 sm:pt-6">
            <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#f0f5ed]">
              <MapPin className="h-5 w-5 text-primary" aria-hidden />
              <div className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary shadow-md">
                <Navigation className="h-2.5 w-2.5 text-primary-foreground" aria-hidden />
              </div>
            </div>
            <div className="flex flex-col gap-0.5">
              <h2 className="text-base font-bold tracking-tight text-foreground sm:text-lg">
                Buka Google Maps
              </h2>
              <p className="text-xs text-muted-foreground">
                Pilih titik berikutnya, atau tinjau urutan rute.
              </p>
            </div>
          </div>

          <div className="px-5 pb-3 sm:px-6">
            <div className="flex items-start gap-2.5 rounded-xl border border-[#becabd] bg-[#f0f5ed] p-3">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                aria-hidden
              />
              <p className="text-[11px] leading-4 text-muted-foreground">
                Google Maps memandu Anda ke satu tujuan dari lokasi saat ini.
                Aktifkan lokasi di HP. Setelah sampai, kembali ke sini untuk
                memilih tujuan berikutnya.
                {hasMultipleSegments
                  ? ` Rute panjang dibagi menjadi ${segments.length} bagian untuk pratinjau.`
                  : ""}
              </p>
            </div>
          </div>

          {selectedStop ? (
            <div className="px-5 pb-3 sm:px-6">
              <div className="flex items-center gap-3 rounded-xl border border-primary bg-primary/5 p-3">
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-primary bg-[#f8faf9]">
                  <div className="h-2 w-2 rounded-full bg-primary" />
                </div>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-primary">
                    Titik berikutnya
                  </span>
                  <span className="truncate text-sm font-semibold text-foreground">
                    {selectedStop.nameSnapshot}
                  </span>
                  {selectedStop.addressSnapshot ? (
                    <span className="truncate text-xs text-muted-foreground">
                      {selectedStop.addressSnapshot}
                    </span>
                  ) : null}
                </div>
                <div className="flex shrink-0 flex-col items-center gap-1">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => selectStopAt(clampedStopIndex - 1)}
                      disabled={clampedStopIndex <= 0}
                      aria-label="Pilih titik sebelumnya"
                      className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() => selectStopAt(clampedStopIndex + 1)}
                      disabled={clampedStopIndex >= candidateStops.length - 1}
                      aria-label="Pilih titik berikutnya setelah tiba"
                      className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden />
                    </button>
                  </div>
                  <span className="text-[10px] font-medium text-muted-foreground tabular-nums">
                    {clampedStopIndex + 1}/{candidateStops.length}
                  </span>
                </div>
              </div>
            </div>
          ) : null}

          <div className="px-5 pb-4 sm:px-6">
            <button
              type="button"
              onClick={() => setDetailsOpen((v) => !v)}
              aria-expanded={detailsOpen}
              className="flex w-full items-center justify-between rounded-lg border border-border bg-card px-3 py-2.5 text-left transition-colors hover:bg-accent"
            >
              <span className="text-xs font-semibold text-foreground">
                Detail Rute
                <span className="ml-1.5 font-normal text-muted-foreground">
                  {activeSegment?.label ?? "Tidak ada bagian"} •{" "}
                  {segmentPoints.length} titik • total {totalPoints} titik
                </span>
              </span>
              <ChevronDown
                className={cn(
                  "h-4 w-4 shrink-0 text-muted-foreground transition-transform",
                  detailsOpen && "rotate-180",
                )}
                aria-hidden
              />
            </button>

            {detailsOpen ? (
              <div className="mt-2 flex flex-col gap-3">
                {hasMultipleSegments ? (
                  <div className="flex flex-col gap-2">
                    {segments.map((seg, idx) => (
                      <button
                        key={seg.index}
                        type="button"
                        onClick={() => chooseSegment(idx)}
                        className={cn(
                          "flex items-center justify-between rounded-lg border px-3 py-2 text-left transition-colors",
                          idx === activeSegmentIdx
                            ? "border-primary bg-primary/5"
                            : "border-border bg-card hover:bg-accent",
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className={cn(
                              "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold",
                              idx === activeSegmentIdx
                                ? "bg-primary text-primary-foreground"
                                : "bg-muted text-muted-foreground",
                            )}
                          >
                            {seg.index}
                          </span>
                          <span className="truncate text-xs font-medium text-foreground">
                            {seg.label}
                          </span>
                        </div>
                        <span className="shrink-0 text-[11px] text-muted-foreground">
                          {getSegmentPoints(seg).length} titik
                        </span>
                      </button>
                    ))}
                  </div>
                ) : null}

                <p className="text-[11px] text-muted-foreground">
                  Ketuk titik untuk menjadikannya tujuan navigasi berikutnya.
                </p>
                <div className="relative flex flex-col gap-1 rounded-xl border border-border bg-card p-3 shadow-sm">
                  {segmentPoints.length > 1 ? (
                    <div
                      aria-hidden
                      className="absolute bottom-8 left-[24px] top-9 w-0.5 bg-[#dfe4dc]"
                    />
                  ) : null}
                  {segmentPoints.map((point, idx) => {
                    const isFirst = idx === 0;
                    const isLast = idx === segmentPoints.length - 1;
                     const orderedIndex = segmentStopIndices[idx];
                     const matchIndex = orderedIndex === undefined
                       ? -1
                       : candidateOrderedIndices.indexOf(orderedIndex);
                     const isSelectable = matchIndex >= 0;
                     const isSelected = isSelectable && matchIndex === clampedStopIndex;

                    const marker = (
                      <div className="flex w-6 shrink-0 justify-center pt-1">
                        {isSelected ? (
                          <div className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-primary bg-[#f8faf9]">
                            <div className="h-2 w-2 rounded-full bg-primary" />
                          </div>
                        ) : isLast ? (
                          <div className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#becabd] bg-[#f8faf9]">
                            <Flag className="h-3 w-3 text-primary" aria-hidden />
                          </div>
                        ) : isFirst ? (
                          <div className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#becabd] bg-[#f8faf9]">
                            <div className="h-2 w-2 rounded-full bg-[#becabd]" />
                          </div>
                        ) : (
                          <div className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#becabd] bg-[#f8faf9] text-[10px] font-bold text-muted-foreground">
                            {idx}
                          </div>
                        )}
                      </div>
                    );

                    const body = (
                      <div className="flex min-w-0 flex-col gap-0.5">
                        {isFirst ? (
                          <span className="text-[11px] text-muted-foreground">
                            {activeSegmentIdx === 0
                              ? "Titik awal Anda"
                              : "Tiba di bagian sebelumnya"}
                          </span>
                        ) : null}
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-semibold text-foreground">
                            {point.label}
                          </span>
                          {isSelected ? (
                            <Badge className="h-4 bg-primary px-1 text-[9px] text-primary-foreground">
                              Tujuan navigasi
                            </Badge>
                          ) : null}
                        </div>
                        {point.address ? (
                          <span className="line-clamp-1 text-[11px] text-muted-foreground">
                            {point.address}
                          </span>
                        ) : null}
                      </div>
                    );

                    if (!isSelectable) {
                      return (
                        <div
                          key={`${point.latitude},${point.longitude},${idx}`}
                          className="relative flex items-start gap-2.5 rounded-lg px-1 py-1.5"
                        >
                          {marker}
                          {body}
                        </div>
                      );
                    }

                    return (
                      <button
                        key={`${point.latitude},${point.longitude},${idx}`}
                        type="button"
                        onClick={() => selectStopAt(matchIndex)}
                        aria-pressed={isSelected}
                        className={cn(
                          "relative flex w-full items-start gap-2.5 rounded-lg px-1 py-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          isSelected
                            ? "bg-primary/5"
                            : "hover:bg-accent",
                        )}
                      >
                        {marker}
                        {body}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-2 border-t border-[#dfe4dc] bg-card p-4 shadow-[0px_-4px_12px_rgba(0,0,0,0.06)]">
          {isTouchDevice ? (
            <>
              <div
                role="radiogroup"
                aria-labelledby="travel-mode-label"
                className="flex flex-col gap-2"
              >
                <p
                  id="travel-mode-label"
                  className="text-xs font-semibold text-foreground"
                >
                  Moda perjalanan ke titik ini
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={travelMode === "two-wheeler"}
                    onKeyDown={(event) => {
                      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                        event.preventDefault();
                        setTravelMode("driving");
                      }
                    }}
                    onClick={() => setTravelMode("two-wheeler")}
                    className={cn(
                      "flex h-11 items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      travelMode === "two-wheeler"
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-card text-foreground hover:bg-accent",
                    )}
                  >
                    <Bike className="h-4 w-4 shrink-0" aria-hidden />
                    Motor
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={travelMode === "driving"}
                    onKeyDown={(event) => {
                      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                        event.preventDefault();
                        setTravelMode("two-wheeler");
                      }
                    }}
                    onClick={() => setTravelMode("driving")}
                    className={cn(
                      "flex h-11 items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      travelMode === "driving"
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-card text-foreground hover:bg-accent",
                    )}
                  >
                    <Car className="h-4 w-4 shrink-0" aria-hidden />
                    Mobil
                  </button>
                </div>
                <p className="text-[10px] leading-3.5 text-muted-foreground">
                  Mode Motor hanya tersedia pada perangkat dan wilayah
                  tertentu. Periksa mode yang ditampilkan di Google Maps
                  sebelum memulai perjalanan.
                </p>
              </div>
            </>
          ) : null}

          {isTouchDevice ? (
            <Button
              type="button"
              className="h-12 w-full rounded-xl bg-[#2d9354] text-sm font-semibold hover:bg-[#2d9354]/90"
              onClick={handleNavigateToSelectedStop}
              disabled={!selectedStop || travelMode === null}
            >
              <Navigation className="h-4 w-4 shrink-0" aria-hidden />
              <span className="truncate">
                {selectedStop
                  ? `Navigasi ke ${selectedStop.nameSnapshot}`
                  : "Pilih titik berikutnya"}
              </span>
            </Button>
          ) : null}

          <Button
            type="button"
            variant={isTouchDevice ? "outline" : "default"}
            className={cn(
              "h-12 w-full rounded-xl text-sm font-semibold",
              isTouchDevice
                ? "border-2 border-[#2d9354] text-primary hover:bg-primary/5"
                : "bg-[#2d9354] hover:bg-[#2d9354]/90",
            )}
            onClick={handlePreviewSegment}
            disabled={!activeSegment}
          >
            <Eye className="h-4 w-4 shrink-0" aria-hidden />
            Pratinjau Rute Bagian Ini
          </Button>

          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
            <button
              type="button"
              onClick={handleCopyLink}
              disabled={!activeSegment}
              className="flex items-center gap-1.5 rounded-md px-1 py-0.5 text-xs font-medium text-muted-foreground underline-offset-2 hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5" aria-hidden />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden />
              )}
              {hasMultipleSegments ? "Salin link bagian ini" : "Salin link rute"}
            </button>
            {hasMultipleSegments ? (
              <button
                type="button"
                onClick={handleCopyAllLinks}
                className="flex items-center gap-1.5 rounded-md px-1 py-0.5 text-xs font-medium text-muted-foreground underline-offset-2 hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden />
                Salin semua link
              </button>
            ) : null}
          </div>

          <p className="text-center text-[10px] leading-3.5 text-muted-foreground">
            {isTouchDevice
              ? "Titik awal navigasi = lokasi Anda saat ini. Setelah tiba, geser ke titik berikutnya, lalu tekan Mulai di Google Maps."
              : "Navigasi dari lokasi hanya tersedia di ponsel. Buka link rute di ponsel dengan GPS aktif, lalu lanjutkan berhenti per berhenti."}
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
