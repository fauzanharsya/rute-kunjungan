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
} from "lucide-react";

import { RouteFlowShell } from "@/components/route/RouteFlowShell";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { MapShell } from "@/components/map/MapShell";
import { LocationPicker } from "@/components/map/LocationPicker";
import { SavedAddressPicker } from "@/components/route/SavedAddressPicker";
import { useCurrentLocation } from "@/hooks/use-current-location";
import { useSavedAddresses } from "@/hooks/use-saved-addresses";
import { useRouter } from "next/navigation";
import type { LocationPoint, SavedAddress } from "@/types/domain";

const LocationMarker = dynamic(
  () =>
    import("@/components/map/LocationMarker").then((m) => m.LocationMarker),
  { ssr: false },
);

const DEFAULT_MAP_CENTER: [number, number] = [-6.2088, 106.8456];
const DEFAULT_MAP_ZOOM = 14;

interface Coordinates {
  latitude: number;
  longitude: number;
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
  onStartPointSet: (point: LocationPoint) => void;
}

type View = "main" | "savedAddresses";

const CATEGORY_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  Rumah: Home,
  Toko: Store,
  Gudang: Warehouse,
};

export function StartPointStep({ onBack, onStartPointSet }: StartPointStepProps) {
  const [view, setView] = React.useState<View>("main");
  const [showMapPicker, setShowMapPicker] = React.useState(false);
  const [gpsActive, setGpsActive] = React.useState(false);
  const [previewPosition, setPreviewPosition] =
    React.useState<Coordinates | null>(null);
  const confirmedGpsPositionRef = React.useRef<string | null>(null);
  const router = useRouter();

  const { addresses, loading, error, refresh } = useSavedAddresses();
  const {
    requestLocation,
    position,
    loading: locationLoading,
    error: locationError,
    supported: locationSupported,
  } = useCurrentLocation();

  const gpsError = gpsActive && locationError ? locationError : null;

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
    if (!shouldConfirmExplicitGpsResult(gpsActive, position)) return;
    const positionKey = `${position.latitude}:${position.longitude}`;
    if (confirmedGpsPositionRef.current === positionKey) return;
    confirmedGpsPositionRef.current = positionKey;
    const params = new URLSearchParams();
    params.set("lat", String(position.latitude));
    params.set("lng", String(position.longitude));
    fetch(`/api/geocode/reverse?${params.toString()}`)
      .then((res) => res.json())
      .then((data) => {
        const point: LocationPoint = {
          label: data.data?.label ?? "Lokasi GPS Saat Ini",
          address: data.data?.address ?? `${position.latitude}, ${position.longitude}`,
          latitude: position.latitude,
          longitude: position.longitude,
          source: "gps",
        };
        onStartPointSet(point);
      })
      .catch(() => {
        const point: LocationPoint = {
          label: "Lokasi GPS Saat Ini",
          address: `${position.latitude}, ${position.longitude}`,
          latitude: position.latitude,
          longitude: position.longitude,
          source: "gps",
        };
        onStartPointSet(point);
      })
      .finally(() => setGpsActive(false));
  }, [position, onStartPointSet, gpsActive]);

  const handleGps = () => {
    confirmedGpsPositionRef.current = null;
    setGpsActive(true);
    requestLocation();
  };

  const handleSelectSavedAddress = React.useCallback(
    (address: SavedAddress) => {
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
    [onStartPointSet],
  );

  const handleMapConfirm = (point: LocationPoint) => {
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
        <div className="relative flex-1 overflow-hidden">
          <MapShell
            key={
              previewPosition
                ? `${previewPosition.latitude}:${previewPosition.longitude}`
                : "default"
            }
            center={
              previewPosition
                ? [previewPosition.latitude, previewPosition.longitude]
                : DEFAULT_MAP_CENTER
            }
            zoom={DEFAULT_MAP_ZOOM}
            zoomControl={false}
            className="absolute inset-0 rounded-none border-0 [&_.leaflet-tile-pane]:opacity-60"
          >
            {previewPosition ? (
              <LocationMarker
                latitude={previewPosition.latitude}
                longitude={previewPosition.longitude}
                viewportOffsetY={180}
              />
            ) : null}
          </MapShell>
          <div
            className="pointer-events-none absolute inset-0 z-[500] bg-gradient-to-b from-background/80 via-background/0 to-background/35"
            aria-hidden
          />

          <div className="pointer-events-none absolute inset-0 z-[600]">
            <div className="relative mx-auto h-full w-full max-w-5xl">
              <div className="pointer-events-auto absolute inset-x-0 bottom-0 rounded-t-2xl border-t border-border bg-card p-5 shadow-[0_-4px_12px_rgba(0,0,0,0.08)] md:bottom-5 md:left-auto md:right-5 md:w-[28rem] md:rounded-2xl md:border">
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-border" aria-hidden />

            <h2 className="mb-3 text-base font-bold tracking-tight text-foreground">
              Mulai rute dari mana?
            </h2>

            <Button
              type="button"
              className="h-12 w-full rounded-xl bg-[#2d9354] text-sm font-semibold hover:bg-[#2d9354]/90"
              onClick={handleGps}
              disabled={gpsActive && locationLoading}
            >
              {gpsActive && locationLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  Mengambil lokasi...
                </>
              ) : (
                <>
                  <LocateFixed className="h-4 w-4" aria-hidden />
                  Gunakan GPS Saat Ini
                </>
              )}
            </Button>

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
                  return (
                    <button
                      key={address.id}
                      type="button"
                      onClick={() => handleSelectSavedAddress(address)}
                      className="flex flex-col items-start gap-2 rounded-xl border border-border bg-card p-3 text-left transition-colors hover:border-primary/40 hover:bg-accent"
                    >
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Icon className="h-4 w-4" aria-hidden />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-foreground">
                          {address.label}
                        </p>
                        <p className="mt-0.5 line-clamp-1 text-[10px] text-muted-foreground">
                          {address.address}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : null}

            <div className="flex flex-col gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-11 w-full rounded-xl text-sm font-semibold"
                onClick={() => setView("savedAddresses")}
              >
                <MapPin className="h-4 w-4" aria-hidden />
                Pilih dari Alamat Tersimpan
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-11 w-full rounded-xl text-sm font-semibold"
                onClick={() => setShowMapPicker(true)}
              >
                <Search className="h-4 w-4" aria-hidden />
                Cari Lokasi di Peta
              </Button>
            </div>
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
          onSelect={handleSelectSavedAddress}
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
