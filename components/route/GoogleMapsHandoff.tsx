"use client";

import * as React from "react";
import {
  Navigation,
  MapPin,
  AlertTriangle,
  Copy,
  Check,
  ExternalLink,
  Flag,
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
import type {
  GoogleMapsHandoffSegment,
  RouteStopSnapshot,
} from "@/types/domain";

const MAX_STOPS_PREVIEW = 3;

export interface GoogleMapsHandoffProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  segments: GoogleMapsHandoffSegment[];
  stops: RouteStopSnapshot[];
  className?: string;
}

export function GoogleMapsHandoff({
  open,
  onOpenChange,
  segments,
  stops,
  className,
}: GoogleMapsHandoffProps) {
  const [copied, setCopied] = React.useState(false);
  const [activeSegmentIdx, setActiveSegmentIdx] = React.useState(0);
  const [sessionKey, setSessionKey] = React.useState(0);

  const handleOpen = (nextOpen: boolean) => {
    if (nextOpen) {
      setSessionKey((k) => k + 1);
    }
    onOpenChange(nextOpen);
  };

  const hasMultipleSegments = segments.length > 1;
  const activeSegment = segments[activeSegmentIdx] ?? segments[0] ?? null;
  const totalPoints = stops.length;

  const handleNavigate = () => {
    if (!activeSegment?.url) return;
    window.open(activeSegment.url, "_blank", "noopener,noreferrer");
  };

  const handleCopyLink = async () => {
    if (!activeSegment?.url) return;
    try {
      await navigator.clipboard.writeText(activeSegment.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleCopyAllLinks = async () => {
    if (segments.length === 0) return;
    const text = segments
      .map((s) => `${s.label}: ${s.url}`)
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const previewStops = stops.slice(0, MAX_STOPS_PREVIEW);
  const remainingCount = Math.max(0, stops.length - MAX_STOPS_PREVIEW);

  return (
    <Dialog open={open} onOpenChange={handleOpen}>
      <DialogContent
        className={cn(
          "max-h-[90dvh] gap-0 overflow-hidden p-0 sm:max-w-md",
          className,
        )}
      >
        <DialogHeader className="sr-only">
          <DialogTitle>Navigasi Google Maps</DialogTitle>
          <DialogDescription>
            Buka rute optimal di Google Maps dengan batas 10 titik per segmen.
          </DialogDescription>
        </DialogHeader>

        <div key={sessionKey} className="flex flex-col overflow-y-auto" style={{ maxHeight: "calc(90dvh - 140px)" }}>
          <div className="flex flex-col items-center gap-3 px-6 pt-6 pb-4">
            <div className="relative flex h-28 w-28 items-center justify-center rounded-full bg-[#f0f5ed]">
              <MapPin className="h-10 w-10 text-primary" aria-hidden />
              <div className="absolute bottom-1.5 right-1.5 flex h-9 w-9 items-center justify-center rounded-full bg-primary shadow-lg">
                <Navigation className="h-4 w-4 text-primary-foreground" aria-hidden />
              </div>
            </div>
            <h2 className="text-center text-xl font-bold tracking-tight text-foreground">
              Buka Google Maps
            </h2>
            <p className="text-center text-sm text-muted-foreground">
              Rute Anda siap diluncurkan. Kami akan mengirimkan titik kunjungan
              ke aplikasi navigasi Anda.
            </p>
          </div>

          <div className="px-6 pb-4">
            <div className="flex items-start gap-3 rounded-xl border border-border bg-[#f0f5ed] p-4">
              <AlertTriangle
                className="mt-0.5 h-5 w-5 shrink-0 text-primary"
                aria-hidden
              />
              <div className="flex flex-col gap-1">
                <p className="text-sm font-semibold text-foreground">
                  Batas 10 Titik per Rute
                </p>
                <p className="text-xs text-muted-foreground">
                  Google Maps hanya mendukung maksimal 10 titik per rute.
                  Selesaikan kunjungan pada setiap bagian, lalu kembali ke
                  aplikasi ini untuk melanjutkan rute sisa. Google Maps dapat
                  menghitung ulang jalur antar titik.
                </p>
              </div>
            </div>
          </div>

          <div className="px-6 pb-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-foreground">
                Titik yang Dikirim ({totalPoints})
              </h3>
            </div>
            <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 shadow-sm">
              {previewStops.map((stop, idx) => {
                const isStart = stop.stopType === "start";
                const isEnd = stop.stopType === "end";

                return (
                  <div key={stop.id} className="flex items-start gap-3">
                    <div className="flex w-6 shrink-0 justify-center pt-1">
                      {isStart ? (
                        <div className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-primary bg-background">
                          <div className="h-2 w-2 rounded-full bg-primary" />
                        </div>
                      ) : isEnd ? (
                        <div className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-primary bg-background">
                          <Flag className="h-3 w-3 text-primary" aria-hidden />
                        </div>
                      ) : (
                        <div className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-border bg-background text-[10px] font-bold text-muted-foreground">
                          {idx}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-col">
                      {isStart ? (
                        <span className="text-xs text-muted-foreground">
                          Mulai dari
                        </span>
                      ) : null}
                      <span className="text-sm font-semibold text-foreground">
                        {stop.nameSnapshot}
                      </span>
                      {stop.addressSnapshot ? (
                        <span className="text-xs text-muted-foreground">
                          {stop.addressSnapshot}
                        </span>
                      ) : null}
                    </div>
                  </div>
                );
              })}
              {remainingCount > 0 ? (
                <div className="flex items-center gap-3 pl-0">
                  <div className="flex w-6 shrink-0 flex-col items-center gap-1">
                    <span className="h-1 w-1 rounded-full bg-border" />
                    <span className="h-1 w-1 rounded-full bg-border" />
                    <span className="h-1 w-1 rounded-full bg-border" />
                  </div>
                  <span className="text-xs italic text-muted-foreground">
                    {remainingCount} titik lainnya...
                  </span>
                </div>
              ) : null}
            </div>
          </div>

          {hasMultipleSegments ? (
            <div className="px-6 pb-4">
              <h3 className="mb-2 text-sm font-semibold text-foreground">
                Bagian Rute ({segments.length})
              </h3>
              <div className="flex flex-col gap-2">
                {segments.map((seg, idx) => (
                  <button
                    key={seg.index}
                    type="button"
                    onClick={() => setActiveSegmentIdx(idx)}
                    className={cn(
                      "flex items-center justify-between rounded-lg border p-3 text-left transition-colors",
                      idx === activeSegmentIdx
                        ? "border-primary bg-primary/5"
                        : "border-border bg-card hover:bg-accent",
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold",
                          idx === activeSegmentIdx
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground",
                        )}
                      >
                        {seg.index}
                      </span>
                      <span className="text-sm font-medium text-foreground">
                        {seg.label}
                      </span>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {seg.waypoints.length + 2} titik
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        <div className="sticky bottom-0 flex flex-col gap-3 border-t border-border bg-card p-4 shadow-[0px_-4px_12px_rgba(0,0,0,0.06)]">
          <Button
            type="button"
            className="h-14 w-full rounded-xl bg-[#2d9354] text-sm font-semibold hover:bg-[#2d9354]/90"
            onClick={handleNavigate}
            disabled={!activeSegment}
          >
            <ExternalLink className="h-4 w-4" aria-hidden />
            {hasMultipleSegments
              ? `Mulai Navigasi (${activeSegment?.label ?? ""})`
              : "Mulai Navigasi Sekarang"}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-14 w-full rounded-xl border-2 border-[#2d9354] text-sm font-semibold text-primary hover:bg-primary/5"
            onClick={hasMultipleSegments ? handleCopyAllLinks : handleCopyLink}
          >
            {copied ? (
              <Check className="h-4 w-4" aria-hidden />
            ) : (
              <Copy className="h-4 w-4" aria-hidden />
            )}
            {hasMultipleSegments ? "Salin Semua Link" : "Salin Link Rute"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}