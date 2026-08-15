"use client";

import * as React from "react";
import {
  User,
  MapPin,
  Phone,
  FileText,
  Info,
  Save,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { LocationPicker } from "@/components/map/LocationPicker";
import { MapShell } from "@/components/map/MapShell";
import { FormLocationMarker } from "@/components/map/FormLocationMarker";
import type { LocationPoint } from "@/types/domain";

export interface CustomerFormValues {
  name: string;
  address: string;
  phone: string;
  notes: string;
  location: LocationPoint | null;
}

export interface CustomerFormProps {
  mode: "add" | "edit";
  initialValues?: Partial<CustomerFormValues>;
  onSubmit: (values: CustomerFormValues) => void | Promise<void>;
  onCancel: () => void;
  submitLabel?: string;
  submitting?: boolean;
}

const ADDRESS_MAX = 200;
const NOTES_MAX = 200;

export function CustomerForm({
  mode,
  initialValues,
  onSubmit,
  onCancel,
  submitLabel,
  submitting = false,
}: CustomerFormProps) {
  const [name, setName] = React.useState(initialValues?.name ?? "");
  const [address, setAddress] = React.useState(initialValues?.address ?? "");
  const [phone, setPhone] = React.useState(initialValues?.phone ?? "");
  const [notes, setNotes] = React.useState(initialValues?.notes ?? "");
  const [location, setLocation] = React.useState<LocationPoint | null>(
    initialValues?.location ?? null,
  );
  const [showMapPicker, setShowMapPicker] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  const locationButtonLabel =
    mode === "edit" ? "Ubah Lokasi di Peta" : "Pilih Lokasi di Peta";

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (name.trim().length === 0) {
      next.name = "Nama pelanggan wajib diisi.";
    }
    if (address.trim().length === 0) {
      next.address = "Alamat pelanggan wajib diisi.";
    }
    if (!location) {
      next.location = "Pilih lokasi pelanggan di peta.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = () => {
    if (submitting) return;
    if (!validate()) return;
    void onSubmit({
      name: name.trim(),
      address: address.trim(),
      phone: phone.trim() || "",
      notes: notes.trim() || "",
      location,
    });
  };

  const handleMapConfirm = (point: LocationPoint) => {
    setLocation(point);
    setAddress(point.address);
    setErrors((current) => {
      const remaining = { ...current };
      delete remaining.address;
      delete remaining.location;
      return remaining;
    });
    setShowMapPicker(false);
  };

  const handleMapClose = () => {
    setShowMapPicker(false);
  };

  const defaultSubmitLabel =
    mode === "edit" ? "Simpan Perubahan" : "Simpan Pelanggan";

  const locationPicker = (
    <LocationPicker
      key={
        location
          ? `${location.latitude}-${location.longitude}`
          : "new-customer-location"
      }
      open={showMapPicker}
      onClose={handleMapClose}
      onConfirm={handleMapConfirm}
      initialCenter={
        location
          ? { latitude: location.latitude, longitude: location.longitude }
          : undefined
      }
      title="Pilih Lokasi Pelanggan"
    />
  );

  return (
    <>
      <div className="flex flex-1 flex-col gap-6 py-4">
        <Card className="border-border p-5">
          <div className="mb-4 flex items-center gap-2">
            <User className="h-4 w-4 text-primary" aria-hidden />
            <h2 className="text-base font-semibold text-primary">
              Informasi Pelanggan
            </h2>
          </div>

          <div className="space-y-4">
            <FormField
              label="Nama Pelanggan"
              required
              error={errors.name}
              icon={<User className="h-4 w-4" aria-hidden />}
            >
              <Input
                type="text"
                placeholder="Masukkan nama pelanggan"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={submitting}
                className="h-12 rounded-lg pl-10"
              />
            </FormField>

            <FormField
              label="Alamat Lengkap"
              required
              error={errors.address}
              icon={<MapPin className="h-4 w-4" aria-hidden />}
            >
              <Textarea
                placeholder="Masukkan alamat lengkap pelanggan"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                maxLength={ADDRESS_MAX}
                disabled={submitting}
                className="min-h-[80px] rounded-lg pl-10"
              />
              <CharCounter current={address.length} max={ADDRESS_MAX} />
            </FormField>

            <FormField
              label="No. Telepon (Opsional)"
              icon={<Phone className="h-4 w-4" aria-hidden />}
            >
              <Input
                type="tel"
                placeholder="Masukkan nomor telepon"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={submitting}
                className="h-12 rounded-lg pl-10"
              />
            </FormField>

            <FormField
              label="Catatan (Opsional)"
              icon={<FileText className="h-4 w-4" aria-hidden />}
            >
              <Textarea
                placeholder="Tambahkan catatan tentang pelanggan ini"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={NOTES_MAX}
                disabled={submitting}
                className="min-h-[80px] rounded-lg pl-10"
              />
              <CharCounter current={notes.length} max={NOTES_MAX} />
            </FormField>
          </div>
        </Card>

        <Card className="relative overflow-hidden border-border p-5">
          <div
            className="pointer-events-none absolute right-0 top-0 h-32 w-32 rounded-bl-full bg-primary/5"
            aria-hidden
          />
          <div className="relative mb-4 flex items-center gap-2">
            <MapPin className="h-4 w-4 text-primary" aria-hidden />
            <h2 className="text-base font-semibold text-primary">
              Lokasi Pelanggan
            </h2>
          </div>

          <div className="relative space-y-3">
            <div>
              <Label className="text-xs text-foreground">
                Lokasi di Peta{" "}
                <span className="text-destructive">*</span>
              </Label>
            </div>

            <div className="flex items-start gap-2 rounded-lg border border-border bg-secondary/50 p-3">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              <p className="text-xs text-muted-foreground">
                {mode === "edit"
                  ? "Lokasi ini akan digunakan untuk perencanaan dan optimasi rute kunjungan."
                  : "Tentukan lokasi pelanggan di peta untuk memudahkan perencanaan rute."}
              </p>
            </div>

            {location ? (
              <div className="relative h-44 overflow-hidden rounded-lg border border-border">
                <MapShell
                  center={[location.latitude, location.longitude]}
                  zoom={17}
                  className="h-full w-full border-0"
                >
                  <FormLocationMarker
                    latitude={location.latitude}
                    longitude={location.longitude}
                  />
                </MapShell>
                <div className="absolute bottom-2 left-2 right-2 rounded-md border border-border/50 bg-card/90 p-2 backdrop-blur-sm">
                  <div className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">
                        {location.label}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                        {location.address}
                      </p>
                      <p className="mt-1 font-mono text-xs text-muted-foreground">
                        {location.latitude.toFixed(4)}°, {location.longitude.toFixed(4)}°
                      </p>
                    </div>
                    <Badge
                      variant="secondary"
                      className="shrink-0 bg-primary/10 text-primary"
                    >
                      PIN AKURAT
                    </Badge>
                  </div>
                </div>
              </div>
            ) : (
              <MapShell
                preview
                className="h-44"
                previewLabel="Belum ada lokasi dipilih"
              />
            )}

            {errors.location ? (
              <p className="text-sm text-destructive">{errors.location}</p>
            ) : null}

            <Button
              type="button"
              variant="outline"
              className="h-12 w-full rounded-lg border-primary text-sm font-semibold text-primary hover:bg-primary/5"
              onClick={() => setShowMapPicker(true)}
              disabled={submitting}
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
            aria-busy={submitting}
          >
            <Save className="h-4 w-4" aria-hidden />
            {submitting ? "Menyimpan..." : (submitLabel ?? defaultSubmitLabel)}
          </Button>
        </div>
      </div>

      {locationPicker}
    </>
  );
}

interface FormFieldProps {
  label: string;
  required?: boolean;
  error?: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}

function FormField({ label, required, error, icon, children }: FormFieldProps) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-foreground">
        {label}{" "}
        {required ? <span className="text-destructive">*</span> : null}
      </Label>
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

function CharCounter({ current, max }: { current: number; max: number }) {
  return (
    <div className="mt-1 text-right">
      <span className="text-xs font-semibold tracking-wide text-muted-foreground">
        {current}/{max}
      </span>
    </div>
  );
}
