"use client";

import * as React from "react";
import { Fuel, Save, Bike, Car, Truck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { VehicleFuelSettings } from "@/types/domain";

export interface VehicleFuelSettingsFormProps {
  initialValues?: Partial<VehicleFuelSettings>;
  onSubmit: (values: VehicleFuelSettings) => void;
  onCancel: () => void;
}

interface FuelConsumptionPreset {
  label: string;
  value: number;
  icon: React.ReactNode;
}

const FUEL_CONSUMPTION_PRESETS: FuelConsumptionPreset[] = [
  { label: "Motor Matic (45 km/L)", value: 45, icon: <Bike className="h-3.5 w-3.5" aria-hidden /> },
  { label: "Motor Bebek (55 km/L)", value: 55, icon: <Bike className="h-3.5 w-3.5" aria-hidden /> },
  { label: "Mobil (12 km/L)", value: 12, icon: <Car className="h-3.5 w-3.5" aria-hidden /> },
  { label: "Mobil Box (8 km/L)", value: 8, icon: <Truck className="h-3.5 w-3.5" aria-hidden /> },
];

interface FuelPricePreset {
  label: string;
  price: number;
}

const FUEL_PRICE_PRESETS: FuelPricePreset[] = [
  { label: "Pertalite", price: 10000 },
  { label: "Pertamax", price: 12900 },
  { label: "Biosolar", price: 6800 },
  { label: "Dexlite", price: 14000 },
];

export function VehicleFuelSettingsForm({
  initialValues,
  onSubmit,
  onCancel,
}: VehicleFuelSettingsFormProps) {
  const [fuelConsumption, setFuelConsumption] = React.useState(
    initialValues?.fuelConsumptionKmPerLiter ?? 45,
  );
  const [fuelPrice, setFuelPrice] = React.useState(
    initialValues?.fuelPricePerLiter ?? 10000,
  );
  const [fuelType, setFuelType] = React.useState(
    initialValues?.fuelType ?? "Pertalite",
  );
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  const activeConsumptionPreset = FUEL_CONSUMPTION_PRESETS.find(
    (p) => p.value === fuelConsumption,
  );
  const activePricePreset = FUEL_PRICE_PRESETS.find(
    (p) => p.price === fuelPrice,
  );

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (fuelConsumption <= 0) {
      next.fuelConsumption = "Konsumsi BBM harus lebih dari 0.";
    }
    if (fuelPrice <= 0) {
      next.fuelPrice = "Harga BBM harus lebih dari 0.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = () => {
    if (!validate()) return;
    onSubmit({
      fuelConsumptionKmPerLiter: fuelConsumption,
      fuelPricePerLiter: fuelPrice,
      fuelType,
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="flex flex-1 flex-col gap-6 py-4">
      <div className="flex flex-col items-center gap-3">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-accent text-primary shadow-sm">
          <Fuel className="h-7 w-7" aria-hidden />
        </div>
        <p className="text-center text-xs text-muted-foreground">
          Sesuaikan profil kendaraan untuk mendapatkan estimasi rute dan biaya
          yang lebih akurat.
        </p>
      </div>

      <Card className="border-border p-5">
        <div className="mb-1 flex items-center gap-2">
          <Fuel className="h-4 w-4 text-foreground" aria-hidden />
          <h2 className="text-sm font-semibold text-foreground">
            Konsumsi BBM
          </h2>
        </div>
        <p className="mb-4 text-xs text-muted-foreground">
          Berapa kilometer jarak yang bisa ditempuh dengan 1 liter bahan bakar?
        </p>

        <div className="relative mb-4">
          <Input
            type="number"
            inputMode="decimal"
            placeholder="45"
            value={fuelConsumption}
            onChange={(e) => setFuelConsumption(Number(e.target.value))}
            className="h-14 rounded-lg pr-16 text-xl font-bold"
          />
          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-medium text-muted-foreground">
            km/L
          </span>
        </div>

        {errors.fuelConsumption ? (
          <p className="mb-3 text-xs text-destructive">{errors.fuelConsumption}</p>
        ) : null}

        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Pilih Cepat:
        </p>
        <div className="flex flex-wrap gap-2">
          {FUEL_CONSUMPTION_PRESETS.map((preset) => {
            const selected = activeConsumptionPreset?.value === preset.value;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => setFuelConsumption(preset.value)}
                className={
                  selected
                    ? "flex items-center gap-1.5 rounded-full border border-[#1a8548] bg-[#1a8548] px-4 py-2 text-xs font-semibold tracking-wide text-[#f6fff4]"
                    : "flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold tracking-wide text-muted-foreground transition-colors hover:bg-accent"
                }
              >
                {preset.icon}
                {preset.label}
              </button>
            );
          })}
        </div>
      </Card>

      <Card className="border-border p-5">
        <div className="mb-1 flex items-center gap-2">
          <Fuel className="h-4 w-4 text-foreground" aria-hidden />
          <h2 className="text-sm font-semibold text-foreground">Harga BBM</h2>
        </div>
        <p className="mb-4 text-xs text-muted-foreground">
          Masukkan harga bahan bakar per liter saat ini.
        </p>

        <div className="relative mb-4">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xl font-bold text-muted-foreground">
            Rp
          </span>
          <Input
            type="number"
            inputMode="decimal"
            placeholder="10.000"
            value={fuelPrice}
            onChange={(e) => setFuelPrice(Number(e.target.value))}
            className="h-14 rounded-lg pl-12 text-xl font-bold"
          />
        </div>

        {errors.fuelPrice ? (
          <p className="mb-3 text-xs text-destructive">{errors.fuelPrice}</p>
        ) : null}

        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Jenis BBM:
        </p>
        <div className="flex flex-wrap gap-2">
          {FUEL_PRICE_PRESETS.map((preset) => {
            const selected =
              activePricePreset?.label === preset.label ||
              fuelType === preset.label;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setFuelPrice(preset.price);
                  setFuelType(preset.label);
                }}
                className={
                  selected
                    ? "flex items-center gap-1.5 rounded-full border border-[#1a8548] bg-[#1a8548] px-4 py-2 text-xs font-semibold tracking-wide text-[#f6fff4]"
                    : "flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold tracking-wide text-muted-foreground transition-colors hover:bg-accent"
                }
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </Card>

      <div className="sticky bottom-0 z-30 -mx-5 border-t border-border bg-card px-5 py-4 shadow-[0px_-4px_6px_-1px_rgba(0,0,0,0.05)]">
        <div className="mx-auto flex max-w-md gap-3">
          <Button
            type="button"
            variant="outline"
            className="h-12 flex-1 rounded-lg border-[#6f7a6f] text-sm font-semibold"
            onClick={onCancel}
          >
            Batal
          </Button>
          <Button
            type="button"
            className="h-12 flex-1 rounded-full bg-[#2d9354] text-sm font-semibold hover:bg-[#2d9354]/90"
            onClick={handleSubmit}
          >
            <Save className="h-4 w-4" aria-hidden />
            Simpan Perubahan
          </Button>
        </div>
      </div>
    </div>
  );
}
