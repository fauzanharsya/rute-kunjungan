"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export interface GuestModeNoticeProps {
  open: boolean;
  error?: string | null;
  onAccept: () => void;
  onCancel: () => void;
}

export function GuestModeNotice({ open, error, onAccept, onCancel }: GuestModeNoticeProps) {
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onCancel()}>
      <DialogContent className="max-w-sm rounded-2xl">
        <DialogHeader>
          <DialogTitle>Masuk sebagai Tamu</DialogTitle>
          <DialogDescription>
            Anda dapat menggunakan aplikasi tanpa membuat akun. Data Anda
            disimpan secara lokal di browser ini dan tidak disinkronkan ke
            server.
          </DialogDescription>
        </DialogHeader>
        {error ? (
          <p
            role="alert"
            aria-live="assertive"
            className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
          >
            {error}
          </p>
        ) : null}
        <div className="rounded-lg bg-accent p-4 text-sm text-muted-foreground">
          <p className="font-medium text-foreground">Yang perlu diketahui:</p>
          <ul className="mt-2 space-y-1.5">
            <li>Data tamu tersimpan hanya di perangkat ini.</li>
            <li>Membuat akun nanti memungkinkan Anda mengimpor data tamu.</li>
            <li>Data dapat hilang jika Anda menghapus cache browser.</li>
          </ul>
        </div>
        <DialogFooter className="flex-row gap-3 sm:justify-between">
          <Button
            type="button"
            variant="outline"
            className="h-11 flex-1 rounded-xl"
            onClick={onCancel}
          >
            Batal
          </Button>
          <Button
            type="button"
            className="h-11 flex-1 rounded-xl"
            onClick={onAccept}
          >
            Lanjut sebagai Tamu
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
