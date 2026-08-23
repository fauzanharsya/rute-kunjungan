"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import {
  MapPin,
  LocateFixed,
  Search,
  Loader2,
  AlertCircle,
  RotateCcw,
  ChevronRight,
  Check,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { RouteFlowShell } from "@/components/route/RouteFlowShell";
import { Button } from "@/components/ui/button";
import { MapShell } from "@/components/map/MapShell";
import { MapZoomControls } from "@/components/map/MapZoomControls";
import { LocationPicker } from "@/components/map/LocationPicker";
import { SavedAddressPicker } from "@/components/route/SavedAddressPicker";
import { useCurrentLocation } from "@/hooks/use-current-location";
import { useSavedAddresses } from "@/hooks/use-saved-addresses";
import { useRouter } from "next/navigation";
import type { EndPointMode, LocationPoint, SavedAddress } from "@/types/domain";
import { resolveEffectiveEndPoint } from "@/lib/routes/location-selection";
import {
  beginGpsRequest,
  beginGpsReverseGeocode,
  createGpsRequestGuard,
  finishGpsRequest,
  invalidateGpsRequest,
  isGpsRequestCurrent,
} from "@/lib/routes/gps-request-guard";

const LocationMarker = dynamic(
  () =>
    import("@/components/map/LocationMarker").then((m) => m.LocationMarker),
  { ssr: false },
);

const MapVisibleAreaFocus = dynamic(
  () =>
    import("@/components/map/MapVisibleAreaFocus").then(
      (module) => module.MapVisibleAreaFocus,
    ),
  { ssr: false },
);

const MapController = dynamic(
  () =>
    import("@/components/map/MapController").then(
      (module) => module.MapController,
    ),
  { ssr: false },
);

const DEFAULT_MAP_CENTER: [number, number] = [-6.2088, 106.8456];
const DEFAULT_MAP_ZOOM = 14;
const EXPLICIT_SELECTION_MAP_ZOOM = 17;
const END_POINT_CAMERA_ADJUSTMENTS = {
  mobile: { x: 0, y: 0 },
  desktop: { x: 0, y: 0 },
} as const;

export interface EndPointStepProps {
  onBack: () => void;
  onContinue: () => void;
  startPoint: LocationPoint;
  currentEndPoint: LocationPoint | null;
  currentMode: EndPointMode;
  onSetEndPoint: (point: LocationPoint) => void;
  onSetMode: (mode: EndPointMode) => void;
  continuePending?: boolean;
}

type View = "main" | "savedAddresses";

