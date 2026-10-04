"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckSquare, Plus, X } from "lucide-react";

import { AppShell } from "@/components/layout/AppShell";
import { CustomerList } from "@/components/customers/CustomerList";
import { DeleteCustomersDialog } from "@/components/customers/DeleteCustomersDialog";
import { useCustomers } from "@/hooks/use-customers";
import type { Customer } from "@/types/domain";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export default function PelangganPage() {
  const router = useRouter();
  const { customers, loading, ready, error, refresh, deleteCustomer } = useCustomers();
  const [searchQuery, setSearchQuery] = React.useState("");
  const [customerToDelete, setCustomerToDelete] = React.useState<Customer | null>(null);
  const [deleting, setDeleting] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);
  const [selectionMode, setSelectionMode] = React.useState(false);
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = React.useState(false);

  const handleCardClick = (customer: Customer) => {
    router.push(`/pelanggan/${customer.id}`);
  };

  const handleAdd = () => {
    router.push("/pelanggan/tambah");
  };

  const cancelSelection = () => {
    setSelectionMode(false);
    setSelectedIds(new Set());
    setBulkDeleteOpen(false);
    setDeleteError(null);
  };

  const startSelection = (customer: Customer) => {
    setSelectionMode(true);
    setSelectedIds(new Set([customer.id]));
  };

  const enterSelectionMode = () => {
    setSelectionMode(true);
    setSelectedIds(new Set());
  };

  const toggleSelection = (customer: Customer) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(customer.id)) next.delete(customer.id);
      else next.add(customer.id);
      return next;
    });
  };

  const handleSelectAll = (visibleCustomers: Customer[]) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      const allVisibleSelected = visibleCustomers.every((customer) =>
        next.has(customer.id),
      );
      visibleCustomers.forEach((customer) => {
        if (allVisibleSelected) next.delete(customer.id);
        else next.add(customer.id);
      });
      return next;
    });
  };

  const handleDelete = async () => {
    if (!customerToDelete || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteCustomer(customerToDelete.id);
      setCustomerToDelete(null);
    } catch (deleteFailure) {
      setDeleteError(
        deleteFailure instanceof Error
          ? deleteFailure.message
          : "Pelanggan belum berhasil dihapus.",
      );
    } finally {
      setDeleting(false);
    }
  };

  const selectedCustomers = customers.filter((customer) =>
    selectedIds.has(customer.id),
  );

  const handleBulkDelete = async () => {
    if (selectedCustomers.length === 0 || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    const failedIds = new Set<string>();

    for (const customer of selectedCustomers) {
      try {
        await deleteCustomer(customer.id);
      } catch {
        failedIds.add(customer.id);
      }
    }

    setDeleting(false);
    if (failedIds.size === 0) {
      cancelSelection();
      return;
    }

    setSelectedIds(failedIds);
    setDeleteError(
      `${failedIds.size} pelanggan belum berhasil dihapus. Silakan coba lagi.`,
    );
  };

  return (
    <AppShell showBottomNav width="wide">
      <header className="flex min-h-[84px] items-center justify-between py-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-primary">
            Pelanggan
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Kelola data pelanggan Anda
          </p>
        </div>
        {selectionMode ? (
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
              <span className="text-xs font-semibold tracking-wide">Pilih</span>
            </button>
            <button
              type="button"
              onClick={handleAdd}
              className="flex flex-col items-center gap-1 rounded-lg px-2 py-1 text-primary transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:w-16"
            >
              <Plus className="h-6 w-6" aria-hidden />
              <span className="text-xs font-semibold tracking-wide">Tambah</span>
            </button>
          </div>
        )}
      </header>

      <CustomerList
        customers={customers}
        loading={!ready || loading}
        error={error}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onRetry={() => void refresh().catch(() => undefined)}
        onCardClick={handleCardClick}
        onEdit={(customer) => router.push(`/pelanggan/${customer.id}/edit`)}
        onDelete={(customer) => {
          setDeleteError(null);
          setCustomerToDelete(customer);
        }}
        selectionMode={selectionMode}
        selectedIds={selectedIds}
        onStartSelection={startSelection}
        onToggleSelection={toggleSelection}
        onSelectAll={handleSelectAll}
        onDeleteSelected={() => {
          setDeleteError(null);
          setBulkDeleteOpen(true);
        }}
        className="pb-6"
      />

      <DeleteCustomersDialog
        open={bulkDeleteOpen}
        onOpenChange={(open) => {
          if (!deleting) {
            setBulkDeleteOpen(open);
            if (!open) setDeleteError(null);
          }
        }}
        customers={selectedCustomers}
        onConfirm={() => void handleBulkDelete()}
        deleting={deleting}
        error={deleteError}
      />

      <AlertDialog
        open={customerToDelete !== null}
        onOpenChange={(open) => {
          if (!open && !deleting) {
            setCustomerToDelete(null);
            setDeleteError(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Pelanggan</AlertDialogTitle>
            <AlertDialogDescription>
              Apakah Anda yakin ingin menghapus pelanggan{" "}
              <span className="font-semibold text-foreground">
                {customerToDelete?.name}
              </span>
              ? Tindakan ini tidak dapat dibatalkan.
              {deleteError ? (
                <span role="alert" className="mt-3 block font-medium text-destructive">
                  {deleteError}
                </span>
              ) : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                void handleDelete();
              }}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? "Menghapus..." : "Hapus"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}
