"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, CheckSquare, MapPin, Plus, Search, Trash2, X } from "lucide-react";

import { TopAppBarSurface } from "@/components/layout/TopAppBarSurface";
import { getShellWidthClass } from "@/components/layout/shell-width";
import { SavedAddressCard } from "@/components/profile/SavedAddressCard";
import { DeleteSavedAddressesDialog } from "@/components/profile/DeleteSavedAddressesDialog";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Input } from "@/components/ui/input";
import { LoadingSkeleton } from "@/components/ui/loading-state";
import { useSavedAddresses } from "@/hooks/use-saved-addresses";
import {
  applyVisibleSelectAll,
  getVisibleAddressIds,
  resolveBulkDeleteOutcome,
  toggleSelectedAddressId,
} from "@/lib/saved-addresses/selection";
import type { SavedAddress } from "@/types/domain";

export default function SavedAddressesPage() {
  const { addresses, loading, error, refresh, deleteAddress } =
    useSavedAddresses();
  const [searchQuery, setSearchQuery] = React.useState("");
  const [selectionMode, setSelectionMode] = React.useState(false);
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(
    new Set(),
  );
  const [bulkDeleteOpen, setBulkDeleteOpen] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredAddresses = normalizedQuery
    ? addresses.filter((address) =>
        [address.label, address.category, address.address].some((value) =>
          value?.toLowerCase().includes(normalizedQuery),
        ),
      )
    : addresses;

  const cancelSelection = () => {
    setSelectionMode(false);
    setSelectedIds(new Set());
    setBulkDeleteOpen(false);
    setDeleteError(null);
  };

  const startSelection = (address: SavedAddress) => {
    setSelectionMode(true);
    setSelectedIds(new Set([address.id]));
    setDeleteError(null);
  };

  const enterSelectionMode = () => {
    setSelectionMode(true);
    setSelectedIds(new Set());
    setDeleteError(null);
  };

  const toggleSelection = (address: SavedAddress) => {
    setSelectedIds((current) => toggleSelectedAddressId(current, address.id));
  };

  const handleSelectAll = () => {
    setSelectedIds((current) =>
      applyVisibleSelectAll(
        current,
        getVisibleAddressIds(filteredAddresses),
      ),
    );
  };

  const allVisibleSelected =
    filteredAddresses.length > 0 &&
    filteredAddresses.every((address) => selectedIds.has(address.id));

  const selectedAddresses = addresses.filter((address) =>
    selectedIds.has(address.id),
  );

  const handleBulkDelete = async () => {
    if (selectedAddresses.length === 0 || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    const failedIds = new Set<string>();

    for (const address of selectedAddresses) {
      try {
        await deleteAddress(address.id);
      } catch {
        failedIds.add(address.id);
      }
    }

    const outcome = resolveBulkDeleteOutcome(selectedIds, failedIds);
    setDeleting(false);
    if (outcome.allSucceeded) {
      cancelSelection();
      return;
    }

    setSelectedIds(outcome.remainingSelectedIds);
    setDeleteError(
      `${failedIds.size} alamat belum berhasil dihapus. Silakan coba lagi.`,
    );
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <TopAppBarSurface
        title="Alamat Tersimpan"
        backHref="/profil"
        width="standard"
        rightAction={
          selectionMode ? (
            <button
              type="button"
              onClick={cancelSelection}
              className="flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-primary transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:w-24"
            >
              <X className="h-4 w-4" aria-hidden />
              Selesai
            </button>
          ) : (
            <div className="flex items-start gap-2">
              <button
                type="button"
                onClick={enterSelectionMode}
                className="hidden flex-col items-center gap-1 rounded-lg px-2 py-1 text-primary transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:flex md:w-16"
              >
                <CheckSquare className="h-6 w-6" aria-hidden />
                <span className="text-xs font-semibold tracking-wide">
                  Pilih
                </span>
              </button>
              <Link
                href="/profil/alamat/tambah"
                className="flex flex-col items-center gap-1 rounded-lg px-2 py-1 text-primary transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:w-16"
              >
                <Plus className="h-6 w-6" aria-hidden />
                <span className="text-xs font-semibold tracking-wide">
                  Tambah
                </span>
              </Link>
            </div>
          )
        }
      />
      <div
        className={`mx-auto flex w-full ${getShellWidthClass("standard")} flex-1 flex-col`}
      >
        <main className="flex flex-1 flex-col gap-4 px-5 py-4">
          <div className="relative">
            <Search
              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              type="text"
              aria-label="Cari alamat tersimpan"
              placeholder="Cari label, kategori, atau alamat..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="h-12 rounded-xl pl-10 pr-10"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Hapus pencarian"
                className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            ) : null}
          </div>

          {selectionMode ? (
            <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">
                  {selectedIds.size} alamat dipilih
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Ketuk kartu lain untuk menambah pilihan.
                </p>
              </div>
              <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleSelectAll}
                  disabled={filteredAddresses.length === 0}
                  className="h-11 border-primary/40 text-primary hover:bg-secondary/70 sm:h-10"
                >
                  {allVisibleSelected ? "Batalkan semua" : "Pilih semua"}
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => {
                    setDeleteError(null);
                    setBulkDeleteOpen(true);
                  }}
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
            <LoadingSkeleton rows={4} className="px-0 py-0" />
          ) : error ? (
            <ErrorState
              icon={<AlertCircle className="h-6 w-6" aria-hidden />}
              title="Gagal memuat alamat tersimpan"
              description={error}
              onRetry={() => void refresh().catch(() => undefined)}
            />
          ) : addresses.length === 0 ? (
            <EmptyState
              icon={<MapPin className="h-6 w-6" aria-hidden />}
              title="Belum ada alamat tersimpan"
              description="Tambahkan alamat yang sering digunakan agar mudah ditemukan kembali."
              size="sm"
              action={
                <Button asChild>
                  <Link href="/profil/alamat/tambah">
                    <Plus className="h-4 w-4" aria-hidden />
                    Tambah Alamat
                  </Link>
                </Button>
              }
            />
          ) : filteredAddresses.length === 0 ? (
            <EmptyState
              icon={<Search className="h-6 w-6" aria-hidden />}
              title="Alamat tidak ditemukan"
              description="Coba gunakan kata kunci pencarian lain."
              size="sm"
            />
          ) : (
            <div className="space-y-3 pb-6">
              {filteredAddresses.map((address) => (
                <SavedAddressCard
                  key={address.id}
                  address={address}
                  selectionMode={selectionMode}
                  selected={selectedIds.has(address.id)}
                  onStartSelection={
                    !selectionMode
                      ? () => startSelection(address)
                      : undefined
                  }
                  onToggleSelection={
                    selectionMode
                      ? () => toggleSelection(address)
                      : undefined
                  }
                />
              ))}
            </div>
          )}
        </main>
      </div>

      <DeleteSavedAddressesDialog
        open={bulkDeleteOpen}
        onOpenChange={(open) => {
          if (!deleting) {
            setBulkDeleteOpen(open);
            if (!open) setDeleteError(null);
          }
        }}
        addresses={selectedAddresses}
        onConfirm={() => void handleBulkDelete()}
        deleting={deleting}
        error={deleteError}
      />
    </div>
  );
}
