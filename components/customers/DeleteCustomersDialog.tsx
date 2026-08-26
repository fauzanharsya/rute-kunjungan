"use client";

import { Users } from "lucide-react";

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
import type { Customer } from "@/types/domain";

export interface DeleteCustomersDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customers: Customer[];
  onConfirm: () => void;
  deleting?: boolean;
  error?: string | null;
}

export function DeleteCustomersDialog({
  open,
  onOpenChange,
  customers,
  onConfirm,
  deleting = false,
  error,
}: DeleteCustomersDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="w-[calc(100%-2rem)] rounded-2xl sm:w-full sm:rounded-2xl">
        <AlertDialogHeader>
          <AlertDialogTitle>Hapus {customers.length} Pelanggan?</AlertDialogTitle>
          <AlertDialogDescription>
            Periksa kembali pelanggan yang akan dihapus. Tindakan ini tidak dapat
            dibatalkan.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="max-h-56 space-y-2 overflow-y-auto rounded-xl border border-border bg-background p-2">
          {customers.map((customer) => (
            <div
              key={customer.id}
              className="flex items-start gap-3 rounded-lg bg-card px-3 py-2.5"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#eaefe7] text-primary">
                <Users className="h-4 w-4" aria-hidden />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">
                  {customer.name}
                </p>
                <p className="line-clamp-2 text-xs text-muted-foreground">
                  {customer.address}
                </p>
              </div>
            </div>
          ))}
        </div>

        {error ? (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        ) : null}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting}>Batal</AlertDialogCancel>
          <AlertDialogAction
            onClick={(event) => {
              event.preventDefault();
              onConfirm();
            }}
            disabled={deleting || customers.length === 0}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {deleting ? "Menghapus..." : `Hapus ${customers.length} Pelanggan`}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
