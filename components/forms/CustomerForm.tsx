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
import { LocationPicker } from "@/components/map/LocationPicker";
import type { LocationPickerConfirmMeta } from "@/components/map/LocationPicker";
import { LocationMapPreview } from "@/components/map/LocationMapPreview";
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

export const ADDRESS_NOT_FOUND_NOTICE =
  "Alamat tidak ditemukan otomatis untuk lokasi ini. Silakan isi alamat manual di kolom Alamat Lengkap.";

export interface ResolvedAddressOutcome {
  address: string;
  autoFilledAddress: string;
  notice: string | null;
}

export function resolveConfirmedAddress(
  currentAddress: string,
  lastAutoFilledAddress: string,
  point: LocationPoint,
  addressResolved: boolean,
): ResolvedAddressOutcome {
  const isAutoFilled =
    currentAddress.trim().length === 0 ||
    currentAddress === lastAutoFilledAddress;

  if (!addressResolved) {
    return {
      address: isAutoFilled ? "" : currentAddress,
      autoFilledAddress: isAutoFilled ? "" : lastAutoFilledAddress,
      notice: isAutoFilled ? ADDRESS_NOT_FOUND_NOTICE : null,
    };
  }

  return {
    address: isAutoFilled ? point.address : currentAddress,
    autoFilledAddress: isAutoFilled ? point.address : lastAutoFilledAddress,
    notice: null,
  };
}

export type CustomerFormErrorKey = "name" | "address" | "location";

export function getFirstInvalidFieldKey(
  errors: Record<string, string>,
): CustomerFormErrorKey | null {
  if (errors.name) return "name";
  if (errors.address) return "address";
  if (errors.location) return "location";
  return null;
}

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
  const [hasConfirmedLocation, setHasConfirmedLocation] = React.useState(
    mode === "edit" || Boolean(initialValues?.location),
  );
  const [showMapPicker, setShowMapPicker] = React.useState(
    mode === "add" && !initialValues?.location,
  );
  const [addressNotice, setAddressNotice] = React.useState<string | null>(
    null,
  );
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const lastAutoFilledAddressRef = React.useRef("");
  const formTopRef = React.useRef<HTMLDivElement>(null);
  const nameInputRef = React.useRef<HTMLInputElement>(null);
  const addressInputRef = React.useRef<HTMLTextAreaElement>(null);
  const locationButtonRef = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    if (!hasConfirmedLocation) return;
    const frame = window.requestAnimationFrame(() => {
      formTopRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [hasConfirmedLocation]);

  const focusField = (key: CustomerFormErrorKey) => {
    const target =
      key === "name"
        ? nameInputRef.current
        : key === "address"
          ? addressInputRef.current
          : locationButtonRef.current;
    if (!target) return;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const clearFieldError = (field: string) => {
    setErrors((current) => {
      if (!(field in current)) return current;
      const remaining = { ...current };
      delete remaining[field];
      return remaining;
    });
  };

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
    const firstInvalid = getFirstInvalidFieldKey(next);
    if (firstInvalid) {
      focusField(firstInvalid);
      return false;
    }
    return true;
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

  if (!hasConfirmedLocation) return locationPicker;

  return (
    <>
      <div ref={formTopRef} className="scroll-mt-16" aria-hidden />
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
              errorId="customer-name-error"
              icon={<User className="h-4 w-4" aria-hidden />}
            >
              <Input
                id="customer-name"
                ref={nameInputRef}
                type="text"
                placeholder="Masukkan nama pelanggan"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  clearFieldError("name");
                }}
                disabled={submitting}
                aria-invalid={errors.name ? true : undefined}
                aria-describedby={
                  errors.name ? "customer-name-error" : undefined
                }
                className="h-12 rounded-lg pl-10"
              />
            </FormField>

            <FormField
              label="Alamat Lengkap"
              required
              error={errors.address}
              errorId="customer-address-error"
              icon={<MapPin className="h-4 w-4" aria-hidden />}
            >
              <Textarea
                id="customer-address"
                ref={addressInputRef}
                placeholder="Masukkan alamat lengkap pelanggan"
                value={address}
                onChange={(e) => {
                  setAddress(e.target.value);
                  clearFieldError("address");
                }}
                maxLength={ADDRESS_MAX}
                disabled={submitting}
                aria-invalid={errors.address ? true : undefined}
                aria-describedby={
                  errors.address ? "customer-address-error" : undefined
                }
                className="min-h-[80px] rounded-lg pl-10"
              />
              <CharCounter current={address.length} max={ADDRESS_MAX} />
            </FormField>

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
              <LocationMapPreview
                latitude={location.latitude}
                longitude={location.longitude}
                label={location.label}
                address={address}
                className="h-72 sm:h-80"
              />
            ) : (
              <div
                className="flex h-72 items-center justify-center rounded-lg border border-border bg-[#eaefe7] text-sm text-muted-foreground sm:h-80"
              >
                Belum ada lokasi dipilih
              </div>
            )}

            {errors.location ? (
              <p id="customer-location-error" className="text-sm text-destructive">
                {errors.location}
              </p>
            ) : null}

            <Button
              ref={locationButtonRef}
              type="button"
              variant="outline"
              className="h-12 w-full rounded-lg border-primary text-sm font-semibold text-primary hover:bg-primary/5"
              onClick={() => setShowMapPicker(true)}
              disabled={submitting}
              aria-invalid={errors.location ? true : undefined}
              aria-describedby={
                errors.location ? "customer-location-error" : undefined
              }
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
  errorId?: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}

function FormField({
  label,
  required,
  error,
  errorId,
  icon,
  children,
}: FormFieldProps) {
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
        <p id={errorId} className="text-xs text-destructive">
          {error}
        </p>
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
