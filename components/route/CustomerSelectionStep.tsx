"use client";

import * as React from "react";
import {
  Search,
  Plus,
  Check,
  Users,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { CustomerForm } from "@/components/forms/CustomerForm";
import { TopAppBar } from "@/components/layout/TopAppBar";
import { RouteFlowShell } from "@/components/route/RouteFlowShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingState } from "@/components/ui/loading-state";
import { useGuestData } from "@/hooks/use-guest-data";
import type { CustomerFormValues } from "@/components/forms/CustomerForm";
import type { Customer } from "@/types/domain";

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

  const handleAddCustomer = (values: CustomerFormValues) => {
    if (!values.location) return;
    const now = new Date().toISOString();
    const customer: Customer = {
      id: createCustomerId(),
      name: values.name,
      address: values.address,
      phone: values.phone || null,
      notes: values.notes || null,
      latitude: values.location.latitude,
      longitude: values.location.longitude,
      createdAt: now,
      updatedAt: now,
    };

    addCustomer(customer);
    setSelectedIds((current) => [...current, customer.id]);
    setShowAddForm(false);
  };

  const handleResetForm = () => {
    setShowAddForm(false);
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
          <div className="mx-auto flex w-full max-w-xl flex-1 flex-col overflow-y-auto">
            <TopAppBar title="Tambah Pelanggan" onBack={handleResetForm} />
            <div className="px-5">
              <p className="mb-2 mt-1 text-xs text-muted-foreground">
                Lengkapi data pelanggan baru Anda
              </p>
            </div>
            <main className="flex flex-1 flex-col px-5">
              <CustomerForm
                mode="add"
                onSubmit={handleAddCustomer}
                onCancel={handleResetForm}
              />
            </main>
          </div>
        </div>
      ) : null}
    </>
  );
}
