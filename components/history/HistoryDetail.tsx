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
} from "lucide-react";

import { cn } from "@/lib/utils";
import { TopAppBar } from "@/components/layout/TopAppBar";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MapShell } from "@/components/map/MapShell";
import { GoogleMapsHandoff } from "@/components/route/GoogleMapsHandoff";
import { buildGoogleMapsSegments } from "@/lib/google-maps/handoff";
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

export function HistoryDetail({
  result,
  onBack,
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
    if (orderedStops.length < 2) return [];
    const points: LocationPoint[] = orderedStops.map((stop) => ({
      label: stop.nameSnapshot,
      address: stop.addressSnapshot,
      latitude: stop.latitude,
      longitude: stop.longitude,
      source: stop.stopType === "start" ? "saved_address" : stop.stopType === "end" ? "saved_address" : "customer",
    }));
    return buildGoogleMapsSegments(points);
  }, [orderedStops]);

  const dateTitle = formatDateTitle(result.createdAt);
  const shortId = result.routePlanId.slice(-5).toUpperCase();

  let customerNumber = 0;

  return (
    <div className={cn("flex min-h-dvh flex-col bg-background", className)}>
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col">
        <TopAppBar title="Detail Rencana" onBack={onBack} />

        <div className="relative flex flex-1 flex-col">
          <div className="relative h-[265px] w-full overflow-hidden bg-[#eaefe7]">
            <MapShell
              center={mapCenter}
              zoom={13}
              className="h-full w-full rounded-none border-0"
            >
              <RouteMarkers stops={orderedStops} />
            </MapShell>
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-background to-transparent"
              aria-hidden
            />
          </div>

          <div className="-mt-4 flex flex-1 flex-col gap-3 px-5 pb-8">
            <Card className="flex flex-col gap-4 border-border p-4 shadow-[0px_1px_1px_rgba(0,0,0,0.05)]">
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
                          <p className="text-sm font-medium text-foreground">
                            {stop.nameSnapshot}
                          </p>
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