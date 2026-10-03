"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { createPortal } from "react-dom";
import {
  MapPin,
  Search,
  LocateFixed,
  X,
  Loader2,
  AlertCircle,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { MapShell } from "@/components/map/MapShell";
import { MapZoomControls } from "@/components/map/MapZoomControls";
import type { LocationPoint } from "@/types/domain";
import type { NominatimSearchResult } from "@/lib/nominatim/client";

const MapController = dynamic(
  () =>
    import("@/components/map/MapController").then((m) => m.MapController),
  { ssr: false },
);

const DEFAULT_CENTER: [number, number] = [-6.2088, 106.8456];
const DEFAULT_ZOOM = 14;
const subscribeToClient = () => () => undefined;
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

export const MAP_PIN_TOP_INSET = 72;
export const MAP_CARD_BOTTOM_OFFSET = 12;
export const MAP_FOOTER_GAP = 12;
export const MAP_CONTROLS_CLEARANCE = 90;
export const DEFAULT_MAP_FOOTER_INSET = 248;

export function computeMapFooterInset(cardHeight: number): number {
  return cardHeight + MAP_CARD_BOTTOM_OFFSET + MAP_FOOTER_GAP;
}

export function computeMapPinCenterY(
  mapHeight: number,
  footerInset: number,
  topInset: number = MAP_PIN_TOP_INSET,
): number {
  const usableHeight = Math.max(mapHeight - topInset - footerInset, 0);
  return topInset + usableHeight / 2;
}

type PickedPoint = { lat: number; lng: number };

export function createPickerCamera(
  map: LeafletMapSurface,
  inset: number,
  onSelection: (point: PickedPoint) => void,
  onReadyChange?: (ready: boolean) => void,
) {
  let footerInset = inset;
  let selected: PickedPoint | null = null;
  let programmedCenter: PickedPoint | null = null;
  let pendingReverse = false;
  let supersededCenters: PickedPoint[] = [];
  let publishedReady = false;

  const publishReady = () => {
    const ready = selected !== null && !pendingReverse && programmedCenter === null;
    if (ready === publishedReady) return;
    publishedReady = ready;
    onReadyChange?.(ready);
  };

  const nearCenter = (a: PickedPoint, b: PickedPoint) => {
    const actual = map.project([a.lat, a.lng], map.getZoom());
    const expected = map.project([b.lat, b.lng], map.getZoom());
    return Math.hypot(actual.x - expected.x, actual.y - expected.y) <= 2;
  };

  const pinPoint = (): PickedPoint => {
    const size = map.getSize();
    const point = map.containerPointToLatLng([
      size.x / 2,
      computeMapPinCenterY(size.y, footerInset),
    ]);
    return { lat: point.lat, lng: point.lng };
  };

  const handleMoveEnd = (center: PickedPoint) => {
    if (programmedCenter) {
      if (nearCenter(center, programmedCenter)) {
        supersededCenters = [];
        programmedCenter = null;
        if (pendingReverse) {
          pendingReverse = false;
          selected = pinPoint();
          onSelection(selected);
        }
        publishReady();
        return;
      }
      if (supersededCenters.some((previous) => nearCenter(center, previous))) {
        return;
      }
      programmedCenter = null;
      pendingReverse = false;
      supersededCenters = [];
    }
    const point = pinPoint();
    if (selected && point.lat === selected.lat && point.lng === selected.lng) {
      publishReady();
      return;
    }
    selected = point;
    onSelection(point);
    publishReady();
  };

  const focus = (point: PickedPoint, zoom = map.getZoom(), reverse = false) => {
    const size = map.getSize();
    const projected = map.project([point.lat, point.lng], zoom);
    const center = map.unproject(
      [projected.x, projected.y + size.y / 2 - computeMapPinCenterY(size.y, footerInset)],
      zoom,
    );
    if (programmedCenter && !nearCenter(programmedCenter, center)) {
      supersededCenters.push(programmedCenter);
    }
    programmedCenter = center;
    pendingReverse = reverse;
    publishReady();
    map.setView([center.lat, center.lng], zoom, { animate: false });
    const currentCenter = map.getCenter();
    if (programmedCenter && map.getZoom() === zoom && nearCenter(currentCenter, programmedCenter)) {
      handleMoveEnd(currentCenter);
    }
  };

  return {
    getSelected: () => selected,
    isSettled: () => !pendingReverse && !programmedCenter,
    getPinPoint: pinPoint,
    initialize: (point?: PickedPoint) => {
      if (point) {
        selected = point;
        focus(point, map.getZoom(), true);
      } else {
        selected = pinPoint();
        onSelection(selected);
        publishReady();
      }
    },
    selectSearchResult: (point: PickedPoint) => {
      selected = point;
      focus(point, 16);
    },
    selectGps: (point: PickedPoint) => {
      selected = point;
      focus(point, 16, true);
    },
    updateFooterInset: (nextInset: number) => {
      if (nextInset === footerInset) return;
      footerInset = nextInset;
      if (selected) focus(selected, map.getZoom(), pendingReverse);
    },
    onMoveEnd: handleMoveEnd,
  };
}

export interface LocationPickerConfirmMeta {
  addressResolved: boolean;
}

export interface LocationPickerProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (point: LocationPoint, meta: LocationPickerConfirmMeta) => void;
  initialCenter?: { latitude: number; longitude: number };
  title?: string;
  requireResolvedAddress?: boolean;
}

