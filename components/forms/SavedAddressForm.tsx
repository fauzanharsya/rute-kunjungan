"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import {
  MapPin,
  Tag,
  Info,
  Save,
  Check,
  Loader2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { MapShell } from "@/components/map/MapShell";
import { MapZoomControls } from "@/components/map/MapZoomControls";
import { LocationPicker } from "@/components/map/LocationPicker";
import type { LocationPickerConfirmMeta } from "@/components/map/LocationPicker";
import { resolveConfirmedAddress } from "@/components/forms/CustomerForm";
import { FormLocationMarker } from "@/components/map/FormLocationMarker";
import { useReverseAddressDisplay } from "@/hooks/use-reverse-address";
import type { LocationPoint } from "@/types/domain";

const MapController = dynamic(
  () =>
    import("@/components/map/MapController").then((m) => m.MapController),
  { ssr: false },
);

interface FormMapSurface {
  zoomIn: () => void;
  zoomOut: () => void;
}

export type AddressCategory = "Toko" | "Rumah" | "Gudang" | "Lainnya";

const CATEGORIES: AddressCategory[] = ["Toko", "Rumah", "Gudang", "Lainnya"];

export function toAddressCategory(value?: string | null): AddressCategory {
  return CATEGORIES.find((category) => category === value) ?? "Lainnya";
}

export interface SavedAddressFormValues {
  label: string;
  address: string;
  category: AddressCategory;
  location: LocationPoint | null;
}

export interface SavedAddressFormProps {
  mode: "add" | "edit";
  initialValues?: Partial<SavedAddressFormValues>;
  onSubmit: (values: SavedAddressFormValues) => void;
  onCancel: () => void;
  submitting?: boolean;
}