export function EndPointStep({
  onBack,
  onContinue,
  startPoint,
  currentEndPoint,
  currentMode,
  onSetEndPoint,
  onSetMode,
  continuePending = false,
}: EndPointStepProps) {
  const [view, setView] = React.useState<View>("main");
  const [showMapPicker, setShowMapPicker] = React.useState(false);
  const [gpsActive, setGpsActive] = React.useState(false);
  const [sameAsStartSelected, setSameAsStartSelected] = React.useState(false);
  const gpsGuardRef = React.useRef(createGpsRequestGuard());
  const selectionPanelRef = React.useRef<HTMLDivElement>(null);
  const mapRef = React.useRef<{
    zoomIn: () => void;
    zoomOut: () => void;
  } | null>(null);
  const gpsLoadingGenerationRef = React.useRef<number | null>(null);
  const [activeGpsGeneration, setActiveGpsGeneration] = React.useState<
    number | null
  >(null);
  const router = useRouter();
  const [mobileZoomControlBottom, setMobileZoomControlBottom] =
    React.useState<number | null>(null);

  const { addresses, loading, error, refresh } = useSavedAddresses();
  const {
    requestLocation,
    position,
    loading: locationLoading,
    error: locationError,
  } = useCurrentLocation();

  const gpsError = gpsActive && locationError ? locationError : null;
  const handleMapReady = React.useCallback(
    (map: { zoomIn: () => void; zoomOut: () => void }) => {
      mapRef.current = map;
    },
    [],
  );

  React.useEffect(() => {
    const panel = selectionPanelRef.current;
    if (!panel) return;

    const updateZoomControlPosition = () => {
      setMobileZoomControlBottom(
        window.matchMedia("(min-width: 768px)").matches
          ? null
          : panel.getBoundingClientRect().height + 12,
      );
    };

    const resizeObserver = new ResizeObserver(updateZoomControlPosition);
    resizeObserver.observe(panel);
    window.addEventListener("resize", updateZoomControlPosition);
    updateZoomControlPosition();

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", updateZoomControlPosition);
    };
  }, []);

  React.useEffect(() => {
    const generation = activeGpsGeneration;
    if (generation === null) return;
    if (!isGpsRequestCurrent(gpsGuardRef.current, generation)) return;

    if (locationLoading) {
      gpsLoadingGenerationRef.current = generation;
      return;
    }

    if (locationError) {
      invalidateGpsRequest(gpsGuardRef.current);
      gpsLoadingGenerationRef.current = null;
      return;
    }

    if (
      gpsLoadingGenerationRef.current !== generation ||
      !position ||
      !gpsActive
    ) {
      return;
    }

    const positionKey = `${position.latitude}:${position.longitude}`;
    const controller = beginGpsReverseGeocode(
      gpsGuardRef.current,
      generation,
      positionKey,
    );
    if (!controller) return;

    const params = new URLSearchParams();
    params.set("lat", String(position.latitude));
    params.set("lng", String(position.longitude));
    fetch(`/api/geocode/reverse?${params.toString()}`, {
      signal: controller.signal,
    })
      .then((res) => res.json())
      .then((data) => {
        if (
          !isGpsRequestCurrent(
            gpsGuardRef.current,
            generation,
            controller,
          )
        ) {
          return;
        }
        const point: LocationPoint = {
          label: data.data?.label ?? "Lokasi GPS Saat Ini",
          address: data.data?.address ?? `${position.latitude}, ${position.longitude}`,
          latitude: position.latitude,
          longitude: position.longitude,
          source: "gps",
        };
        onSetEndPoint(point);
        onSetMode("different_location");
      })
      .catch((requestError: unknown) => {
        if (
          requestError instanceof DOMException &&
          requestError.name === "AbortError"
        ) {
          return;
        }
        if (
          !isGpsRequestCurrent(
            gpsGuardRef.current,
            generation,
            controller,
          )
        ) {
          return;
        }
        const point: LocationPoint = {
          label: "Lokasi GPS Saat Ini",
          address: `${position.latitude}, ${position.longitude}`,
          latitude: position.latitude,
          longitude: position.longitude,
          source: "gps",
        };
        onSetEndPoint(point);
        onSetMode("different_location");
      })
      .finally(() => {
        if (
          finishGpsRequest(gpsGuardRef.current, generation, controller)
        ) {
          gpsLoadingGenerationRef.current = null;
          setActiveGpsGeneration(null);
          setGpsActive(false);
        }
      });
  }, [
    activeGpsGeneration,
    gpsActive,
    locationError,
    locationLoading,
    onSetEndPoint,
    onSetMode,
    position,
  ]);

  React.useEffect(
    () => () => {
      invalidateGpsRequest(gpsGuardRef.current);
    },
    [],
  );

  const invalidateExplicitGps = React.useCallback(() => {
    invalidateGpsRequest(gpsGuardRef.current);
    gpsLoadingGenerationRef.current = null;
    setActiveGpsGeneration(null);
    setGpsActive(false);
  }, []);

  const handleGps = () => {
    const generation = beginGpsRequest(gpsGuardRef.current);
    gpsLoadingGenerationRef.current = null;
    setActiveGpsGeneration(generation);
    setGpsActive(true);
    requestLocation();
  };

  const handleSameAsStart = () => {
    invalidateExplicitGps();
    setSameAsStartSelected(true);
    onSetMode("same_as_start");
  };

  const handleSelectSavedAddress = React.useCallback(
    (address: SavedAddress) => {
      invalidateExplicitGps();
      setSameAsStartSelected(false);
      const point: LocationPoint = {
        label: address.label,
        address: address.address,
        latitude: address.latitude,
        longitude: address.longitude,
        source: "saved_address",
      };
      onSetEndPoint(point);
      onSetMode("different_location");
      setView("main");
    },
    [invalidateExplicitGps, onSetEndPoint, onSetMode],
  );

  const handleMapConfirm = (point: LocationPoint) => {
    invalidateExplicitGps();
    setSameAsStartSelected(false);
    setShowMapPicker(false);
    onSetEndPoint(point);
    onSetMode("different_location");
  };

  const effectiveEndPoint = resolveEffectiveEndPoint(
    startPoint,
    currentEndPoint,
    currentMode,
  );
  const hasExplicitEndPoint =
    sameAsStartSelected ||
    (currentMode === "different_location" && currentEndPoint !== null);
  const mapZoom = hasExplicitEndPoint
    ? EXPLICIT_SELECTION_MAP_ZOOM
    : DEFAULT_MAP_ZOOM;
  const canContinue = effectiveEndPoint !== null && !continuePending;

  const selectedAddressId = React.useMemo(() => {
    if (currentMode !== "different_location" || !currentEndPoint) return undefined;
    const match = addresses.find(
      (a) =>
        a.label === currentEndPoint.label &&
        a.address === currentEndPoint.address &&
        a.latitude === currentEndPoint.latitude &&
        a.longitude === currentEndPoint.longitude,
    );
    return match?.id;
  }, [currentMode, currentEndPoint, addresses]);

  return (
    <>
      {view === "main" ? (
        <RouteFlowShell
          title="Tentukan Titik Akhir"
          onBack={onBack}
          currentStep={3}
          width="wide"
          fullWidth
        >
        <div className="relative min-h-[calc(100dvh-7.625rem)] flex-1 overflow-hidden">
          <MapShell
            key={
              effectiveEndPoint
                ? `${effectiveEndPoint.latitude}:${effectiveEndPoint.longitude}`
                : "default"
            }
            center={
              effectiveEndPoint
                ? [effectiveEndPoint.latitude, effectiveEndPoint.longitude]
                : DEFAULT_MAP_CENTER
            }
            zoom={mapZoom}
            zoomControl={false}
            className="absolute inset-0 rounded-none border-0"
          >
            <MapController onMapReady={handleMapReady} />
            {effectiveEndPoint ? (
              <>
                <MapVisibleAreaFocus
                  latitude={effectiveEndPoint.latitude}
                  longitude={effectiveEndPoint.longitude}
                  zoom={mapZoom}
                  overlayRef={selectionPanelRef}
                  cameraAdjustments={END_POINT_CAMERA_ADJUSTMENTS}
                />
                <LocationMarker
                  latitude={effectiveEndPoint.latitude}
                  longitude={effectiveEndPoint.longitude}
                />
              </>
            ) : null}
          </MapShell>
          <div
            className="absolute bottom-48 left-3 z-[1000]"
            style={
              mobileZoomControlBottom === null
                ? undefined
                : { bottom: `${mobileZoomControlBottom}px` }
            }
          >
            <MapZoomControls
              onZoomIn={() => mapRef.current?.zoomIn()}
              onZoomOut={() => mapRef.current?.zoomOut()}
            />
          </div>
          <div className="pointer-events-none absolute inset-0 z-[600]">
            <div className="relative mx-auto h-full w-full max-w-5xl">
              <div
                ref={selectionPanelRef}
                data-map-occlusion="end-point-selection"
                className="pointer-events-auto absolute inset-x-0 bottom-0 rounded-t-2xl border-t border-border bg-card p-5 shadow-[0_-4px_12px_rgba(0,0,0,0.08)] md:bottom-5 md:left-auto md:right-5 md:w-[28rem] md:rounded-2xl md:border"
              >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-border" aria-hidden />

            <h2 className="mb-3 text-base font-bold tracking-tight text-foreground">
              Rute berakhir di mana?
            </h2>

            <div className="space-y-3">
              <button
                type="button"
                onClick={handleSameAsStart}
                className={cn(
                  "flex w-full items-start gap-3 rounded-xl border bg-card p-4 text-left transition-colors",
                  currentMode === "same_as_start"
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/40 hover:bg-accent",
                )}
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <RotateCcw className="h-5 w-5" aria-hidden />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-foreground">
                    Kembali ke Keberangkatan
                  </p>
                  <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                    {startPoint.label} — {startPoint.address}
                  </p>
                </div>
                <div
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2",
                    currentMode === "same_as_start"
                      ? "border-primary bg-primary"
                      : "border-border",
                  )}
                >
                  {currentMode === "same_as_start" ? (
                    <Check className="h-3.5 w-3.5 text-primary-foreground" aria-hidden />
                  ) : null}
                </div>
              </button>

              <button
                type="button"
                onClick={handleGps}
                disabled={gpsActive && locationLoading}
                className={cn(
                  "flex w-full items-start gap-3 rounded-xl border bg-card p-4 text-left transition-colors",
                  currentMode === "different_location" && currentEndPoint?.source === "gps"
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/40 hover:bg-accent",
                  gpsActive && "opacity-70",
                )}
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  {gpsActive && locationLoading ? (
                    <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
                  ) : (
                    <LocateFixed className="h-5 w-5" aria-hidden />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-foreground">
                    Gunakan GPS Saat Ini
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {gpsActive && locationLoading
                      ? "Mengambil lokasi..."
                      : currentMode === "different_location" && currentEndPoint?.source === "gps"
                        ? currentEndPoint.address
                        : "Gunakan lokasi perangkat Anda"}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setView("savedAddresses")}
                className={cn(
                  "flex w-full items-start gap-3 rounded-xl border bg-card p-4 text-left transition-colors",
                  currentMode === "different_location" && currentEndPoint?.source === "saved_address"
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/40 hover:bg-accent",
                )}
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <MapPin className="h-5 w-5" aria-hidden />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-foreground">
                    Alamat Tersimpan
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {currentMode === "different_location" && currentEndPoint?.source === "saved_address"
                      ? currentEndPoint.label
                      : "Pilih dari alamat tersimpan"}
                  </p>
                </div>
                <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
              </button>

              <button
                type="button"
                onClick={() => setShowMapPicker(true)}
                className={cn(
                  "flex w-full items-start gap-3 rounded-xl border bg-card p-4 text-left transition-colors",
                  currentMode === "different_location" && currentEndPoint?.source === "map"
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/40 hover:bg-accent",
                )}
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Search className="h-5 w-5" aria-hidden />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-foreground">
                    Cari Lokasi di Peta
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {currentMode === "different_location" && currentEndPoint?.source === "map"
                      ? currentEndPoint.label
                      : "Cari alamat di peta"}
                  </p>
                </div>
                <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            </div>

            {gpsError ? (
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden />
                <p className="text-xs text-destructive">{gpsError}</p>
              </div>
            ) : null}

            <Button
              type="button"
              className="mt-4 h-12 w-full rounded-xl bg-[#2d9354] text-sm font-semibold hover:bg-[#2d9354]/90"
              disabled={!canContinue}
              aria-busy={continuePending}
              onClick={onContinue}
            >
              {continuePending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : null}
              {continuePending ? "Melanjutkan..." : "Lanjut"}
            </Button>
              </div>
            </div>
          </div>
        </div>
        </RouteFlowShell>
      ) : (
        <SavedAddressPicker
          open
          title="Pilih Alamat Tersimpan"
          currentStep={3}
          savedAddresses={addresses}
          loading={loading}
          error={error}
          onRetry={() => void refresh().catch(() => undefined)}
          selectedAddressId={selectedAddressId}
          onSelect={handleSelectSavedAddress}
          onBack={() => setView("main")}
          onAddNew={() =>
            router.push(
              `/profil/alamat/tambah?returnTo=${encodeURIComponent("/rute/titik-akhir")}`,
            )
          }
        />
      )}

      <LocationPicker
        open={showMapPicker}
        onClose={() => setShowMapPicker(false)}
        onConfirm={handleMapConfirm}
        title="Pilih Lokasi Titik Akhir"
      />
    </>
  );
}