export function isLocationConfirmEnabled(
  cameraReady: boolean,
  reverseLoading: boolean,
  selectedAddress: string,
  requireResolvedAddress: boolean,
): boolean {
  if (!cameraReady) return false;
  return requireResolvedAddress
    ? !reverseLoading && selectedAddress.trim().length > 0
    : !(reverseLoading && !selectedAddress);
}

interface SearchResult {
  label: string;
  address: string;
  latitude: number;
  longitude: number;
}

export function LocationPicker(props: LocationPickerProps) {
  const canUseDom = React.useSyncExternalStore(
    subscribeToClient,
    getClientSnapshot,
    getServerSnapshot,
  );

  if (!props.open || !canUseDom) return null;
  return <LocationPickerContent {...props} />;
}

function LocationPickerContent({
  onClose,
  onConfirm,
  initialCenter,
  title = "Pilih Lokasi di Peta",
  requireResolvedAddress = false,
}: LocationPickerProps) {
  const cameraRef = React.useRef<ReturnType<typeof createPickerCamera> | null>(null);
  const mapSurfaceRef = React.useRef<LeafletMapSurface | null>(null);
  const footerCardRef = React.useRef<HTMLDivElement | null>(null);
  const [footerInset, setFooterInset] = React.useState(
    DEFAULT_MAP_FOOTER_INSET,
  );
  const footerInsetRef = React.useRef(footerInset);
  const settledForOpenRef = React.useRef(false);
  const [mapCenter] = React.useState<{
    lat: number;
    lng: number;
  }>(
    initialCenter
      ? { lat: initialCenter.latitude, lng: initialCenter.longitude }
      : { lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1] },
  );
  const reverseRequestRef = React.useRef(0);
  const searchRequestRef = React.useRef(0);
  const gpsRequestRef = React.useRef(0);
  const [selectedAddress, setSelectedAddress] = React.useState<string>("");
  const [selectedLabel, setSelectedLabel] = React.useState<string>("");
  const [reverseLoading, setReverseLoading] = React.useState(false);
  const [reverseError, setReverseError] = React.useState<string | null>(null);
  const [cameraReady, setCameraReady] = React.useState(false);

  const [searchQuery, setSearchQuery] = React.useState("");
  const [searchResults, setSearchResults] = React.useState<SearchResult[]>([]);
  const [searchLoading, setSearchLoading] = React.useState(false);
  const [searchError, setSearchError] = React.useState<string | null>(null);
  const [showResults, setShowResults] = React.useState(false);

  const [gpsLoading, setGpsLoading] = React.useState(false);
  const [gpsError, setGpsError] = React.useState<string | null>(null);

  const applyFooterInset = React.useCallback((height: number) => {
    if (height <= 0) return;
    const inset = computeMapFooterInset(height);
    if (inset === footerInsetRef.current) return;
    footerInsetRef.current = inset;
    cameraRef.current?.updateFooterInset(inset);
    setFooterInset(inset);
  }, []);

  const settleFooterInset = React.useCallback(() => {
    const element = footerCardRef.current;
    if (!element) return;
    applyFooterInset(element.getBoundingClientRect().height);
  }, [applyFooterInset]);

  React.useEffect(() => {
    const element = footerCardRef.current;
    if (!element || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(() => {
      applyFooterInset(element.getBoundingClientRect().height);
    });
    observer.observe(element);
    applyFooterInset(element.getBoundingClientRect().height);

    return () => observer.disconnect();
  }, [applyFooterInset]);

  const reverseGeocode = React.useCallback(
    (center: { lat: number; lng: number }) => {
      const requestId = reverseRequestRef.current + 1;
      reverseRequestRef.current = requestId;
      setReverseLoading(true);
      setReverseError(null);
      setSelectedAddress("");
      setSelectedLabel("");

      const params = new URLSearchParams();
      params.set("lat", String(center.lat));
      params.set("lng", String(center.lng));

      fetch(`/api/geocode/reverse?${params.toString()}`)
        .then((res) => res.json())
        .then((data) => {
          if (requestId !== reverseRequestRef.current) return;
          if (data.error) {
            setSelectedAddress("");
            setSelectedLabel("");
            setReverseError("Alamat tidak ditemukan untuk lokasi ini.");
            return;
          }
          setSelectedAddress(data.data?.address ?? "");
          setSelectedLabel(data.data?.label ?? "");
        })
        .catch(() => {
          if (requestId !== reverseRequestRef.current) return;
          setSelectedAddress("");
          setSelectedLabel("");
          setReverseError("Gagal mendapatkan alamat.");
        })
        .finally(() => {
          if (requestId === reverseRequestRef.current) {
            setReverseLoading(false);
          }
        });
    },
    [],
  );

  const handleMapReady = React.useCallback(
    (map: LeafletMapSurface) => {
      if (settledForOpenRef.current) return;
      mapSurfaceRef.current = map;
      settledForOpenRef.current = true;
      setCameraReady(false);
      setSelectedAddress("");
      setSelectedLabel("");
      setReverseError(null);
      setReverseLoading(false);
      setSearchResults([]);
      setSearchQuery("");
      setShowResults(false);
      setSearchLoading(false);
      setGpsError(null);
      setGpsLoading(false);
      settleFooterInset();
      const camera = createPickerCamera(
        map,
        footerInsetRef.current,
        reverseGeocode,
        setCameraReady,
      );
      cameraRef.current = camera;
      camera.initialize(
        initialCenter
          ? { lat: initialCenter.latitude, lng: initialCenter.longitude }
          : undefined,
      );
    },
    [initialCenter, reverseGeocode, settleFooterInset],
  );

  const handleMoveEnd = React.useCallback(
    (center: { lat: number; lng: number }) => {
      cameraRef.current?.onMoveEnd(center);
    },
    [],
  );

  const handleSearch = React.useCallback(() => {
    const query = searchQuery.trim();
    if (query.length === 0) return;

    setSearchLoading(true);
    setSearchError(null);
    const requestId = ++searchRequestRef.current;

    const params = new URLSearchParams();
    params.set("q", query);

    fetch(`/api/geocode/search?${params.toString()}`)
      .then((res) => res.json())
      .then((data) => {
        if (requestId !== searchRequestRef.current) return;
        if (data.error) {
          setSearchError("Pencarian gagal. Coba lagi.");
          setSearchResults([]);
          return;
        }
        const results: SearchResult[] = (data.data ?? []) as NominatimSearchResult[];
        setSearchResults(results);
        setShowResults(true);
      })
      .catch(() => {
        if (requestId !== searchRequestRef.current) return;
        setSearchError("Gagal melakukan pencarian.");
        setSearchResults([]);
      })
      .finally(() => {
        if (requestId === searchRequestRef.current) setSearchLoading(false);
      });
  }, [searchQuery]);

  const handleSelectSearchResult = (result: SearchResult) => {
    reverseRequestRef.current += 1;
    searchRequestRef.current += 1;
    setSelectedAddress(result.address);
    setSelectedLabel(result.label);
    setReverseLoading(false);
    setReverseError(null);
    cameraRef.current?.selectSearchResult({ lat: result.latitude, lng: result.longitude });
    setShowResults(false);
    setSearchQuery(result.label);
  };

  const handleGps = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsError("Geolocation tidak didukung oleh browser Anda.");
      return;
    }

    setGpsLoading(true);
    setGpsError(null);
    const requestId = ++gpsRequestRef.current;

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (requestId !== gpsRequestRef.current) return;
        reverseRequestRef.current += 1;
        setSelectedAddress("");
        setSelectedLabel("");
        setReverseLoading(true);
        const center = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        cameraRef.current?.selectGps(center);
        setGpsLoading(false);
      },
      (err) => {
        if (requestId !== gpsRequestRef.current) return;
        setGpsLoading(false);
        switch (err.code) {
          case err.PERMISSION_DENIED:
            setGpsError(
              "Izin lokasi ditolak. Aktifkan akses lokasi di pengaturan browser Anda.",
            );
            break;
          case err.POSITION_UNAVAILABLE:
            setGpsError(
              "Posisi tidak tersedia. Periksa sinyal GPS atau koneksi Anda.",
            );
            break;
          case err.TIMEOUT:
            setGpsError("Waktu permintaan lokasi habis. Coba lagi.");
            break;
          default:
            setGpsError("Gagal mendapatkan lokasi. Coba lagi.");
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 300000,
      },
    );
  };

  const handleConfirm = () => {
    if (!isLocationConfirmEnabled(cameraReady, reverseLoading, selectedAddress, requireResolvedAddress)) return;

    const camera = cameraRef.current;
    if (!camera?.isSettled()) return;
    const target = camera.getSelected();
    if (!target) return;
    const addressResolved = selectedAddress.trim().length > 0;
    const point: LocationPoint = {
      label: selectedLabel || selectedAddress || "Lokasi Terpilih",
      address: addressResolved
        ? selectedAddress
        : `${target.lat}, ${target.lng}`,
      latitude: target.lat,
      longitude: target.lng,
      source: "map",
    };
    onConfirm(point, { addressResolved });
  };

  const displayAddress = reverseLoading
    ? "Mencari alamat..."
    : reverseError
      ? reverseError
      : selectedAddress || "Geser peta untuk memilih lokasi";

  const hasResolvedAddress = !reverseLoading && !reverseError && selectedAddress.length > 0;

  return createPortal(
    <div className="fixed inset-0 z-[1100] flex flex-col bg-background">
      <div className="flex h-14 items-center gap-2 border-b border-border bg-card px-2">
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <X className="h-5 w-5" aria-hidden />
        </button>
        <h2 className="flex-1 truncate text-center text-base font-semibold tracking-tight">
          {title}
        </h2>
        <div className="h-10 w-10 shrink-0" aria-hidden />
      </div>

      <div className="relative flex-1 overflow-hidden">
        <MapShell
          center={[mapCenter.lat, mapCenter.lng]}
          zoom={DEFAULT_ZOOM}
          zoomControl={false}
          className="absolute inset-0 rounded-none border-0"
        >
          <MapController
            onMapReady={handleMapReady}
            onMoveEnd={handleMoveEnd}
          />
        </MapShell>

        <div
          className="pointer-events-none absolute inset-x-0 top-0 z-[900]"
          style={{
            bottom: footerInset,
            paddingTop: MAP_PIN_TOP_INSET,
          }}
        >
          <div className="relative flex h-full flex-col items-center justify-center">
            <div className="absolute -top-12 h-12 w-12 animate-ping rounded-full bg-primary/20" aria-hidden />
            <MapPin className="h-10 w-10 text-primary drop-shadow-md" aria-hidden />
          </div>
        </div>

        <div className="absolute left-1/2 top-3 z-[1000] w-[calc(100%-1.5rem)] max-w-[672px] -translate-x-1/2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              type="text"
              placeholder="Cari alamat atau lokasi..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (e.target.value.length === 0) setShowResults(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleSearch();
                }
              }}
              className="h-12 rounded-xl border-border bg-card pl-10 pr-10 shadow-md"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setShowResults(false);
                  setSearchResults([]);
                }}
                aria-label="Hapus pencarian"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-md"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            ) : null}
          </div>

          {searchLoading ? (
            <div className="mt-2 flex items-center gap-2 rounded-lg border border-border bg-card p-3 shadow-md">
              <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden />
              <span className="text-sm text-muted-foreground">Mencari...</span>
            </div>
          ) : searchError ? (
            <div className="mt-2 flex items-center gap-2 rounded-lg border border-destructive/30 bg-card p-3 shadow-md">
              <AlertCircle className="h-4 w-4 shrink-0 text-destructive" aria-hidden />
              <span className="text-sm text-destructive">{searchError}</span>
            </div>
          ) : showResults && searchResults.length > 0 ? (
            <div className="mt-2 max-h-64 overflow-y-auto rounded-lg border border-border bg-card shadow-md">
              {searchResults.map((result, index) => (
                <button
                  key={`${result.latitude}-${result.longitude}-${index}`}
                  type="button"
                  onClick={() => handleSelectSearchResult(result)}
                  className="flex w-full items-start gap-3 border-b border-border p-3 text-left last:border-0 transition-colors hover:bg-accent"
                >
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">
                      {result.label}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {result.address}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          ) : showResults && searchResults.length === 0 ? (
            <div className="mt-2 rounded-lg border border-border bg-card p-3 text-center shadow-md">
              <span className="text-sm text-muted-foreground">
                Tidak ada hasil untuk &quot;{searchQuery}&quot;
              </span>
            </div>
          ) : null}
        </div>

        <div className="absolute left-3 z-[1000]" style={{ bottom: footerInset }}>
          <MapZoomControls
          onZoomIn={() => mapSurfaceRef.current?.zoomIn()}
          onZoomOut={() => mapSurfaceRef.current?.zoomOut()}
          />
        </div>

        <div
          className="absolute right-3 z-[1000] flex flex-col gap-2"
          style={{ bottom: footerInset }}
        >
          <button
            type="button"
            onClick={handleGps}
            disabled={gpsLoading}
            aria-label="Gunakan lokasi GPS saya"
            className="flex h-12 w-12 items-center justify-center rounded-full border border-border bg-card text-primary shadow-md transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50"
          >
            {gpsLoading ? (
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
            ) : (
              <LocateFixed className="h-5 w-5" aria-hidden />
            )}
          </button>
        </div>

        {gpsError ? (
          <div
            className="absolute left-1/2 z-[1000] w-[calc(100%-5rem)] max-w-[600px] -translate-x-1/2 rounded-lg border border-destructive/30 bg-card p-3 shadow-md"
            style={{
              bottom:
                footerInset + MAP_CONTROLS_CLEARANCE + MAP_FOOTER_GAP,
            }}
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-destructive" aria-hidden />
              <span className="text-xs text-destructive">{gpsError}</span>
            </div>
          </div>
        ) : null}

        <div
          ref={footerCardRef}
          className="absolute bottom-3 left-1/2 z-[1000] w-[calc(100%-1.5rem)] max-w-[672px] -translate-x-1/2 rounded-2xl border border-border bg-card/95 p-4 shadow-xl backdrop-blur-sm"
        >
          <div className="mb-3 flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex h-6 items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Lokasi Terpilih
                </span>
                {hasResolvedAddress ? (
                  <Badge variant="secondary" className="bg-primary/10 text-primary">
                    PIN AKURAT
                  </Badge>
                ) : null}
              </div>
              {hasResolvedAddress ? (
                <Dialog>
                  <DialogTrigger asChild>
                    <button
                      type="button"
                      title="Tampilkan alamat lengkap"
                      className="block h-[3.75rem] w-full cursor-pointer rounded-md text-left text-sm leading-5 text-foreground transition-colors hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="line-clamp-3">{selectedAddress}</span>
                    </button>
                  </DialogTrigger>
                  <DialogContent
                    overlayClassName="z-[1200]"
                    className="z-[1210] w-[calc(100%-2rem)] max-w-md rounded-2xl sm:w-full"
                  >
                    <DialogHeader>
                      <DialogTitle>Alamat lengkap</DialogTitle>
                      <DialogDescription className="sr-only">
                        Alamat lengkap dari lokasi terpilih di peta.
                      </DialogDescription>
                    </DialogHeader>
                    <p className="break-words text-sm leading-5 text-foreground">
                      {selectedAddress}
                    </p>
                    <DialogClose asChild>
                      <Button type="button" variant="outline" className="h-12 w-full rounded-xl">
                        Tutup
                      </Button>
                    </DialogClose>
                  </DialogContent>
                </Dialog>
              ) : (
                <p
                  className={cn(
                    "line-clamp-3 h-[3.75rem] text-sm leading-5",
                    reverseError ? "text-destructive" : "text-foreground",
                  )}
                >
                  {displayAddress}
                </p>
              )}
            </div>
          </div>
          <div className="flex gap-3">
            <Button
              type="button"
              variant="outline"
              className="h-12 flex-1 rounded-xl"
              onClick={onClose}
            >
              Batal
            </Button>
            <Button
              type="button"
              className="h-12 flex-1 rounded-xl bg-[#2d9354] hover:bg-[#2d9354]/90"
              onClick={handleConfirm}
              disabled={!isLocationConfirmEnabled(cameraReady, reverseLoading, selectedAddress, requireResolvedAddress)}
            >
              Konfirmasi Lokasi
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

interface LeafletMapSurface {
  setView: (center: [number, number], zoom?: number, options?: { animate: boolean }) => void;
  getCenter: () => { lat: number; lng: number };
  getZoom: () => number;
  zoomIn: () => void;
  zoomOut: () => void;
  getSize: () => { x: number; y: number };
  project: (latlng: [number, number], zoom?: number) => { x: number; y: number };
  unproject: (point: [number, number], zoom?: number) => {
    lat: number;
    lng: number;
  };
  containerPointToLatLng: (point: [number, number]) => {
    lat: number;
    lng: number;
  };
}
