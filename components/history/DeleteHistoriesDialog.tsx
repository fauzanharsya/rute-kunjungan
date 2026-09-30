"use client";

import { Route } from "lucide-react";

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
import { formatHistoryDate } from "@/components/history/history-view-model";
import type { RoutePlanSummary } from "@/types/domain";

export interface DeleteHistoriesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entries: RoutePlanSummary[];
  onConfirm: () => void;
  deleting?: boolean;
  error?: string | null;
}

export function DeleteHistoriesDialog({
  open,
  onOpenChange,
  entries,
  onConfirm,
  deleting = false,
  error,
}: DeleteHistoriesDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="w-[calc(100%-2rem)] rounded-2xl sm:w-full sm:rounded-2xl">
        <AlertDialogHeader>
          <AlertDialogTitle>Hapus {entries.length} Riwayat?</AlertDialogTitle>
          <AlertDialogDescription>
            Periksa kembali riwayat optimasi rute yang akan dihapus. Tindakan ini
            tidak dapat dibatalkan.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="max-h-56 space-y-2 overflow-y-auto rounded-xl border border-border bg-background p-2">
          {entries.map((entry) => (
            <div
              key={entry.routePlanId}
              className="flex items-start gap-3 rounded-lg bg-card px-3 py-2.5"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#e4eae1] text-primary">
                <Route className="h-4 w-4" aria-hidden />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">
                  {formatHistoryDate(entry.createdAt)}
                </p>
                <p className="line-clamp-2 text-xs text-muted-foreground">
                  {(entry.totalDistanceMeters / 1000).toFixed(1)} km
                  {" · "}
                  {entry.startLabel} → {entry.endLabel}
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
            disabled={deleting || entries.length === 0}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {deleting ? "Menghapus..." : `Hapus ${entries.length} Riwayat`}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
