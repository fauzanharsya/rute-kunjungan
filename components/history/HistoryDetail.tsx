"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import {
  MapPin,
  Clock,
  Fuel,
  Home,
  Flag,
  Navigation,
  ExternalLink,
  Trash2,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { TopAppBarSurface } from "@/components/layout/TopAppBarSurface";
import { getShellWidthClass } from "@/components/layout/shell-width";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MapShell } from "@/components/map/MapShell";
import { GoogleMapsHandoff } from "@/components/route/GoogleMapsHandoff";
import { buildGoogleMapsSegments } from "@/lib/google-maps/handoff";
import type { HandoffProgression } from "@/lib/google-maps/handoff-progress";
import { isGhostCustomer } from "@/components/history/history-view-model";
import {
  formatDistanceKm,
  formatRupiah,
} from "@/lib/routes/estimates";
import type { LocationPoint, OptimizedRouteResult } from "@/types/domain";

const RouteMarkers = dynamic(
  () =>
    import("@/components/map/RouteMarkers").then((m) => m.RouteMarkers),
  { ssr: false },
);

export interface HistoryDetailProps {
  result: OptimizedRouteResult;
  onBack: () => void;
  onDelete?: () => void;
  ownerIdentity: string;
  handoffProgression: HandoffProgression | null;
  onHandoffProgressionChange: (progression: HandoffProgression) => void;
  className?: string;
}

function formatDateTitle(iso: string): string {
  try {
    const date = new Date(iso);
    const day = date.getDate();
    const month = new Intl.DateTimeFormat("id-ID", { month: "short" }).format(
      date,
    );
    const year = date.getFullYear();
    return `Rute ${day} ${month} ${year}`;
  } catch {
    return "Rute";
  }
}

