"use client";

import {
  MapPin,
  Pencil,
  Trash2,
  Plus,
  Loader2,
  AlertCircle,
  Flag,
  CircleDot,
} from "lucide-react";

import { RouteFlowShell } from "@/components/route/RouteFlowShell";
import type { RouteStepperProps } from "@/components/route/StepProgress";
import { RouteFlowActionBar } from "@/components/route/RouteFlowActionBar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ErrorState } from "@/components/ui/error-state";
import type {
  Customer,
  EndPointMode,
  LocationPoint,
} from "@/types/domain";

export interface RouteConfirmationProps {
  onBack: () => void;
  onEditStart: () => void;
  onEditCustomers: () => void;
  onEditEnd: () => void;
  onOptimize: (selectedIds: string[]) => void;
  optimizing: boolean;
  optimizeError: string | null;
  startPoint: LocationPoint;
  customers: Customer[];
  selectedCustomerIds: string[];
  onSelectionChange: (selectedIds: string[]) => void;
  stepper?: RouteStepperProps;
  endPoint: LocationPoint;
  endPointMode: EndPointMode;
}

export function RouteConfirmation({
  onBack,
  onEditStart,
  onEditCustomers,
  onEditEnd,
  onOptimize,
  optimizing,
  optimizeError,
  startPoint,
  customers,
  selectedCustomerIds: selectedIds,
  onSelectionChange,
  stepper,
  endPoint,
  endPointMode,
}: RouteConfirmationProps) {
  const selectedCustomers = customers.filter((c) =>
    selectedIds.includes(c.id),
  );

  const handleRemoveCustomer = (id: string) => {
    if (!optimizing) onSelectionChange(selectedIds.filter((x) => x !== id));
  };

  const canOptimize = selectedIds.length > 0 && !optimizing;

  return (
    <RouteFlowShell
      title="Konfirmasi Rencana"
      onBack={onBack}
      currentStep={4}
      stepper={stepper}
      width="standard"
      footer={
        <RouteFlowActionBar width="standard">
          <Button
            type="button"
            className="h-12 w-full rounded-xl bg-[#2d9354] text-sm font-semibold hover:bg-[#2d9354]/90"
            disabled={!canOptimize}
            onClick={() => onOptimize(selectedIds)}
          >
            {optimizing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                Mengoptimasi rute...
              </>
            ) : (
              <>
                <CircleDot className="h-4 w-4" aria-hidden />
                Optimasi Rute
              </>
            )}
          </Button>
        </RouteFlowActionBar>
      }
    >
      <div className="flex flex-1 flex-col gap-4 py-4">
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Titik Awal
            </h2>
            <button
              type="button"
              onClick={onEditStart}
              disabled={optimizing}
              className="flex items-center gap-1 text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-sm"
            >
              <Pencil className="h-3 w-3" aria-hidden />
              Ubah
            </button>
          </div>
          <Card className="relative overflow-hidden border-border p-4">
            <div className="absolute left-0 top-0 h-full w-1.5 bg-primary" aria-hidden />
            <div className="flex items-start gap-3 pl-2">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <MapPin className="h-5 w-5" aria-hidden />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-foreground">
                  {startPoint.label}
                </p>
                <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                  {startPoint.address}
                </p>
              </div>
            </div>
          </Card>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Daftar Kunjungan ({selectedCustomers.length})
            </h2>
            <button
              type="button"
              onClick={onEditCustomers}
              disabled={optimizing}
              className="flex items-center gap-1 text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-sm"
            >
              <Plus className="h-3 w-3" aria-hidden />
              Tambah Pelanggan
            </button>
          </div>

          {selectedCustomers.length === 0 ? (
            <Card className="border-dashed border-border p-4">
              <p className="text-center text-sm text-muted-foreground">
                Belum ada pelanggan terpilih
              </p>
            </Card>
          ) : (
            <div className="space-y-2">
              {selectedCustomers.map((customer, index) => (
                <Card key={customer.id} className="relative overflow-hidden border-border p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                      {index + 1}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-foreground">
                        {customer.name}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                        {customer.address}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveCustomer(customer.id)}
                      disabled={optimizing}
                      aria-label={`Hapus ${customer.name}`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Titik Akhir
            </h2>
            <button
              type="button"
              onClick={onEditEnd}
              disabled={optimizing}
              className="flex items-center gap-1 text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-sm"
            >
              <Pencil className="h-3 w-3" aria-hidden />
              Ubah
            </button>
          </div>
          <Card className="relative overflow-hidden border-border p-4">
            <div className="absolute left-0 top-0 h-full w-1.5 bg-muted-foreground/40" aria-hidden />
            <div className="flex items-start gap-3 pl-2">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted-foreground/10 text-muted-foreground">
                <Flag className="h-5 w-5" aria-hidden />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-foreground">
                    {endPointMode === "same_as_start"
                      ? startPoint.label
                      : endPoint.label}
                  </p>
                  {endPointMode === "same_as_start" ? (
                    <Badge variant="secondary" className="bg-primary/10 text-primary">
                      SAMA DGN AWAL
                    </Badge>
                  ) : null}
                </div>
                <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                  {endPointMode === "same_as_start"
                    ? startPoint.address
                    : endPoint.address}
                </p>
              </div>
            </div>
          </Card>
        </div>

        {optimizeError ? (
          <ErrorState
            icon={<AlertCircle className="h-6 w-6" aria-hidden />}
            title="Optimasi gagal"
            description={optimizeError}
          />
        ) : null}
      </div>
    </RouteFlowShell>
  );
}
