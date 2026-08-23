"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import {
  MapPin,
  LocateFixed,
  Search,
  Loader2,
  AlertCircle,
  Home,
  Store,
  Warehouse,
  ChevronRight,
} from "lucide-react";

import { RouteFlowShell } from "@/components/route/RouteFlowShell";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { MapShell } from "@/components/map/MapShell";
import { MapZoomControls } from "@/components/map/MapZoomControls";
import { LocationPicker } from "@/components/map/LocationPicker";
import { SavedAddressPicker } from "@/components/route/SavedAddressPicker";
import { useCurrentLocation } from "@/hooks/use-current-location";
import { useSavedAddresses } from "@/hooks/use-saved-addresses";
import { useRouter } from "next/navigation";
import type { LocationPoint, SavedAddress } from "@/types/domain";
import { cn } from "@/lib/utils";
import { isValidLocationPoint } from "@/lib/routes/location-selection";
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
const START_POINT_CAMERA_ADJUSTMENTS = {
  mobile: { x: 0, y: 0 },
  desktop: { x: 0, y: 0 },
} as const;

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export function resolveStartPointMapLocation(
  startPoint: unknown,
  previewPosition: Coordinates | null,
): Coordinates | null {
  return isValidLocationPoint(startPoint) ? startPoint : previewPosition;
}

export function isStartPointContinueEnabled(
  startPoint: unknown,
  navigationPending: boolean,
): boolean {
  return !navigationPending && isValidLocationPoint(startPoint);
}

export function shouldRequestAutomaticLocationPreview(
  supported: boolean,
  permissionState: PermissionState | null,
) {
  return supported && permissionState === "granted";
}

export function shouldConfirmExplicitGpsResult(
  gpsActive: boolean,
  position: Coordinates | null,
): position is Coordinates {
  return gpsActive && position !== null;
}

export interface StartPointStepProps {
  onBack: () => void;
  currentStartPoint: LocationPoint | null;
  onStartPointSet: (point: LocationPoint) => void;
  onContinue: () => void;
  continuePending?: boolean;
}

type View = "main" | "savedAddresses";
type SavedAddressSelectionOrigin = "quick" | "picker";

const CATEGORY_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  Rumah: Home,
  Toko: Store,
  Gudang: Warehouse,
};

