"use client";

import { AlertCircle, Import, Loader2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export interface GuestImportPromptProps {
  open: boolean;
  importing?: boolean;
  error?: string | null;
  onImport: () => void;
  onDecline: () => void;
}

export function GuestImportPrompt({
  open,
  importing = false,
  error,
  onImport,
  onDecline,
}: GuestImportPromptProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen && !importing) onDecline();
      }}
    >
      <DialogContent className="max-w-sm gap-6 rounded-2xl p-6">
        <DialogHeader className="space-y-3">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
            <Import className="h-7 w-7 text-primary" aria-hidden />
          </div>
          <DialogTitle className="text-center text-lg font-bold">
            Data Tamu Ditemukan
          </DialogTitle>
          <DialogDescription className="text-center text-sm leading-relaxed text-muted-foreground">
            Impor data yang tersimpan di perangkat ini ke akun Anda agar dapat
            digunakan sebagai data akun.
          </DialogDescription>
        </DialogHeader>

        {error ? (
          <div
            role="alert"
            aria-live="assertive"
            className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="flex flex-col gap-3">
          <Button
            type="button"
            className="h-12 w-full rounded-xl bg-[#2d9354] text-sm font-semibold hover:bg-[#2d9354]/90"
            onClick={onImport}
            disabled={importing}
          >
            {importing ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <Import className="mr-2 h-4 w-4" aria-hidden />
            )}
            {importing ? "Mengimpor..." : "Impor Data Tamu"}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-12 w-full rounded-xl text-sm font-semibold"
            onClick={onDecline}
            disabled={importing}
          >
            <X className="mr-2 h-4 w-4" aria-hidden />
            Simpan Terpisah
          </Button>
        </div>

        <p className="text-center text-xs leading-relaxed text-muted-foreground">
          Data tamu tetap tersimpan di perangkat ini dan tidak akan dihapus,
          baik setelah impor maupun saat disimpan terpisah.
        </p>
      </DialogContent>
    </Dialog>
  );
}
