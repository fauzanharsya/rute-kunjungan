"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";

import { AppShell } from "@/components/layout/AppShell";
import { CustomerList } from "@/components/customers/CustomerList";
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

  const handleCardClick = (customer: Customer) => {
    router.push(`/pelanggan/${customer.id}`);
  };

  const handleAdd = () => {
    router.push("/pelanggan/tambah");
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

  return (
    <AppShell showBottomNav width="wide">
      <header className="flex items-center justify-between py-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-primary">
            Pelanggan
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Kelola data pelanggan Anda
          </p>
        </div>
        <button
          type="button"
          onClick={handleAdd}
          className="flex flex-col items-center gap-1 rounded-lg px-2 py-1 text-primary transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <Plus className="h-6 w-6" aria-hidden />
          <span className="text-xs font-semibold tracking-wide">Tambah</span>
        </button>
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
