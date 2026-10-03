"use client";

import * as React from "react";
import { Clock, Fuel, MapPin } from "lucide-react";

import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  formatDistanceKm,
  formatDurationMinutes,
  formatRupiah,
} from "@/lib/routes/estimates";
import type { RouteEstimate } from "@/types/domain";

export interface RouteEstimateSummaryProps {
  estimate: RouteEstimate;
  fuelConsumptionKmPerLiter?: number;
  fuelPricePerLiter?: number;
  vehicleEditAction?: React.ReactNode;
}

export function RouteEstimateSummary({
  estimate,
  fuelConsumptionKmPerLiter,
  fuelPricePerLiter,
  vehicleEditAction,
}: RouteEstimateSummaryProps) {
  const hasFuelSettings =
    fuelConsumptionKmPerLiter !== undefined &&
    fuelPricePerLiter !== undefined;

  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <Card className="border-border p-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <MapPin className="h-4 w-4" aria-hidden />
            <span className="text-xs font-medium">Total Jarak</span>
          </div>
          <p className="mt-1.5 text-lg font-bold tabular-nums whitespace-nowrap text-foreground">
            {formatDistanceKm(estimate.totalDistanceMeters)}
          </p>
        </Card>
        <Card className="border-border p-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Clock className="h-4 w-4" aria-hidden />
            <span className="text-xs font-medium">Estimasi Waktu</span>
          </div>
          <p className="mt-1.5 text-lg font-bold tabular-nums whitespace-nowrap text-foreground">
            {formatDurationMinutes(estimate.totalDurationSeconds)}
          </p>
        </Card>
      </div>

      <Card className="border-border p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-foreground">
            Estimasi Biaya Operasional
          </h3>
          {vehicleEditAction}
        </div>
        <Separator className="my-3" />
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Fuel className="h-4 w-4" aria-hidden />
              <span className="text-xs font-medium">BBM Dibutuhkan</span>
            </div>
            <span className="text-sm font-semibold tabular-nums whitespace-nowrap text-foreground">
              {estimate.estimatedFuelLiters.toFixed(2)} L
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Estimasi Biaya
            </span>
            <span className="text-base font-bold tabular-nums whitespace-nowrap text-primary">
              {formatRupiah(estimate.estimatedFuelCost)}
            </span>
          </div>
          {hasFuelSettings ? (
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="tabular-nums whitespace-nowrap">
                {fuelConsumptionKmPerLiter} km/L
              </span>
              <span className="tabular-nums whitespace-nowrap">
                {formatRupiah(fuelPricePerLiter)}/L
              </span>
            </div>
          ) : null}
        </div>
      </Card>
    </>
  );
}
