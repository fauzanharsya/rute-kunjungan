"use client";

import { Search, Trash2, Users, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { LoadingSkeleton } from "@/components/ui/loading-state";
import { CustomerCard } from "@/components/customers/CustomerCard";
import { CustomerActionMenu } from "@/components/customers/customer-action-menu";
import { Checkbox } from "@/components/ui/checkbox";
import type { Customer } from "@/types/domain";

export function filterCustomers(customers: Customer[], searchQuery: string) {
  const query = searchQuery.trim().toLowerCase();
  if (!query) return customers;
  return customers.filter(
    (customer) =>
      customer.name.toLowerCase().includes(query) ||
      customer.address.toLowerCase().includes(query),
  );
}

export interface CustomerListProps {
  customers: Customer[];
  loading: boolean;
  error: string | null;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onRetry?: () => void;
  onCardClick?: (customer: Customer) => void;
  onEdit?: (customer: Customer) => void;
  onDelete?: (customer: Customer) => void;
  selectionMode?: boolean;
  selectedIds?: ReadonlySet<string>;
  onStartSelection?: (customer: Customer) => void;
  onToggleSelection?: (customer: Customer) => void;
  onSelectAll?: (customers: Customer[]) => void;
  onDeleteSelected?: () => void;
  className?: string;
}

export function CustomerList({
  customers,
  loading,
  error,
  searchQuery,
  onSearchChange,
  onRetry,
  onCardClick,
  onEdit,
  onDelete,
  selectionMode = false,
  selectedIds = new Set(),
  onStartSelection,
  onToggleSelection,
  onSelectAll,
  onDeleteSelected,
  className,
}: CustomerListProps) {
  const filteredCustomers = filterCustomers(customers, searchQuery);
  const allVisibleSelected =
    filteredCustomers.length > 0 &&
    filteredCustomers.every((customer) => selectedIds.has(customer.id));

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <div className="relative">
        <Search
          className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          type="text"
          placeholder="Cari nama pelanggan atau alamat..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className="h-12 rounded-xl pl-10 pr-10"
        />
        {searchQuery ? (
          <button
            type="button"
            onClick={() => onSearchChange("")}
            aria-label="Hapus pencarian"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-md"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        ) : null}
      </div>

      {selectionMode ? (
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground">
              {selectedIds.size} pelanggan dipilih
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Ketuk kartu lain untuk menambah pilihan.
            </p>
          </div>
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => onSelectAll?.(filteredCustomers)}
              className="h-11 border-primary/40 text-primary hover:bg-secondary/70 sm:h-10"
            >
              {allVisibleSelected ? "Batalkan semua" : "Pilih semua"}
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={onDeleteSelected}
              disabled={selectedIds.size === 0}
              className="h-11 sm:h-10"
            >
              <Trash2 className="h-4 w-4" aria-hidden />
              Hapus
            </Button>
          </div>
        </div>
      ) : null}

      {loading ? (
        <LoadingSkeleton rows={4} variant="customer" />
      ) : error ? (
        <ErrorState
          title="Gagal memuat pelanggan"
          description={error}
          onRetry={onRetry}
        />
      ) : filteredCustomers.length === 0 ? (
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
              : "Tambahkan pelanggan untuk mulai mengelola data kunjungan."
          }
          size="sm"
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filteredCustomers.map((customer) => (
            <CustomerCard
              key={customer.id}
              customer={customer}
              selected={selectedIds.has(customer.id)}
              selectionMode={selectionMode}
              onLongPress={
                !selectionMode && onStartSelection
                  ? () => onStartSelection(customer)
                  : undefined
              }
              onClick={
                selectionMode && onToggleSelection
                  ? () => onToggleSelection(customer)
                  : onCardClick
                    ? () => onCardClick(customer)
                    : undefined
              }
              actions={
                selectionMode && onToggleSelection ? (
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <Checkbox
                      checked={selectedIds.has(customer.id)}
                      onCheckedChange={() => onToggleSelection(customer)}
                      aria-label={`Pilih ${customer.name}`}
                      className="relative h-6 w-6 rounded-md after:absolute after:-inset-2 after:content-['']"
                    />
                  </div>
                ) : onEdit && onDelete ? (
                  <CustomerActionMenu
                    customerName={customer.name}
                    onEdit={() => onEdit(customer)}
                    onDelete={() => onDelete(customer)}
                  />
                ) : undefined
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