export function SavedAddressForm({
  mode,
  initialValues,
  onSubmit,
  onCancel,
  submitting = false,
}: SavedAddressFormProps) {
  const [label, setLabel] = React.useState(initialValues?.label ?? "");
  const [address, setAddress] = React.useState(initialValues?.address ?? "");
  const [category, setCategory] = React.useState<AddressCategory>(
    (initialValues?.category as AddressCategory) ?? "Gudang",
  );
  const [location, setLocation] = React.useState<LocationPoint | null>(
    initialValues?.location ?? null,
  );
  const [hasConfirmedLocation, setHasConfirmedLocation] = React.useState(
    mode === "edit" || Boolean(initialValues?.location),
  );
  const [showMapPicker, setShowMapPicker] = React.useState(
    mode === "add" && !initialValues?.location,
  );
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [addressNotice, setAddressNotice] = React.useState<string | null>(null);
  const lastAutoFilledAddressRef = React.useRef("");
  const formMapRef = React.useRef<FormMapSurface | null>(null);

  const {
    displayAddress: mapChipAddress,
    resolvedAddress: suggestionAddress,
    resolving: resolvingSuggestion,
  } = useReverseAddressDisplay({
    savedAddress: address,
    latitude: location?.latitude ?? 0,
    longitude: location?.longitude ?? 0,
    enabled: Boolean(location) && address.trim().length > 0,
  });

  const clearFieldError = (field: string) => {
    setErrors((current) => {
      if (!(field in current)) return current;
      const remaining = { ...current };
      delete remaining[field];
      return remaining;
    });
  };

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (label.trim().length === 0) {
      next.label = "Nama lokasi wajib diisi.";
    }
    if (address.trim().length === 0) {
      next.address = "Alamat lengkap wajib diisi.";
    }
    if (!location) {
      next.location = "Pilih titik lokasi di peta.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = () => {
    if (submitting || !validate()) return;
    onSubmit({
      label: label.trim(),
      address: address.trim(),
      category,
      location,
    });
  };

  const handleMapConfirm = (
    point: LocationPoint,
    meta: LocationPickerConfirmMeta,
  ) => {
    const outcome = resolveConfirmedAddress(
      address,
      lastAutoFilledAddressRef.current,
      point,
      meta.addressResolved,
    );
    lastAutoFilledAddressRef.current = outcome.autoFilledAddress;
    setAddress(outcome.address);
    setAddressNotice(outcome.notice);
    setLocation({
      ...point,
      address: meta.addressResolved ? point.address : "",
    });
    setHasConfirmedLocation(true);
    setErrors((current) => {
      const remaining = { ...current };
      delete remaining.address;
      delete remaining.location;
      return remaining;
    });
    setShowMapPicker(false);
  };

  const handleMapClose = () => {
    if (!hasConfirmedLocation) {
      onCancel();
      return;
    }

    setShowMapPicker(false);
  };

  const locationButtonLabel =
    mode === "edit" ? "Ubah Lokasi di Peta" : "Pilih Lokasi di Peta";

  const locationPicker = (
    <LocationPicker
      key={
        location
          ? `${location.latitude}-${location.longitude}`
          : "new-saved-address-location"
      }
      open={showMapPicker}
      onClose={handleMapClose}
      onConfirm={handleMapConfirm}
      initialCenter={
        location
          ? { latitude: location.latitude, longitude: location.longitude }
          : undefined
      }
      title="Pilih Lokasi Alamat"
    />
  );

  if (!hasConfirmedLocation) return locationPicker;

  return (
    <>
      <div className="flex flex-1 flex-col gap-6 py-4">
        <Card className="border-border p-5">
          <div className="mb-4 flex items-center gap-2">
            <MapPin className="h-4 w-4 text-[#2d9354]" aria-hidden />
            <h2 className="text-base font-semibold text-[#2d9354]">
              Informasi Dasar
            </h2>
          </div>

          <div className="space-y-4">
            <FormField
              label="Nama Lokasi"
              error={errors.label}
              icon={<MapPin className="h-4 w-4" aria-hidden />}
            >
              <Input
                type="text"
                placeholder="Gudang Utama, rumah, dll"
                value={label}
                onChange={(e) => {
                  setLabel(e.target.value);
                  clearFieldError("label");
                }}
                className="h-12 rounded-lg pl-10"
              />
            </FormField>

            <FormField
              label="Alamat Lengkap"
              error={errors.address}
              icon={<MapPin className="h-4 w-4" aria-hidden />}
            >
              <Textarea
                placeholder="Jl. Industri Raya No. 1, Jakarta Utara"
                value={address}
                onChange={(e) => {
                  setAddress(e.target.value);
                  clearFieldError("address");
                }}
                className="min-h-[80px] rounded-lg pl-10"
              />
            </FormField>

            {resolvingSuggestion ? (
              <p role="status" className="text-xs text-muted-foreground">
                Mengambil alamat lengkap dari titik koordinat...
              </p>
            ) : null}

            {suggestionAddress &&
            suggestionAddress.trim() !== address.trim() ? (
              <div className="flex items-start gap-2 rounded-lg border border-[#dfe4dc] bg-[#f0f5ed] p-3">
                <MapPin
                  className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                  aria-hidden
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-foreground">
                    Alamat hasil konversi dari titik koordinat
                  </p>
                  <p className="mt-0.5 break-words text-xs text-muted-foreground">
                    {suggestionAddress}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-2 h-9 text-xs font-semibold"
                    onClick={() => {
                      setAddress(suggestionAddress);
                      clearFieldError("address");
                    }}
                  >
                    Isikan ke Alamat
                  </Button>
                </div>
              </div>
            ) : null}

            {addressNotice && address.trim().length === 0 ? (
              <div
                role="status"
                className="flex items-start gap-2 rounded-lg border border-[#dfe4dc] bg-[#f0f5ed] p-3"
              >
                <Info
                  className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"
                  aria-hidden
                />
                <p className="text-xs text-muted-foreground">{addressNotice}</p>
              </div>
            ) : null}
          </div>
        </Card>

        <Card className="border-border p-5">
          <div className="mb-4 flex items-center gap-2">
            <Tag className="h-4 w-4 text-[#2d9354]" aria-hidden />
            <h2 className="text-base font-semibold text-[#2d9354]">
              Kategori Lokasi
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => {
              const selected = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={
                    selected
                      ? "flex items-center gap-1.5 rounded-lg border border-[#2d9354] bg-[#f0fdf4] px-5 py-2.5 text-sm font-bold text-[#15803d] shadow-sm"
                      : "flex items-center gap-1.5 rounded-lg border border-border bg-card px-5 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-accent"
                  }
                >
                  {selected ? (
                    <Check className="h-3.5 w-3.5" aria-hidden />
                  ) : null}
                  {cat}
                </button>
              );
            })}
          </div>
        </Card>

        <Card className="relative overflow-hidden border-border p-5">
          <div
            className="pointer-events-none absolute right-0 top-0 h-32 w-32 rounded-bl-full bg-[#2d9354]/5"
            aria-hidden
          />
          <div className="relative mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-[#2d9354]" aria-hidden />
              <h2 className="text-base font-semibold text-[#2d9354]">
                Titik Lokasi
              </h2>
            </div>
            {location ? (
              <Badge className="border border-[#dcfce7] bg-[#f0fdf4] text-[10px] font-bold uppercase tracking-wide text-[#15803d]">
                PIN AKURAT
              </Badge>
            ) : null}
          </div>

          <div className="relative space-y-3">
            <div className="flex items-start gap-2 rounded-lg border border-border bg-secondary/50 p-3">
              <Info
                className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"
                aria-hidden
              />
              <p className="text-xs text-muted-foreground">
                Pastikan titik lokasi di peta sudah sesuai dengan alamat fisik
                untuk memudahkan perencanaan rute.
              </p>
            </div>

            {location ? (
              <div className="relative h-72 overflow-hidden rounded-lg border border-border sm:h-80">
                <MapShell
                  center={[location.latitude, location.longitude]}
                  zoom={17}
                  zoomControl={false}
                  className="h-full w-full border-0"
                >
                  <MapController
                    onMapReady={(map) => {
                      formMapRef.current = map;
                    }}
                  />
                  <FormLocationMarker
                    latitude={location.latitude}
                    longitude={location.longitude}
                  />
                </MapShell>
                <MapZoomControls
                  onZoomIn={() => formMapRef.current?.zoomIn()}
                  onZoomOut={() => formMapRef.current?.zoomOut()}
                  className="absolute left-3 top-3 z-10 flex-row [&>div]:h-11 [&>div]:w-px"
                />
                <div className="absolute bottom-2 left-2 right-2 rounded-md border border-border/50 bg-card/90 p-2 backdrop-blur-sm">
                  <div className="flex items-start gap-2">
                    <MapPin
                      className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                      aria-hidden
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">
                        {location.label}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                        {mapChipAddress}
                      </p>
                      <p className="mt-1 font-mono text-xs text-muted-foreground">
                        {location.latitude.toFixed(4)}°,{" "}
                        {location.longitude.toFixed(4)}°
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <MapShell
                preview
                className="h-48"
                previewLabel="Belum ada lokasi dipilih"
              />
            )}

            {errors.location ? (
              <p className="text-sm text-destructive">{errors.location}</p>
            ) : null}

            <Button
              type="button"
              variant="outline"
              className="h-12 w-full rounded-lg border-[#2d9354] text-sm font-semibold text-[#2d9354] hover:bg-[#2d9354]/5"
              onClick={() => setShowMapPicker(true)}
            >
              <MapPin className="h-4 w-4" aria-hidden />
              {location ? locationButtonLabel : "Pilih Lokasi di Peta"}
            </Button>
          </div>
        </Card>
      </div>

      <div className="sticky bottom-0 z-30 -mx-5 border-t border-border bg-card px-5 py-4 shadow-[0px_-4px_6px_-1px_rgba(0,0,0,0.05)]">
        <div className="mx-auto flex max-w-md gap-3">
          <Button
            type="button"
            variant="outline"
            className="h-12 flex-1 rounded-lg border-[#6f7a6f] text-sm font-semibold"
            onClick={onCancel}
            disabled={submitting}
          >
            Batal
          </Button>
          <Button
            type="button"
            className="h-12 flex-1 rounded-lg bg-[#2d9354] text-sm font-semibold hover:bg-[#2d9354]/90"
            onClick={handleSubmit}
            disabled={submitting}
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <Save className="h-4 w-4" aria-hidden />
            )}
            {submitting
              ? "Menyimpan..."
              : mode === "add"
                ? "Simpan Alamat"
                : "Simpan Perubahan"}
          </Button>
        </div>
      </div>

      {locationPicker}
    </>
  );
}

interface FormFieldProps {
  label: string;
  error?: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}

function FormField({ label, error, icon, children }: FormFieldProps) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-foreground">{label}</Label>
      <div className="relative">
        {icon ? (
          <div className="pointer-events-none absolute left-3 top-3.5 text-muted-foreground">
            {icon}
          </div>
        ) : null}
        {children}
      </div>
      {error ? (
        <p className="text-xs text-destructive">{error}</p>
      ) : null}
    </div>
  );
}
