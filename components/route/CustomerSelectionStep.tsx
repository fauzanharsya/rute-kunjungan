"use client";

import * as React from "react";
import {
  Search,
  Plus,
  MapPin,
  Check,
  Users,
  X,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { RouteFlowShell } from "@/components/route/RouteFlowShell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingState } from "@/components/ui/loading-state";
import { LocationPicker } from "@/components/map/LocationPicker";
import { useGuestData } from "@/hooks/use-guest-data";
import type { Customer, LocationPoint } from "@/types/domain";

export interface CustomerSelectionStepProps {
  onBack: () => void;
  onContinue: (selectedIds: string[]) => void;
  preselectedIds: string[];
}

function createCustomerId(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).slice(2, 10);
  return `cust_${timestamp}${random}`;
}

export function CustomerSelectionStep({
  onBack,
  onContinue,
  preselectedIds,
}: CustomerSelectionStepProps) {
  const { customers, loading, addCustomer } = useGuestData();
  const [selectedIds, setSelectedIds] = React.useState<string[]>(preselectedIds);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [showAddForm, setShowAddForm] = React.useState(false);
  const [showMapPicker, setShowMapPicker] = React.useState(false);

  const [newName, setNewName] = React.useState("");
  const [newAddress, setNewAddress] = React.useState("");
  const [newLocation, setNewLocation] = React.useState<LocationPoint | null>(null);
  const [formError, setFormError] = React.useState<string | null>(null);

  const toggleSelection = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const filteredCustomers = searchQuery
    ? customers.filter(
        (c) =>
          c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          c.address.toLowerCase().includes(searchQuery.toLowerCase()),
      )
    : customers;

  const handleAddCustomer = () => {
    if (newName.trim().length === 0) {
      setFormError("Nama pelanggan wajib diisi.");
      return;
    }
    if (newAddress.trim().length === 0) {
      setFormError("Alamat pelanggan wajib diisi.");
      return;
    }
    if (!newLocation) {
      setFormError("Pilih lokasi pelanggan di peta.");
      return;
    }

    const now = new Date().toISOString();
    const customer: Customer = {
      id: createCustomerId(),
      name: newName.trim(),
      address: newAddress.trim(),
      phone: null,
      notes: null,
      latitude: newLocation.latitude,
      longitude: newLocation.longitude,
      createdAt: now,
      updatedAt: now,
    };

    addCustomer(customer);
    setSelectedIds((prev) => [...prev, customer.id]);
    setShowAddForm(false);
    setNewName("");
    setNewAddress("");
    setNewLocation(null);
    setFormError(null);
  };

  const handleResetForm = () => {
    setNewName("");
    setNewAddress("");
    setNewLocation(null);
    setFormError(null);
    setShowAddForm(false);
  };

  const handleMapConfirm = (point: LocationPoint) => {
    setNewLocation(point);
    setShowMapPicker(false);
  };

  return (
    <>
      <RouteFlowShell
        title="Pilih Pelanggan"
        onBack={onBack}
        currentStep={2}
      >
        <div className="flex flex-1 flex-col">
          <div className="flex flex-col gap-3 py-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                type="text"
                placeholder="Cari pelanggan..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-12 rounded-xl pl-10"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowAddForm(true)}
              className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-border py-3 text-sm font-medium text-primary transition-colors hover:bg-accent"
            >
              <Plus className="h-4 w-4" aria-hidden />
              Tambah Pelanggan Baru
            </button>

            {loading ? (
              <LoadingState label="Memuat pelanggan..." />
            ) : filteredCustomers.length === 0 && !showAddForm ? (
              <EmptyState
                icon={<Users className="h-6 w-6" aria-hidden />}
                title={
                  searchQuery
                    ? "Tidak ada pelanggan ditemukan"
                    : "Belum ada pelanggan"
                }
                description={
                  searchQuery
                    ? "Coba kata kunci lain atau tambah pelanggan baru."
                    : "Tambahkan pelanggan untuk mulai membuat rute kunjungan."
                }
                size="sm"
              />
            ) : (
              <div className="space-y-3">
                {filteredCustomers.map((customer) => {
                  const isSelected = selectedIds.includes(customer.id);
                  return (
                    <button
                      key={customer.id}
                      type="button"
                      onClick={() => toggleSelection(customer.id)}
                      className={cn(
                        "flex w-full items-start gap-3 rounded-xl border bg-card p-4 text-left transition-colors",
                        isSelected
                          ? "border-primary bg-primary/5"
                          : "border-border hover:border-primary/40 hover:bg-accent",
                      )}
                    >
                      <div
                        className={cn(
                          "flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition-colors",
                          isSelected
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-card",
                        )}
                      >
                        {isSelected ? (
                          <Check className="h-4 w-4" aria-hidden />
                        ) : null}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-foreground">
                          {customer.name}
                        </p>
                        <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                          {customer.address}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="sticky bottom-0 mt-auto border-t border-border bg-card p-4 shadow-[0_-4px_12px_rgba(0,0,0,0.08)]">
            <div className="flex items-center gap-3">
              <div className="flex-1">
                <p className="text-xs text-muted-foreground">Terpilih</p>
                <p className="text-sm font-bold text-foreground">
                  {selectedIds.length} Pelanggan
                </p>
              </div>
              <Button
                type="button"
                className="h-12 rounded-xl bg-[#2d9354] px-8 text-sm font-semibold hover:bg-[#2d9354]/90"
                disabled={selectedIds.length === 0}
                onClick={() => onContinue(selectedIds)}
              >
                Lanjutkan
              </Button>
            </div>
          </div>
        </div>
      </RouteFlowShell>

      {showAddForm ? (
        <div className="fixed inset-0 z-50 flex flex-col bg-background">
          <div className="flex h-14 items-center gap-2 border-b border-border bg-card px-2">
            <button
              type="button"
              onClick={handleResetForm}
              aria-label="Tutup"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
            <h2 className="flex-1 truncate text-center text-base font-semibold tracking-tight">
              Tambah Pelanggan Baru
            </h2>
            <div className="h-10 w-10 shrink-0" aria-hidden />
          </div>

          <div className="mx-auto flex w-full max-w-md flex-1 flex-col overflow-y-auto px-5 py-4">
            <Card className="border-border p-4">
              <h3 className="mb-3 text-sm font-semibold text-foreground">
                Informasi Pelanggan
              </h3>
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="cust-name">Nama Pelanggan *</Label>
                  <Input
                    id="cust-name"
                    type="text"
                    placeholder="Masukkan nama pelanggan"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="h-12 rounded-xl"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cust-address">Alamat *</Label>
                  <Textarea
                    id="cust-address"
                    placeholder="Masukkan alamat pelanggan"
                    value={newAddress}
                    onChange={(e) => setNewAddress(e.target.value)}
                    className="rounded-xl"
                  />
                </div>
              </div>
            </Card>

            <Card className="mt-3 border-border p-4">
              <h3 className="mb-3 text-sm font-semibold text-foreground">
                Lokasi Pelanggan
              </h3>
              {newLocation ? (
                <div className="rounded-lg border border-primary/30 bg-primary/5 p-3">
                  <div className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground">
                        {newLocation.label}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                        {newLocation.address}
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-3 h-9 rounded-lg text-xs"
                    onClick={() => setShowMapPicker(true)}
                  >
                    Ubah Lokasi
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 w-full rounded-xl text-sm font-semibold"
                  onClick={() => setShowMapPicker(true)}
                >
                  <MapPin className="h-4 w-4" aria-hidden />
                  Pilih Lokasi di Peta
                </Button>
              )}
            </Card>

            {formError ? (
              <p className="mt-3 text-sm text-destructive">{formError}</p>
            ) : null}

            <div className="mt-4 flex gap-3 pb-4">
              <Button
                type="button"
                variant="outline"
                className="h-12 flex-1 rounded-xl"
                onClick={handleResetForm}
              >
                Batal
              </Button>
              <Button
                type="button"
                className="h-12 flex-1 rounded-xl bg-[#2d9354] hover:bg-[#2d9354]/90"
                onClick={handleAddCustomer}
              >
                Simpan Pelanggan
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <LocationPicker
        open={showMapPicker}
        onClose={() => setShowMapPicker(false)}
        onConfirm={handleMapConfirm}
        title="Pilih Lokasi Pelanggan"
      />
    </>
  );
}
