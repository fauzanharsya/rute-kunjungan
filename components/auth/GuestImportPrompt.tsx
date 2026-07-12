"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Import, X } from "lucide-react";

export interface GuestImportPromptProps {
  open: boolean;
  onImport: () => void;
  onDecline: () => void;
}

export function GuestImportPrompt({
  open,
  onImport,
  onDecline,
}: GuestImportPromptProps) {
  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) onDecline(); }}>
      <DialogContent className="max-w-sm gap-6 rounded-2xl p-6">
        <DialogHeader className="space-y-3">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
            <Import className="h-7 w-7 text-primary" aria-hidden />
          </div>
          <DialogTitle className="text-center text-lg font-bold">
            Data Tamu Ditemukan
          </DialogTitle>
          <DialogDescription className="text-center text-sm leading-relaxed text-muted-foreground">
            Kami menemukan data tersimpan dari kunjungan sebelumnya.
            Apakah Anda ingin mengimpor data tersebut ke akun Anda?
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          <Button
            type="button"
            className="h-12 w-full rounded-xl bg-[#2d9354] text-sm font-semibold hover:bg-[#2d9354]/90"
            onClick={onImport}
          >
            <Import className="mr-2 h-4 w-4" aria-hidden />
            Impor Data Tamu
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-12 w-full rounded-xl text-sm font-semibold"
            onClick={onDecline}
          >
            <X className="mr-2 h-4 w-4" aria-hidden />
            Abaikan
          </Button>
        </div>

        <p className="text-center text-xs text-muted-foreground">
          Data tamu akan tetap tersimpan di peramban Anda sampai Anda
          menghapusnya. Anda dapat mengimpornya nanti dari pengaturan akun.
        </p>
      </DialogContent>
    </Dialog>
  );
}
