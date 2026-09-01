"use client";

import { Search, Users, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { LoadingSkeleton } from "@/components/ui/loading-state";
import { CustomerCard } from "@/components/customers/CustomerCard";
import { CustomerActionMenu } from "@/components/customers/customer-action-menu";
import type { Customer } from "@/types/domain";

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
  className,
}: CustomerListProps) {
  const filteredCustomers = searchQuery.trim()
    ? customers.filter(
        (c) =>
          c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          c.address.toLowerCase().includes(searchQuery.toLowerCase()),
      )
    : customers;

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

      {loading ? (
        <LoadingSkeleton rows={4} />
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
              onClick={onCardClick ? () => onCardClick(customer) : undefined}
              actions={
                onEdit && onDelete ? (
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
