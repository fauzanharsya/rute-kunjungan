"use client";

import { MapPin } from "lucide-react";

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
import type { SavedAddress } from "@/types/domain";

export interface DeleteSavedAddressesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  addresses: SavedAddress[];
  onConfirm: () => void;
  deleting?: boolean;
  error?: string | null;
}

export function DeleteSavedAddressesDialog({
  open,
  onOpenChange,
  addresses,
  onConfirm,
  deleting = false,
  error,
}: DeleteSavedAddressesDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="w-[calc(100%-2rem)] rounded-2xl sm:w-full sm:rounded-2xl">
        <AlertDialogHeader>
          <AlertDialogTitle>Hapus {addresses.length} Alamat?</AlertDialogTitle>
          <AlertDialogDescription>
            Periksa kembali alamat yang akan dihapus. Tindakan ini tidak dapat
            dibatalkan.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="max-h-56 space-y-2 overflow-y-auto rounded-xl border border-border bg-background p-2">
          {addresses.map((address) => (
            <div
              key={address.id}
              className="flex items-start gap-3 rounded-lg bg-card px-3 py-2.5"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#eaefe7] text-primary">
                <MapPin className="h-4 w-4" aria-hidden />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">
                  {address.label}
                </p>
                <p className="line-clamp-2 text-xs text-muted-foreground">
                  {address.address}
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
            disabled={deleting || addresses.length === 0}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {deleting ? "Menghapus..." : `Hapus ${addresses.length} Alamat`}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
