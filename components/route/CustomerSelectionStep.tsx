"use client";

import * as React from "react";
import {
  Search,
  Plus,
  Check,
  Users,
  AlertCircle,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { CustomerForm } from "@/components/forms/CustomerForm";
import { TopAppBarSurface } from "@/components/layout/TopAppBarSurface";
import { getShellWidthClass } from "@/components/layout/shell-width";
import { RouteFlowShell } from "@/components/route/RouteFlowShell";
import type { RouteStepperProps } from "@/components/route/StepProgress";
import { RouteFlowActionBar } from "@/components/route/RouteFlowActionBar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingState } from "@/components/ui/loading-state";
import { ErrorState } from "@/components/ui/error-state";
import type { CustomerFormValues } from "@/components/forms/CustomerForm";
import type { Customer } from "@/types/domain";

export interface CustomerSelectionStepProps {
  onBack: () => void;
  onContinue: (selectedIds: string[]) => void;
  preselectedIds: string[];
  onSelectionChange: (selectedIds: string[]) => void;
  stepper?: RouteStepperProps;
  customers: Customer[];
  loading: boolean;
  ready: boolean;
  error: string | null;
  onRetry: () => Promise<void>;
  onCreateCustomer: (values: CustomerFormValues) => Promise<Customer>;
  title?: string;
  continueLabel?: string;
}

const MAX_SELECTED_CUSTOMERS = 50;

export function updateCustomerSelection(
  selectedIds: readonly string[],
  customerId: string,
  availableCustomerIds: ReadonlySet<string>,
): { selectedIds: string[]; error: string | null } {
  if (selectedIds.includes(customerId)) {
    return {
      selectedIds: selectedIds.filter((selectedId) => selectedId !== customerId),
      error: null,
    };
  }

  const selectedAvailableCount = selectedIds.filter((selectedId) =>
    availableCustomerIds.has(selectedId),
  ).length;
  if (selectedAvailableCount >= MAX_SELECTED_CUSTOMERS) {
    return {
      selectedIds: [...selectedIds],
      error: "Maksimal 50 pelanggan dapat dipilih dalam satu rencana.",
    };
  }

  return { selectedIds: [...selectedIds, customerId], error: null };
}

export function ensureCustomerSelected(
  selectedIds: readonly string[],
  customerId: string,
  availableCustomerIds: ReadonlySet<string>,
): { selectedIds: string[]; error: string | null } {
  if (selectedIds.includes(customerId)) {
    return { selectedIds: [...selectedIds], error: null };
  }
  return updateCustomerSelection(selectedIds, customerId, availableCustomerIds);
}

export function CustomerSelectionStep({
  onBack,
  onContinue,
  preselectedIds,
  onSelectionChange,
  stepper,
  customers,
  loading,
  ready,
  error,
  onRetry,
  onCreateCustomer,
  title = "Pilih Pelanggan",
  continueLabel = "Lanjutkan",
}: CustomerSelectionStepProps) {
  const selectedIds = preselectedIds;
  const [searchQuery, setSearchQuery] = React.useState("");
  const [showAddForm, setShowAddForm] = React.useState(false);
  const [selectionError, setSelectionError] = React.useState<string | null>(null);
  const [createError, setCreateError] = React.useState<string | null>(null);
  const [creating, setCreating] = React.useState(false);
  const selectionRef = React.useRef(selectedIds);
  const mountedRef = React.useRef(false);

  React.useLayoutEffect(() => {
    selectionRef.current = selectedIds;
  }, [selectedIds]);

  React.useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const customerIds = React.useMemo(
    () => new Set(customers.map((customer) => customer.id)),
    [customers],
  );
  const availableSelectedIds = selectedIds.filter((id) => customerIds.has(id));

  const toggleSelection = (id: string) => {
    const nextSelection = updateCustomerSelection(
      selectedIds,
      id,
      customerIds,
    );
    onSelectionChange(nextSelection.selectedIds);
    setSelectionError(nextSelection.error);
  };

  const filteredCustomers = searchQuery
    ? customers.filter(
        (c) =>
          c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          c.address.toLowerCase().includes(searchQuery.toLowerCase()),
      )
    : customers;

  const handleAddCustomer = async (values: CustomerFormValues) => {
    if (!values.location || creating) return;
    setCreating(true);
    setCreateError(null);
    try {
      const customer = await onCreateCustomer(values);
      if (!mountedRef.current) return;
      onSelectionChange(
        ensureCustomerSelected(
          selectionRef.current,
          customer.id,
          new Set([...customerIds, customer.id]),
        ).selectedIds,
      );
      setShowAddForm(false);
    } catch (creationError) {
      setCreateError(
        creationError instanceof Error
          ? creationError.message
          : "Pelanggan belum berhasil ditambahkan.",
      );
    } finally {
      setCreating(false);
    }
  };

  const handleResetForm = () => {
    setShowAddForm(false);
  };

  return (
    <>
      <RouteFlowShell
        title={title}
        onBack={onBack}
        currentStep={2}
        stepper={stepper}
        width="standard"
        footer={
          <RouteFlowActionBar width="standard">
            <div className="flex items-center gap-3">
              <div className="flex-1">
                <p className="text-xs text-muted-foreground">Terpilih</p>
                <p className="text-sm font-bold text-foreground">
                  {availableSelectedIds.length} Pelanggan
                </p>
              </div>
              <Button
                type="button"
                className="h-12 rounded-xl bg-[#2d9354] px-8 text-sm font-semibold hover:bg-[#2d9354]/90"
                disabled={
                  !ready ||
                  loading ||
                  Boolean(error) ||
                  stepper?.disabled ||
                  availableSelectedIds.length === 0
                }
                onClick={() => onContinue(availableSelectedIds)}
              >
                {continueLabel}
              </Button>
            </div>
          </RouteFlowActionBar>
        }
      >
        <div className="flex flex-1 flex-col">
          <div className="flex flex-col gap-3 py-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                id="route-customer-search"
                name="routeCustomerSearch"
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
              disabled={!ready || loading || Boolean(error)}
              className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-border py-3 text-sm font-medium text-primary transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-4 w-4" aria-hidden />
              Tambah Pelanggan Baru
            </button>

            {loading || !ready ? (
              <LoadingState label="Memuat pelanggan..." />
            ) : error ? (
              <ErrorState
                icon={<AlertCircle className="h-6 w-6" aria-hidden />}
                title="Pelanggan belum dapat dimuat"
                description={error}
                retryLabel="Coba Lagi"
                onRetry={() => void onRetry()}
                className="rounded-xl border border-border bg-card"
              />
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
              <div className="grid gap-3 md:grid-cols-2">
                {filteredCustomers.map((customer) => {
                  const isSelected = selectedIds.includes(customer.id);
                  return (
                    <button
                      key={customer.id}
                      type="button"
                      onClick={() => toggleSelection(customer.id)}
                      disabled={stepper?.disabled}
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

          {selectionError ? (
            <p role="alert" className="pb-3 text-sm text-destructive">
              {selectionError}
            </p>
          ) : null}
        </div>
      </RouteFlowShell>

      {showAddForm ? (
        <div className="fixed inset-0 z-50 flex flex-col bg-background">
          <TopAppBarSurface
            title="Tambah Pelanggan"
            onBack={handleResetForm}
            width="form"
          />
          <div
            className={`mx-auto flex w-full ${getShellWidthClass("form")} flex-1 flex-col overflow-y-auto`}
          >
            <div className="px-5">
              <p className="mb-2 mt-1 text-xs text-muted-foreground">
                Lengkapi data pelanggan baru Anda
              </p>
            </div>
            <main className="flex flex-1 flex-col px-5">
              {createError ? (
                <p
                  role="alert"
                  className="mt-3 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
                >
                  {createError}
                </p>
              ) : null}
              <CustomerForm
                mode="add"
                onSubmit={(values) => void handleAddCustomer(values)}
                onCancel={handleResetForm}
                submitting={creating}
              />
            </main>
          </div>
        </div>
      ) : null}
    </>
  );
}
