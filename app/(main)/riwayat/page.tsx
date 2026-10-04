"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckSquare, X } from "lucide-react";

import { AppShell } from "@/components/layout/AppShell";
import { HistoryList } from "@/components/history/HistoryList";
import { DeleteHistoriesDialog } from "@/components/history/DeleteHistoriesDialog";
import { Button } from "@/components/ui/button";
import { useHistoryDetailPreviews } from "@/components/history/use-history-detail-previews";
import { useRouteHistory } from "@/hooks/use-route-history";
import type { RoutePlanSummary } from "@/types/domain";

export default function RiwayatPage() {
  const router = useRouter();
  const {
    mode,
    userId,
    history,
    loading,
    error,
    deleteError,
    deletingRoutePlanId,
    refresh,
    getDetail,
    deleteHistory,
  } = useRouteHistory();
  const [searchQuery, setSearchQuery] = React.useState("");
  const [selectionMode, setSelectionMode] = React.useState(false);
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = React.useState(false);
  const [bulkDeleting, setBulkDeleting] = React.useState(false);
  const [bulkDeleteError, setBulkDeleteError] = React.useState<string | null>(null);
  const identityKey = `${mode ?? "pending"}:${userId ?? ""}`;
  const previews = useHistoryDetailPreviews(history, identityKey, getDetail);

  const handleCardClick = (entry: RoutePlanSummary) => {
    router.push(`/riwayat/${entry.routePlanId}`);
  };

  const handleDelete = (entry: RoutePlanSummary) => deleteHistory(entry.routePlanId);

  const cancelSelection = () => {
    setSelectionMode(false);
    setSelectedIds(new Set());
    setBulkDeleteOpen(false);
    setBulkDeleteError(null);
  };

  const startSelection = (entry: RoutePlanSummary) => {
    setSelectionMode(true);
    setSelectedIds(new Set([entry.routePlanId]));
  };

  const enterSelectionMode = () => {
    setSelectionMode(true);
    setSelectedIds(new Set());
  };

  const toggleSelection = (entry: RoutePlanSummary) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(entry.routePlanId)) next.delete(entry.routePlanId);
      else next.add(entry.routePlanId);
      return next;
    });
  };

  const handleSelectAll = (visibleEntries: RoutePlanSummary[]) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      const allVisibleSelected = visibleEntries.every((entry) =>
        next.has(entry.routePlanId),
      );
      visibleEntries.forEach((entry) => {
        if (allVisibleSelected) next.delete(entry.routePlanId);
        else next.add(entry.routePlanId);
      });
      return next;
    });
  };

  const selectedEntries = history.filter((entry) =>
    selectedIds.has(entry.routePlanId),
  );

  const handleBulkDelete = async () => {
    if (selectedEntries.length === 0 || bulkDeleting) return;
    setBulkDeleting(true);
    setBulkDeleteError(null);
    const failedIds = new Set<string>();

    for (const entry of selectedEntries) {
      try {
        await deleteHistory(entry.routePlanId);
      } catch {
        failedIds.add(entry.routePlanId);
      }
    }

    setBulkDeleting(false);
    if (failedIds.size === 0) {
      cancelSelection();
      return;
    }

    setSelectedIds(failedIds);
    setBulkDeleteError(
      `${failedIds.size} riwayat belum berhasil dihapus. Silakan coba lagi.`,
    );
  };

  return (
    <AppShell showBottomNav width="wide" fullWidth>
      <div className="flex flex-col">
        <header className="flex min-h-[84px] items-center justify-between px-5 py-4 md:px-8">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-primary">
              Riwayat
            </h1>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Riwayat rencana kunjungan Anda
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
            <button
              type="button"
              onClick={enterSelectionMode}
              className="hidden h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-primary transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:flex"
            >
              <CheckSquare className="h-4 w-4" aria-hidden />
              Pilih
            </button>
          )}
        </header>
      </div>

      <div className="px-5 pb-5 md:px-8 md:pb-7">
        <HistoryList
          history={history}
          details={previews.details}
          detailsLoading={previews.loading}
          detailFailedIds={previews.failedIds}
          loading={loading}
          error={error}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onRetry={() => void refresh().catch(() => undefined)}
          onCardClick={handleCardClick}
          onDelete={handleDelete}
          deletingRoutePlanId={deletingRoutePlanId}
          deleteError={deleteError}
          selectionMode={selectionMode}
          selectedIds={selectedIds}
          onStartSelection={startSelection}
          onToggleSelection={toggleSelection}
          onSelectAll={handleSelectAll}
          onDeleteSelected={() => {
            setBulkDeleteError(null);
            setBulkDeleteOpen(true);
          }}
          action={
            selectionMode ? (
              <Button
                type="button"
                variant="outline"
                onClick={cancelSelection}
                className="h-12 shrink-0 rounded-lg border-[#6f7a6f] px-4 text-sm font-semibold text-primary hover:bg-accent"
              >
                <X className="h-4 w-4" aria-hidden />
                Selesai
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={enterSelectionMode}
                className="hidden h-12 shrink-0 rounded-lg px-4 text-sm font-semibold text-primary hover:bg-secondary/70 md:flex"
              >
                <CheckSquare className="h-4 w-4" aria-hidden />
                Pilih
              </Button>
            )
          }
        />
      </div>

      <DeleteHistoriesDialog
        open={bulkDeleteOpen}
        onOpenChange={(open) => {
          if (!bulkDeleting) {
            setBulkDeleteOpen(open);
            if (!open) setBulkDeleteError(null);
          }
        }}
        entries={selectedEntries}
        onConfirm={() => void handleBulkDelete()}
        deleting={bulkDeleting}
        error={bulkDeleteError}
      />
    </AppShell>
  );
}
