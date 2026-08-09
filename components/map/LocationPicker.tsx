"use client";

import * as React from "react";
import dynamic from "next/dynamic";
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
import { MapShell } from "@/components/map/MapShell";
import type { LocationPoint } from "@/types/domain";
import type { NominatimSearchResult } from "@/lib/nominatim/client";

const MapController = dynamic(
  () =>
    import("@/components/map/MapController").then((m) => m.MapController),
  { ssr: false },
);

const DEFAULT_CENTER: [number, number] = [-6.2088, 106.8456];
const DEFAULT_ZOOM = 14;

export interface LocationPickerProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (point: LocationPoint) => void;
  initialCenter?: { latitude: number; longitude: number };
  title?: string;
  requireResolvedAddress?: boolean;
}

interface SearchResult {
  label: string;
  address: string;
  latitude: number;
  longitude: number;
}

export function LocationPicker({
  open,
  onClose,
  onConfirm,
  initialCenter,
  title = "Pilih Lokasi di Peta",
  requireResolvedAddress = false,
}: LocationPickerProps) {
  const mapRef = React.useRef<{
    setView: (lat: number, lng: number, zoom?: number) => void;
    zoomIn: () => void;
    zoomOut: () => void;
  } | null>(null);

  const [mapCenter, setMapCenter] = React.useState<{
    lat: number;
    lng: number;
  }>(
    initialCenter
      ? { lat: initialCenter.latitude, lng: initialCenter.longitude }
      : { lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1] },
  );
  const mapCenterRef = React.useRef(mapCenter);
  const reverseRequestRef = React.useRef(0);
  const [selectedAddress, setSelectedAddress] = React.useState<string>("");
  const [selectedLabel, setSelectedLabel] = React.useState<string>("");
  const [reverseLoading, setReverseLoading] = React.useState(false);
  const [reverseError, setReverseError] = React.useState<string | null>(null);

  const [searchQuery, setSearchQuery] = React.useState("");
  const [searchResults, setSearchResults] = React.useState<SearchResult[]>([]);
  const [searchLoading, setSearchLoading] = React.useState(false);
  const [searchError, setSearchError] = React.useState<string | null>(null);
  const [showResults, setShowResults] = React.useState(false);

  const [gpsLoading, setGpsLoading] = React.useState(false);
  const [gpsError, setGpsError] = React.useState<string | null>(null);

  const handleMapReady = React.useCallback((map: LeafletMapLike) => {
    mapRef.current = {
      setView: (lat: number, lng: number, zoom?: number) => {
        map.setView([lat, lng], zoom ?? map.getZoom());
      },
      zoomIn: () => map.zoomIn(),
      zoomOut: () => map.zoomOut(),
    };
  }, []);

  const reverseGeocode = React.useCallback(
    (center: { lat: number; lng: number }) => {
      const requestId = reverseRequestRef.current + 1;
      reverseRequestRef.current = requestId;
      setReverseLoading(true);
      setReverseError(null);
      if (requireResolvedAddress) {
        setSelectedAddress("");
        setSelectedLabel("");
      }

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
    [requireResolvedAddress],
  );

  const handleMoveEnd = React.useCallback(
    (center: { lat: number; lng: number }) => {
      mapCenterRef.current = center;
      setMapCenter(center);
      reverseGeocode(center);
    },
    [reverseGeocode],
  );

  React.useEffect(() => {
    if (!open || !requireResolvedAddress) return;

    reverseGeocode(mapCenterRef.current);

    return () => {
      reverseRequestRef.current += 1;
    };
  }, [open, requireResolvedAddress, reverseGeocode]);

  const handleSearch = React.useCallback(() => {
    const query = searchQuery.trim();
    if (query.length === 0) return;

    setSearchLoading(true);
    setSearchError(null);

    const params = new URLSearchParams();
    params.set("q", query);

    fetch(`/api/geocode/search?${params.toString()}`)
      .then((res) => res.json())
      .then((data) => {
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
        setSearchError("Gagal melakukan pencarian.");
        setSearchResults([]);
      })
      .finally(() => {
        setSearchLoading(false);
      });
  }, [searchQuery]);

  const handleSelectSearchResult = (result: SearchResult) => {
    const center = { lat: result.latitude, lng: result.longitude };
    reverseRequestRef.current += 1;
    mapCenterRef.current = center;
    setMapCenter(center);
    setSelectedAddress(result.address);
    setSelectedLabel(result.label);
    setReverseLoading(false);
    setReverseError(null);
    mapRef.current?.setView(result.latitude, result.longitude, 16);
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

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const center = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        mapCenterRef.current = center;
        setMapCenter(center);
        mapRef.current?.setView(center.lat, center.lng, 16);
        setGpsLoading(false);
        reverseGeocode(center);
      },
      (err) => {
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
    if (requireResolvedAddress && !selectedAddress) return;

    const point: LocationPoint = {
      label: selectedLabel || selectedAddress || "Lokasi Terpilih",
      address: selectedAddress || `${mapCenter.lat}, ${mapCenter.lng}`,
      latitude: mapCenter.lat,
      longitude: mapCenter.lng,
      source: "map",
    };
    onConfirm(point);
  };

  const displayAddress = reverseLoading
    ? "Mencari alamat..."
    : reverseError
      ? reverseError
      : selectedAddress || "Geser peta untuk memilih lokasi";

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background">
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

        <div className="pointer-events-none absolute inset-0 z-[900] flex items-center justify-center">
          <div className="relative flex flex-col items-center">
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

        <div className="absolute bottom-48 left-3 z-[1000] flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-md">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn()}
            aria-label="Perbesar peta"
            className="flex h-11 w-11 items-center justify-center text-xl font-semibold text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            +
          </button>
          <div className="h-px bg-border" aria-hidden />
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut()}
            aria-label="Perkecil peta"
            className="flex h-11 w-11 items-center justify-center text-xl font-semibold text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            −
          </button>
        </div>

        <div className="absolute bottom-48 right-3 z-[1000] flex flex-col gap-2">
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
          <div className="absolute bottom-[18.5rem] left-1/2 z-[1000] w-[calc(100%-5rem)] max-w-[600px] -translate-x-1/2 rounded-lg border border-destructive/30 bg-card p-3 shadow-md">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-destructive" aria-hidden />
              <span className="text-xs text-destructive">{gpsError}</span>
            </div>
          </div>
        ) : null}

        <div className="absolute bottom-3 left-1/2 z-[1000] w-[calc(100%-1.5rem)] max-w-[672px] -translate-x-1/2 rounded-2xl border border-border bg-card/95 p-4 shadow-xl backdrop-blur-sm">
          <div className="mb-3 flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Lokasi Terpilih
                </span>
                {!reverseLoading && !reverseError && selectedAddress ? (
                  <Badge variant="secondary" className="bg-primary/10 text-primary">
                    PIN AKURAT
                  </Badge>
                ) : null}
              </div>
              <p
                className={cn(
                  "text-sm",
                  reverseError ? "text-destructive" : "text-foreground",
                )}
              >
                {displayAddress}
              </p>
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
              disabled={
                requireResolvedAddress
                  ? reverseLoading || !selectedAddress
                  : reverseLoading && !selectedAddress
              }
            >
              Konfirmasi Lokasi
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface LeafletMapLike {
  setView: (center: [number, number], zoom?: number) => void;
  getZoom: () => number;
  zoomIn: () => void;
  zoomOut: () => void;
}
