"use client";

import * as React from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export interface DeleteHistoryDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onConfirm: () => void | Promise<void>;
  trigger?: React.ReactNode;
  dateLabel?: string;
  deleting?: boolean;
  error?: string | null;
}

export function DeleteHistoryDialog({
  open,
  onOpenChange,
  onConfirm,
  trigger,
  dateLabel,
  deleting = false,
  error,
}: DeleteHistoryDialogProps) {
  const controlled = open !== undefined;
  const [internalOpen, setInternalOpen] = React.useState(false);
  const [confirming, setConfirming] = React.useState(false);
  const resolvedOpen = controlled ? open : internalOpen;
  const pending = deleting || confirming;
  const description = dateLabel
    ? `Apakah Anda yakin ingin menghapus riwayat rute tanggal ${dateLabel}? Tindakan ini tidak dapat dibatalkan.`
    : "Apakah Anda yakin ingin menghapus riwayat rute ini? Tindakan ini tidak dapat dibatalkan.";

  const handleOpenChange = (nextOpen: boolean) => {
    if (pending && !nextOpen) return;
    if (!controlled) setInternalOpen(nextOpen);
    onOpenChange?.(nextOpen);
  };

  const handleConfirm = async () => {
    if (pending) return;
    setConfirming(true);
    try {
      await onConfirm();
      if (!controlled) setInternalOpen(false);
    } catch {
    } finally {
      setConfirming(false);
    }
  };

  return (
    <AlertDialog open={resolvedOpen} onOpenChange={handleOpenChange}>
      {trigger ? <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger> : null}
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Hapus Riwayat Rute</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          {error ? <p className="text-sm text-destructive sm:mr-auto">{error}</p> : null}
          <AlertDialogCancel disabled={pending}>Batal</AlertDialogCancel>
          <AlertDialogAction
            onClick={(event) => {
              event.preventDefault();
              void handleConfirm();
            }}
            disabled={pending}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {pending ? "Menghapus..." : "Hapus"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
