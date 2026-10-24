"use client";

import * as React from "react";
import { ArrowRight, ClipboardList, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
import type { ResumableRouteDraft } from "@/lib/routes/draft-resume";

export interface PlanTodayCardProps {
  resumable: ResumableRouteDraft | null;
  onCreate: () => void;
  onResume: () => void;
  onCreateNew: () => void;
}

export function PlanTodayCard({ resumable, onCreate, onResume, onCreateNew }: PlanTodayCardProps) {
  const [confirmOpen, setConfirmOpen] = React.useState(false);

  return (
    <Card className="border-border bg-secondary/50 p-5">
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <ClipboardList className="h-6 w-6" aria-hidden />
        </div>
        <div className="flex-1">
          <h2 className="text-sm font-semibold text-foreground">
            Rencana Hari Ini
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {resumable
              ? `Belum selesai · Langkah ${resumable.stepNumber} dari 5`
              : "Belum ada rencana kunjungan aktif"}
          </p>
          {resumable && resumable.customerCount > 0 ? (
            <p className="text-xs text-muted-foreground">
              {resumable.customerCount} pelanggan dipilih
            </p>
          ) : null}
        </div>
      </div>
      {resumable ? (
        <div className="mt-4 flex flex-col gap-2">
          <Button
            type="button"
            className="h-11 w-full rounded-xl text-sm font-semibold"
            onClick={onResume}
          >
            Lanjutkan Rencana
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full rounded-xl border-primary text-sm font-semibold text-primary hover:bg-primary/10 hover:text-primary"
            onClick={() => setConfirmOpen(true)}
          >
            <Plus className="h-4 w-4" aria-hidden />
            Buat Rencana Baru
          </Button>
          <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
            <AlertDialogContent className="w-[calc(100%-2rem)] rounded-2xl sm:w-full sm:rounded-2xl">
              <AlertDialogHeader>
                <AlertDialogTitle>Buat Rencana Baru?</AlertDialogTitle>
                <AlertDialogDescription>
                  Rencana yang belum selesai akan diganti dan tidak dapat dikembalikan.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Batal</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    setConfirmOpen(false);
                    onCreateNew();
                  }}
                >
                  Buat Baru
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      ) : (
        <Button
          type="button"
          className="mt-4 h-11 w-full rounded-xl text-sm font-semibold"
          onClick={onCreate}
        >
          <Plus className="h-4 w-4" aria-hidden />
          Buat Rencana Kunjungan
        </Button>
      )}
    </Card>
  );
}
