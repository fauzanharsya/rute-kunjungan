"use client";

import * as React from "react";
import {
  MapPin,
  Search,
  Plus,
  ChevronRight,
  Home,
  Store,
  Warehouse,
  Check,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { RouteFlowShell } from "@/components/route/RouteFlowShell";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { LocationPicker } from "@/components/map/LocationPicker";
import type { LocationPoint, SavedAddress } from "@/types/domain";

const CATEGORY_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  Rumah: Home,
  Toko: Store,
  Gudang: Warehouse,
};

export interface SavedAddressPickerProps {
  open: boolean;
  title: string;
  currentStep?: 1 | 2 | 3 | 4 | 5;
  savedAddresses: SavedAddress[];
  loading: boolean;
  error?: string | null;
  onRetry?: () => void;
  selectedAddressId?: string | null;
  onSelect: (address: SavedAddress) => void;
  onBack: () => void;
  showAddButton?: boolean;
  onAddNew?: () => void;
}

export function SavedAddressPicker({
  open,
  title,
  currentStep,
  savedAddresses,
  loading,
  error,
  onRetry,
  selectedAddressId,
  onSelect,
  onBack,
  showAddButton = true,
  onAddNew,
}: SavedAddressPickerProps) {
  const [searchQuery, setSearchQuery] = React.useState("");
  const [showMapPicker, setShowMapPicker] = React.useState(false);

  if (!open) return null;

  const filteredAddresses = searchQuery
    ? savedAddresses.filter(
        (a) =>
          a.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
          a.address.toLowerCase().includes(searchQuery.toLowerCase()),
      )
    : savedAddresses;

  return (
    <>
      <RouteFlowShell
        title={title}
        onBack={onBack}
        currentStep={currentStep}
        width="standard"
      >
        <div className="flex flex-col gap-3 py-4">
          <div className="relative">
            <Search
              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              type="text"
              placeholder="Cari alamat tersimpan..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-12 rounded-xl pl-10"
            />
          </div>

          {showAddButton && onAddNew && (
            <button
              type="button"
              onClick={onAddNew}
              className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-border py-3 text-sm font-medium text-primary transition-colors hover:bg-accent"
            >
              <Plus className="h-4 w-4" aria-hidden />
              Tambah Alamat Baru
            </button>
          )}

          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div
                  key={i}
                  className="h-20 animate-pulse rounded-xl border border-border bg-card"
                />
              ))}
            </div>
          ) : error ? (
            <ErrorState
              icon={<MapPin className="h-6 w-6" aria-hidden />}
              description={error}
              onRetry={onRetry}
              className="py-6"
            />
          ) : filteredAddresses.length === 0 ? (
            <EmptyState
              icon={<MapPin className="h-6 w-6" aria-hidden />}
              title="Belum ada alamat tersimpan"
              description="Tambahkan alamat untuk mempermudah pemilihan."
              size="sm"
            />
          ) : (
            <div className="space-y-3">
              {filteredAddresses.map((address) => {
                const Icon = CATEGORY_ICONS[address.category ?? ""] ?? MapPin;
                const isSelected = address.id === selectedAddressId;
                return (
                  <button
                    key={address.id}
                    type="button"
                    onClick={() => onSelect(address)}
                    className={cn(
                      "flex w-full items-start gap-3 rounded-xl border bg-card p-4 text-left transition-colors",
                      isSelected
                        ? "border-primary bg-primary/5"
                        : "border-border hover:border-primary/40 hover:bg-accent",
                    )}
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Icon className="h-5 w-5" aria-hidden />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-foreground">
                        {address.label}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                        {address.address}
                      </p>
                    </div>
                    {isSelected ? (
                      <Check className="h-5 w-5 shrink-0 text-primary" aria-hidden />
                    ) : (
                      <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </RouteFlowShell>

      <LocationPicker
        open={showMapPicker}
        onClose={() => setShowMapPicker(false)}
        onConfirm={(_point: LocationPoint) => {
          void _point;
          setShowMapPicker(false);
        }}
        title={title}
      />
    </>
  );
}