export function StartPointStep({
  onBack,
  currentStartPoint,
  onStartPointSet,
  onContinue,
  continuePending = false,
}: StartPointStepProps) {
  const [view, setView] = React.useState<View>("main");
  const [showMapPicker, setShowMapPicker] = React.useState(false);
  const [gpsActive, setGpsActive] = React.useState(false);
  const [quickSelectedAddressId, setQuickSelectedAddressId] =
    React.useState<string | null>(null);
  const [previewPosition, setPreviewPosition] =
    React.useState<Coordinates | null>(null);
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
    supported: locationSupported,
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
  const mapLocation = resolveStartPointMapLocation(
    currentStartPoint,
    previewPosition,
  );
  const mapZoom = isValidLocationPoint(currentStartPoint)
    ? EXPLICIT_SELECTION_MAP_ZOOM
    : DEFAULT_MAP_ZOOM;
  const canContinue = isStartPointContinueEnabled(
    currentStartPoint,
    continuePending,
  );

  const isSelectedSavedAddress = React.useCallback(
    (address: SavedAddress) =>
      currentStartPoint?.source === "saved_address" &&
      currentStartPoint.label === address.label &&
      currentStartPoint.address === address.address &&
      currentStartPoint.latitude === address.latitude &&
      currentStartPoint.longitude === address.longitude,
    [currentStartPoint],
  );

  const selectedAddressId = React.useMemo(
    () => addresses.find(isSelectedSavedAddress)?.id,
    [addresses, isSelectedSavedAddress],
  );
  const quickSavedAddressSelected =
    currentStartPoint?.source === "saved_address" &&
    selectedAddressId !== undefined &&
    selectedAddressId === quickSelectedAddressId;
  const savedAddressCardSelected =
    currentStartPoint?.source === "saved_address" && !quickSavedAddressSelected;

  React.useEffect(() => {
    let active = true;

    if (
      !locationSupported ||
      typeof navigator === "undefined" ||
      !navigator.permissions?.query
    ) {
      return;
    }

    navigator.permissions
      .query({ name: "geolocation" })
      .then((permission) => {
        if (
          !active ||
          !shouldRequestAutomaticLocationPreview(
            locationSupported,
            permission.state,
          )
        ) {
          return;
        }

        navigator.geolocation.getCurrentPosition(
          (currentPosition) => {
            if (!active) return;
            setPreviewPosition({
              latitude: currentPosition.coords.latitude,
              longitude: currentPosition.coords.longitude,
            });
          },
          () => undefined,
          {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 300000,
          },
        );
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [locationSupported]);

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
      !shouldConfirmExplicitGpsResult(gpsActive, position)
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
        onStartPointSet(point);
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
        onStartPointSet(point);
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
    onStartPointSet,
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

  const handleSelectSavedAddress = React.useCallback(
    (address: SavedAddress, origin: SavedAddressSelectionOrigin) => {
      invalidateExplicitGps();
      setQuickSelectedAddressId(origin === "quick" ? address.id : null);
      const point: LocationPoint = {
        label: address.label,
        address: address.address,
        latitude: address.latitude,
        longitude: address.longitude,
        source: "saved_address",
      };
      onStartPointSet(point);
      setView("main");
    },
    [invalidateExplicitGps, onStartPointSet],
  );

  const handleMapConfirm = (point: LocationPoint) => {
    invalidateExplicitGps();
    setShowMapPicker(false);
    onStartPointSet(point);
  };

  return (
    <>
      {view === "main" ? (
        <RouteFlowShell
          title="Tentukan Titik Awal"
          onBack={onBack}
          currentStep={1}
          width="wide"
          fullWidth
        >
        <div className="relative min-h-[calc(100dvh-7.625rem)] flex-1 overflow-hidden">
          <MapShell
            key={
              mapLocation
                ? `${mapLocation.latitude}:${mapLocation.longitude}`
                : "default"
            }
            center={
              mapLocation
                ? [mapLocation.latitude, mapLocation.longitude]
                : DEFAULT_MAP_CENTER
            }
            zoom={mapZoom}
            zoomControl={false}
            className="absolute inset-0 rounded-none border-0"
          >
            <MapController onMapReady={handleMapReady} />
            {mapLocation ? (
              <>
                <MapVisibleAreaFocus
                  latitude={mapLocation.latitude}
                  longitude={mapLocation.longitude}
                  zoom={mapZoom}
                  overlayRef={selectionPanelRef}
                  cameraAdjustments={START_POINT_CAMERA_ADJUSTMENTS}
                />
                <LocationMarker
                  latitude={mapLocation.latitude}
                  longitude={mapLocation.longitude}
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
                data-map-occlusion="start-point-selection"
                className="pointer-events-auto absolute inset-x-0 bottom-0 rounded-t-2xl border-t border-border bg-card p-5 shadow-[0_-4px_12px_rgba(0,0,0,0.08)] md:bottom-5 md:left-auto md:right-5 md:w-[28rem] md:rounded-2xl md:border"
              >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-border" aria-hidden />

            <h2 className="mb-3 text-base font-bold tracking-tight text-foreground">
              Mulai rute dari mana?
            </h2>

            <button
              type="button"
              onClick={handleGps}
              disabled={gpsActive && locationLoading}
              aria-pressed={currentStartPoint?.source === "gps"}
              className={cn(
                "flex w-full items-start gap-3 rounded-xl border bg-card p-4 text-left transition-colors",
                currentStartPoint?.source === "gps"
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
                <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                  {gpsActive && locationLoading
                    ? "Mengambil lokasi..."
                    : currentStartPoint?.source === "gps"
                      ? currentStartPoint.address
                      : "Gunakan lokasi perangkat Anda"}
                </p>
              </div>
            </button>

            {gpsError ? (
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden />
                <p className="text-xs text-destructive">{gpsError}</p>
              </div>
            ) : null}

            <div className="my-4 flex items-center gap-3">
              <Separator className="flex-1" />
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Atau Pilih Cepat
              </span>
              <Separator className="flex-1" />
            </div>

            {addresses.length > 0 ? (
              <div className="mb-3 grid grid-cols-2 gap-3">
                {addresses.slice(0, 2).map((address) => {
                  const Icon = CATEGORY_ICONS[address.category ?? ""] ?? MapPin;
                  const selected =
                    quickSavedAddressSelected && address.id === selectedAddressId;
                  return (
                    <button
                      key={address.id}
                      type="button"
                      onClick={() => handleSelectSavedAddress(address, "quick")}
                      aria-pressed={selected}
                      className={cn(
                        "flex items-center gap-2 rounded-xl border bg-card p-4 text-left transition-colors",
                        selected
                          ? "border-primary bg-primary/5"
                          : "border-border hover:border-primary/40 hover:bg-accent",
                      )}
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Icon className="h-5 w-5" aria-hidden />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {address.label}
                        </p>
                        <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                          {address.address}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : null}

            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => setView("savedAddresses")}
                aria-pressed={savedAddressCardSelected}
                className={cn(
                  "flex w-full items-start gap-3 rounded-xl border bg-card p-4 text-left transition-colors",
                  savedAddressCardSelected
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
                  <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                    {savedAddressCardSelected
                      ? currentStartPoint.label
                      : "Pilih dari alamat tersimpan"}
                  </p>
                </div>
                <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => setShowMapPicker(true)}
                aria-pressed={currentStartPoint?.source === "map"}
                className={cn(
                  "flex w-full items-start gap-3 rounded-xl border bg-card p-4 text-left transition-colors",
                  currentStartPoint?.source === "map"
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
                  <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                    {currentStartPoint?.source === "map"
                      ? currentStartPoint.label || currentStartPoint.address
                      : "Cari alamat di peta"}
                  </p>
                </div>
                <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            </div>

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
          title="Pilih dari Alamat Tersimpan"
          currentStep={1}
          savedAddresses={addresses}
          loading={loading}
          error={error}
          onRetry={() => void refresh().catch(() => undefined)}
          selectedAddressId={savedAddressCardSelected ? selectedAddressId : undefined}
          onSelect={(address) => handleSelectSavedAddress(address, "picker")}
          onBack={() => setView("main")}
          onAddNew={() =>
            router.push(
              `/profil/alamat/tambah?returnTo=${encodeURIComponent("/rute/titik-awal")}`,
            )
          }
        />
      )}

      <LocationPicker
        open={showMapPicker}
        onClose={() => setShowMapPicker(false)}
        onConfirm={handleMapConfirm}
        title="Pilih Lokasi Titik Awal"
      />
    </>
  );
}