function formatDurationCompact(seconds: number): string {
  const minutes = Math.ceil(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return remainingMinutes > 0 ? `${hours}j ${remainingMinutes}m` : `${hours}j`;
}

function formatRupiahCompact(amount: number): string {
  if (amount >= 1000000) return `Rp ${(amount / 1000000).toFixed(1)}jt`;
  if (amount >= 1000) return `Rp ${Math.round(amount / 1000)}k`;
  return formatRupiah(amount);
}

function formatEstimatedArrival(createdAt: string, elapsedSeconds: number): string {
  const arrival = new Date(new Date(createdAt).getTime() + elapsedSeconds * 1000);
  if (Number.isNaN(arrival.getTime())) return "";
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(arrival);
}

export function HistoryDetail({
  result,
  onBack,
  onDelete,
  ownerIdentity,
  handoffProgression,
  onHandoffProgressionChange,
  className,
}: HistoryDetailProps) {
  const { estimate, orderedStops } = result;

  const mapCenter: [number, number] = React.useMemo(() => {
    if (orderedStops.length === 0) return [-6.2088, 106.8456];
    const sumLat = orderedStops.reduce((sum, s) => sum + s.latitude, 0);
    const sumLng = orderedStops.reduce((sum, s) => sum + s.longitude, 0);
    return [sumLat / orderedStops.length, sumLng / orderedStops.length];
  }, [orderedStops]);

  const [handoffOpen, setHandoffOpen] = React.useState(false);

  const googleMapsSegments = React.useMemo(() => {
    const hasUsableStops =
      orderedStops.length >= 2 &&
      orderedStops[0]?.stopType === "start" &&
      orderedStops[orderedStops.length - 1]?.stopType === "end" &&
      orderedStops.every(
        (stop, index) =>
          (index === 0 ||
            index === orderedStops.length - 1 ||
            stop.stopType === "customer") &&
          Number.isFinite(stop.latitude) &&
          stop.latitude >= -90 &&
          stop.latitude <= 90 &&
          Number.isFinite(stop.longitude) &&
          stop.longitude >= -180 &&
          stop.longitude <= 180,
      );
    if (!hasUsableStops) return result.googleMapsSegments;
    const points: LocationPoint[] = orderedStops.map((stop) => ({
      label: stop.nameSnapshot,
      address: stop.addressSnapshot,
      latitude: stop.latitude,
      longitude: stop.longitude,
      source: stop.stopType === "start" ? "saved_address" : stop.stopType === "end" ? "saved_address" : "customer",
    }));
    return buildGoogleMapsSegments(points);
  }, [orderedStops, result.googleMapsSegments]);

  const dateTitle = formatDateTitle(result.createdAt);
  const shortId = result.routePlanId.slice(-5).toUpperCase();

  let customerNumber = 0;

  return (
    <div className={cn("flex min-h-dvh flex-col bg-background", className)}>
      <TopAppBarSurface
        title="Detail Rencana"
        onBack={onBack}
        width="wide"
        rightAction={
          onDelete ? (
            <button
              type="button"
              onClick={onDelete}
              aria-label="Hapus riwayat"
              className="flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Trash2 className="h-4 w-4" aria-hidden />
            </button>
          ) : null
        }
      />
      <div
        className={`mx-auto flex w-full ${getShellWidthClass("wide")} flex-1 flex-col`}
      >
        <div className="grid flex-1 gap-5 px-5 py-4 pb-8 md:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] md:px-8 md:py-7">
          <div className="relative overflow-hidden rounded-xl border border-border shadow-sm md:sticky md:top-20 md:self-start">
            <MapShell
              center={mapCenter}
              zoom={13}
              className="h-56 w-full md:h-[32rem]"
            >
              <RouteMarkers
                stops={orderedStops}
                routeGeometry={result.routeGeometry}
              />
            </MapShell>
          </div>

          <div className="relative z-10 -mt-10 flex flex-col gap-5 md:mt-0">
          <Card className="flex flex-col gap-4 border-border p-4 shadow-[0px_8px_24px_rgba(22,46,31,0.08)]">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-foreground">
                  {dateTitle}
                </h2>
                <Badge
                  variant="secondary"
                  className="bg-[#eaefe7] text-muted-foreground"
                >
                  ID: {shortId}
                </Badge>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <MetricTile
                  icon={<MapPin className="h-4 w-4" aria-hidden />}
                  label="Jarak"
                  value={formatDistanceKm(estimate.totalDistanceMeters)}
                />
                <MetricTile
                  icon={<Clock className="h-4 w-4" aria-hidden />}
                  label="Waktu"
                  value={formatDurationCompact(estimate.totalDurationSeconds)}
                />
                <MetricTile
                  icon={<Fuel className="h-4 w-4" aria-hidden />}
                  label="BBM"
                  value={formatRupiahCompact(estimate.estimatedFuelCost)}
                />
              </div>
          </Card>

          <div>
              <h3 className="mb-2 text-sm font-semibold text-foreground">
                Daftar Kunjungan
              </h3>
              <div className="flex flex-col gap-4 pl-2">
                {orderedStops.map((stop, index) => {
                  const isStart = stop.stopType === "start";
                  const isEnd = stop.stopType === "end";
                  const isCustomer = !isStart && !isEnd;
                  if (isCustomer) customerNumber++;

                  const segmentDistance =
                    stop.segmentDistanceMeters != null
                      ? formatDistanceKm(stop.segmentDistanceMeters)
                      : null;
                  const elapsedSeconds = orderedStops
                    .slice(0, index + 1)
                    .reduce(
                      (total, routeStop) =>
                        total + (routeStop.segmentDurationSeconds ?? 0),
                      0,
                    );
                  const arrivalTime = isCustomer
                    ? formatEstimatedArrival(result.createdAt, elapsedSeconds)
                    : "";

                  return (
                    <div key={stop.id} className="flex gap-4">
                      <div className="flex flex-col items-center">
                        <div
                          className={cn(
                            "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                            isStart || isEnd
                              ? "bg-primary text-primary-foreground"
                              : "bg-[#388e3c] text-white",
                          )}
                        >
                          {isStart ? (
                            <Home className="h-4 w-4" aria-hidden />
                          ) : isEnd ? (
                            <Flag className="h-4 w-4" aria-hidden />
                          ) : (
                            customerNumber
                          )}
                        </div>
                        {index < orderedStops.length - 1 ? (
                          <div className="w-0.5 flex-1 bg-border" aria-hidden />
                        ) : null}
                      </div>
                      <div className="flex-1 pb-2">
                        <Card className="border-border p-3 shadow-[0px_1px_1px_rgba(0,0,0,0.05)]">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-medium text-foreground">
                              {stop.nameSnapshot}
                            </p>
                            {isGhostCustomer(stop) ? (
                              <Badge
                                variant="secondary"
                                className="bg-amber-50 text-[10px] text-amber-800"
                              >
                                Pelanggan Dihapus
                              </Badge>
                            ) : null}
                          </div>
                          {stop.addressSnapshot ? (
                            <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                              {stop.addressSnapshot}
                            </p>
                          ) : null}
                          {segmentDistance ? (
                            <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                              <Navigation
                                className="h-3 w-3"
                                aria-hidden
                              />
                              <span>{segmentDistance}</span>
                            </div>
                          ) : null}
                          {arrivalTime ? (
                            <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                              <Clock className="h-3 w-3" aria-hidden />
                              <span>Perkiraan tiba {arrivalTime}</span>
                            </div>
                          ) : null}
                        </Card>
                      </div>
                    </div>
                  );
                })}
              </div>
          </div>

          <div className="pt-4">
              {googleMapsSegments.length > 0 ? (
                <Button
                  type="button"
                  className="h-14 w-full rounded-xl bg-primary text-sm font-semibold hover:bg-primary/90"
                  onClick={() => setHandoffOpen(true)}
                >
                  <ExternalLink className="h-4 w-4" aria-hidden />
                  Buka di Google Maps
                </Button>
              ) : null}
          </div>
          </div>
        </div>

        <GoogleMapsHandoff
          open={handoffOpen}
          onOpenChange={setHandoffOpen}
          segments={googleMapsSegments}
          stops={orderedStops}
          routePlanId={result.routePlanId}
          ownerIdentity={ownerIdentity}
          progression={handoffProgression}
          onProgressionChange={onHandoffProgressionChange}
        />
      </div>
    </div>
  );
}

interface MetricTileProps {
  icon: React.ReactNode;
  label: string;
  value: string;
}

function MetricTile({ icon, label, value }: MetricTileProps) {
  return (
    <div className="flex flex-col items-center gap-1 rounded-lg bg-background p-3">
      <div className="text-muted-foreground" aria-hidden>
        {icon}
      </div>
      <span className="text-xs font-semibold tracking-wide text-muted-foreground">
        {label}
      </span>
      <span className="text-sm font-semibold text-foreground">{value}</span>
    </div>
  );
}
