"use client";

import * as React from "react";
import { AlertCircle, Bike, Car, Fuel, Loader2, Save, Truck } from "lucide-react";

import { ActionBarSurface } from "@/components/layout/ActionBarSurface";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { VehicleFuelSettings } from "@/types/domain";
import {
  createVehicleFuelFormDraft,
  toVehicleFuelSettings,
  validateVehicleFuelFormDraft,
  type VehicleFuelFormDraft,
} from "@/components/settings/vehicle-fuel-form-model";

export interface VehicleFuelSettingsFormProps {
  initialValues: VehicleFuelSettings;
  saving: boolean;
  submitError?: string | null;
  onSubmit: (values: VehicleFuelSettings) => Promise<void> | void;
}

const CONSUMPTION_PRESETS = [
  { label: "Motor Matic (45 km/L)", value: 45, icon: Bike },
  { label: "Motor Bebek (55 km/L)", value: 55, icon: Bike },
  { label: "Mobil (12 km/L)", value: 12, icon: Car },
  { label: "Mobil Box (8 km/L)", value: 8, icon: Truck },
] as const;

const FUEL_PRESETS = [
  { label: "Pertalite", price: 10000 },
  { label: "Pertamax", price: 12900 },
  { label: "Biosolar", price: 6800 },
  { label: "Dexlite", price: 14000 },
] as const;

export function VehicleFuelSettingsForm({
  initialValues,
  saving,
  submitError,
  onSubmit,
}: VehicleFuelSettingsFormProps) {
  const [draft, setDraft] = React.useState<VehicleFuelFormDraft>(() =>
    createVehicleFuelFormDraft(initialValues),
  );
  const errors = validateVehicleFuelFormDraft(draft);
  const valid = Object.keys(errors).length === 0;

  const updateDraft = (values: Partial<VehicleFuelFormDraft>) => {
    setDraft((current) => ({ ...current, ...values }));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const values = toVehicleFuelSettings(draft);
    if (!values || saving) return;
    await onSubmit(values);
  };

  return (
    <form className="flex flex-1 flex-col" onSubmit={handleSubmit} noValidate>
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-5 pt-4 pb-6 md:pb-0">
        <div className="flex flex-col items-center gap-3">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-accent text-primary shadow-sm">
            <Fuel className="h-7 w-7" aria-hidden />
          </div>
          <p className="max-w-sm text-center text-xs leading-relaxed text-muted-foreground">
            Sesuaikan profil kendaraan untuk mendapatkan estimasi rute dan biaya
            yang lebih akurat.
          </p>
        </div>

        <SettingsCard
          title="Konsumsi BBM"
          description="Berapa kilometer jarak yang bisa ditempuh dengan 1 liter bahan bakar?"
        >
        <div className="relative">
          <Input
            id="fuel-consumption"
            name="fuelConsumptionKmPerLiter"
            aria-label="Konsumsi BBM dalam kilometer per liter"
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={draft.fuelConsumption}
            disabled={saving}
            aria-invalid={Boolean(errors.fuelConsumption)}
            aria-describedby={errors.fuelConsumption ? "fuel-consumption-error" : undefined}
            onChange={(event) => updateDraft({ fuelConsumption: event.target.value })}
            className="h-14 rounded-lg pr-16 text-xl font-bold"
          />
          <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm font-medium text-muted-foreground">
            km/L
          </span>
        </div>
        {errors.fuelConsumption ? (
          <FieldError id="fuel-consumption-error">{errors.fuelConsumption}</FieldError>
        ) : null}

        <PresetGroup label="Pilih Cepat:">
          {CONSUMPTION_PRESETS.map((preset) => {
            const selected = Number(draft.fuelConsumption) === preset.value;
            const Icon = preset.icon;
            return (
              <PresetButton
                key={preset.label}
                selected={selected}
                disabled={saving}
                onClick={() => updateDraft({ fuelConsumption: String(preset.value) })}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden />
                {preset.label}
              </PresetButton>
            );
          })}
        </PresetGroup>
        </SettingsCard>

        <SettingsCard
          title="Harga BBM"
          description="Masukkan harga bahan bakar per liter saat ini."
        >
        <div className="relative">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-xl font-bold text-muted-foreground">
            Rp
          </span>
          <Input
            id="fuel-price"
            name="fuelPricePerLiter"
            aria-label="Harga BBM per liter dalam rupiah"
            type="number"
            inputMode="numeric"
            min="0"
            step="1"
            value={draft.fuelPrice}
            disabled={saving}
            aria-invalid={Boolean(errors.fuelPrice)}
            aria-describedby={errors.fuelPrice ? "fuel-price-error" : undefined}
            onChange={(event) => updateDraft({ fuelPrice: event.target.value })}
            className="h-14 rounded-lg pl-12 text-xl font-bold"
          />
        </div>
        {errors.fuelPrice ? (
          <FieldError id="fuel-price-error">{errors.fuelPrice}</FieldError>
        ) : null}

        <PresetGroup label="Jenis BBM:">
          {FUEL_PRESETS.map((preset) => (
            <PresetButton
              key={preset.label}
              selected={draft.fuelType === preset.label}
              disabled={saving}
              onClick={() =>
                updateDraft({
                  fuelType: preset.label,
                  fuelPrice: String(preset.price),
                })
              }
            >
              {preset.label}
            </PresetButton>
          ))}
        </PresetGroup>
        {errors.fuelType ? (
          <FieldError id="fuel-type-error">{errors.fuelType}</FieldError>
        ) : null}
        </SettingsCard>
      </div>

      <ActionBarSurface
        width="form"
        className="mt-auto shadow-[0px_-4px_6px_-1px_rgba(0,0,0,0.05)]"
        innerClassName="flex flex-col items-center px-5"
      >
        {submitError ? (
          <div
            role="alert"
            className="mx-auto mb-3 flex max-w-md items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2.5 text-xs leading-5 text-destructive"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>{submitError}</span>
          </div>
        ) : null}
        <Button
          type="submit"
          disabled={!valid || saving}
          aria-busy={saving}
          className="mx-auto h-14 w-full max-w-md rounded-full bg-[#2d9354] text-base font-semibold hover:bg-[#2d9354]/90"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <Save className="h-4 w-4" aria-hidden />
          )}
          {saving ? "Menyimpan..." : "Simpan Perubahan"}
        </Button>
      </ActionBarSurface>
    </form>
  );
}

function SettingsCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="space-y-4 rounded-xl border-border p-5">
      <div>
        <div className="mb-1 flex items-center gap-2">
          <Fuel className="h-4 w-4 text-foreground" aria-hidden />
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>
      </div>
      {children}
    </Card>
  );
}

function PresetGroup({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-xs font-semibold tracking-[0.05em] text-muted-foreground">
        {label}
      </legend>
      <div className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

function PresetButton({
  selected,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { selected: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "flex min-h-10 items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold tracking-[0.05em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
        selected
          ? "border-[#1a8548] bg-[#1a8548] text-[#f6fff4]"
          : "border-input bg-card text-muted-foreground hover:bg-accent",
        className,
      )}
      {...props}
    />
  );
}

function FieldError({
  id,
  children,
}: {
  id: string;
  children: React.ReactNode;
}) {
  return (
    <p id={id} role="alert" className="-mt-2 text-xs text-destructive">
      {children}
    </p>
  );
}
