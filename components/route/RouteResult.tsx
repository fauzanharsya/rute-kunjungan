"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import type { Map as LeafletMap } from "leaflet";
import {
  MapPin,
  Clock,
  Fuel,
  Navigation,
  Home,
  Flag,
  ExternalLink,
  Pencil,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { RouteFlowHeader } from "@/components/route/RouteFlowShell";
import { RouteFlowActionBar } from "@/components/route/RouteFlowActionBar";
import { getShellWidthClass } from "@/components/layout/shell-width";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { MapShell } from "@/components/map/MapShell";
import { useAuthSession } from "@/components/auth/AuthSessionProvider";
import { MapZoomControls } from "@/components/map/MapZoomControls";
import { GoogleMapsHandoff } from "@/components/route/GoogleMapsHandoff";
import { buildGoogleMapsSegments } from "@/lib/google-maps/handoff";
import { getHandoffIdentity, type HandoffProgression } from "@/lib/google-maps/handoff-progress";
import {
  formatDistanceKm,
  formatDurationMinutes,
  formatRupiah,
} from "@/lib/routes/estimates";
import type { LocationPoint, OptimizedRouteResult } from "@/types/domain";

const RouteMarkers = dynamic(
  () =>
    import("@/components/map/RouteMarkers").then((m) => m.RouteMarkers),
  { ssr: false },
);

const MapController = dynamic(
  () =>
    import("@/components/map/MapController").then((m) => m.MapController),
  { ssr: false },
);

export interface RouteResultProps {
  result: OptimizedRouteResult;
  onBack: () => void;
  onGoHome: () => void;
  onEditVehicle: () => void;
  fuelConsumptionKmPerLiter: number;
  fuelPricePerLiter: number;
}

export function RouteResult({
  result,
  onBack,
  onGoHome,
  onEditVehicle,
  fuelConsumptionKmPerLiter,
  fuelPricePerLiter,
}: RouteResultProps) {
  const { estimate, orderedStops } = result;
  const { status, user } = useAuthSession();
  const ownerIdentity = status === "authenticated" && user
    ? `account:${user.id}`
    : status === "anonymous" ? "guest" : "pending";
  const identity = getHandoffIdentity(ownerIdentity, result.routePlanId);
  const mapRef = React.useRef<LeafletMap | null>(null);
  const handleMapReady = React.useCallback((map: LeafletMap) => {
    mapRef.current = map;
  }, []);

  const mapCenter: [number, number] = React.useMemo(() => {
    if (orderedStops.length === 0) return [-6.2088, 106.8456];
    const sumLat = orderedStops.reduce((sum, s) => sum + s.latitude, 0);
    const sumLng = orderedStops.reduce((sum, s) => sum + s.longitude, 0);
    return [sumLat / orderedStops.length, sumLng / orderedStops.length];
  }, [orderedStops]);

  const [handoffOpen, setHandoffOpen] = React.useState(false);
  const [handoffProgression, setHandoffProgression] = React.useState<HandoffProgression | null>(null);
  const [previousIdentity, setPreviousIdentity] = React.useState(identity);
  if (previousIdentity !== identity) {
    setPreviousIdentity(identity);
    setHandoffProgression(null);
  }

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

  const hasHandoff = googleMapsSegments.length > 0;

  let customerNumber = 0;

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <RouteFlowHeader
        title="Hasil Rute Optimal"
        onBack={onBack}
        width="wide"
      />
      <main className="flex flex-1 flex-col bg-background">
        <div
          className={cn(
            "mx-auto flex w-full flex-1 flex-col gap-4 px-5 py-4 md:grid md:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] md:items-start md:gap-5 md:px-8 md:py-7",
            getShellWidthClass("wide"),
          )}
        >
          <div className="relative isolate overflow-hidden rounded-xl md:sticky md:top-20 md:row-span-3">
            <MapShell
              center={mapCenter}
              zoom={13}
              zoomControl={false}
              className="h-48 w-full md:h-[32rem]"
            >
              <MapController onMapReady={handleMapReady} />
              <RouteMarkers
                stops={orderedStops}
                routeGeometry={result.routeGeometry}
              />
            </MapShell>
            {/*
            <div className="absolute left-3 top-3">
              <Badge className="bg-[#2d9354] text-primary-foreground">
                Rute Optimal
              </Badge>
            </div>
            */}
            <MapZoomControls
              onZoomIn={() => mapRef.current?.zoomIn()}
              onZoomOut={() => mapRef.current?.zoomOut()}
              className="absolute bottom-3 left-3 z-[1000]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Card className="border-border p-4">
              <div className="flex items-center gap-2 text-muted-foreground">
                <MapPin className="h-4 w-4" aria-hidden />
                <span className="text-xs font-medium">Total Jarak</span>
              </div>
              <p className="mt-1.5 text-lg font-bold text-foreground">
                {formatDistanceKm(estimate.totalDistanceMeters)}
              </p>
            </Card>
            <Card className="border-border p-4">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Clock className="h-4 w-4" aria-hidden />
                <span className="text-xs font-medium">Estimasi Waktu</span>
              </div>
              <p className="mt-1.5 text-lg font-bold text-foreground">
                {formatDurationMinutes(estimate.totalDurationSeconds)}
              </p>
            </Card>
          </div>

          <Card className="border-border p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-foreground">
                Estimasi Biaya Operasional
              </h3>
              <button
                type="button"
                onClick={onEditVehicle}
                className="flex items-center gap-1 text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-sm"
              >
                <Pencil className="h-3 w-3" aria-hidden />
                Ubah Kendaraan
              </button>
            </div>
            <Separator className="my-3" />
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Fuel className="h-4 w-4" aria-hidden />
                  <span className="text-xs font-medium">BBM Dibutuhkan</span>
                </div>
                <span className="text-sm font-semibold text-foreground">
                  {estimate.estimatedFuelLiters.toFixed(2)} L
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  Estimasi Biaya
                </span>
                <span className="text-base font-bold text-primary">
                  {formatRupiah(estimate.estimatedFuelCost)}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{fuelConsumptionKmPerLiter} km/L</span>
                <span>{formatRupiah(fuelPricePerLiter)}/L</span>
              </div>
            </div>
          </Card>

          <div>
            <h3 className="mb-3 text-sm font-semibold text-foreground">
              Detail Perjalanan
            </h3>
            <div className="space-y-0">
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
                  <div key={stop.id} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <div
                        className={cn(
                          "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                          isStart
                            ? "bg-primary text-primary-foreground"
                            : isEnd
                              ? "bg-muted-foreground text-white"
                              : "bg-[#2d9354] text-white",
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
                    <div className="flex-1 pb-4">
                      <p className="text-sm font-semibold text-foreground">
                        {stop.nameSnapshot}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                        {stop.addressSnapshot}
                      </p>
                      {segmentDistance ? (
                        <div className="mt-1 flex items-center gap-1 text-xs text-primary">
                          <Navigation className="h-3 w-3" aria-hidden />
                          <span>{segmentDistance}</span>
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </main>
      <RouteFlowActionBar
        width="wide"
        innerClassName="space-y-2 px-4 md:px-8"
      >
          {hasHandoff ? (
            <Button
              type="button"
              className="h-12 w-full rounded-xl bg-[#2d9354] text-sm font-semibold hover:bg-[#2d9354]/90"
              onClick={() => setHandoffOpen(true)}
            >
              <ExternalLink className="h-4 w-4" aria-hidden />
              Buka di Google Maps
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            className="h-12 w-full rounded-xl text-sm font-semibold"
            onClick={onGoHome}
          >
            <Home className="h-4 w-4" aria-hidden />
            Kembali Ke Halaman Utama
          </Button>
      </RouteFlowActionBar>

      <GoogleMapsHandoff
        open={handoffOpen}
        onOpenChange={setHandoffOpen}
        segments={googleMapsSegments}
        stops={orderedStops}
        routePlanId={result.routePlanId}
        ownerIdentity={ownerIdentity}
        progression={ownerIdentity === "pending" ? null : handoffProgression}
        onProgressionChange={setHandoffProgression}
      />
    </div>
  );
}
