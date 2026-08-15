"use client";

import * as React from "react";
import { Search, History, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { LoadingSkeleton } from "@/components/ui/loading-state";
import { HistoryCard } from "@/components/history/HistoryCard";
import { DeleteHistoryDialog } from "@/components/history/DeleteHistoryDialog";
import { formatHistoryDate, matchesHistorySearch } from "@/components/history/history-view-model";
import type { OptimizedRouteResult, RoutePlanSummary } from "@/types/domain";

export interface HistoryListProps {
  history: RoutePlanSummary[];
  details: ReadonlyMap<string, OptimizedRouteResult>;
  detailsLoading?: boolean;
  detailFailedIds?: ReadonlySet<string>;
  loading: boolean;
  error: string | null;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onRetry?: () => void;
  onCardClick?: (entry: RoutePlanSummary) => void;
  onDelete?: (entry: RoutePlanSummary) => Promise<void>;
  deletingRoutePlanId?: string | null;
  deleteError?: string | null;
  className?: string;
}

export function HistoryList({
  history,
  details,
  detailsLoading = false,
  detailFailedIds = new Set(),
  loading,
  error,
  searchQuery,
  onSearchChange,
  onRetry,
  onCardClick,
  onDelete,
  deletingRoutePlanId,
  deleteError,
  className,
}: HistoryListProps) {
  const [pendingDelete, setPendingDelete] =
    React.useState<RoutePlanSummary | null>(null);

  const filteredHistory = React.useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return history;
    return history.filter((entry) =>
      matchesHistorySearch(entry, details.get(entry.routePlanId), query),
    );
  }, [details, history, searchQuery]);

  const handleConfirmDelete = async () => {
    if (pendingDelete && onDelete) {
      try {
        await onDelete(pendingDelete);
        setPendingDelete(null);
      } catch {
        return;
      }
    }
  };

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <div className="relative">
        <Search
          className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          type="text"
          placeholder="Cari tanggal atau pelanggan..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className="h-12 rounded-lg pl-10 pr-10"
        />
        {searchQuery ? (
          <button
            type="button"
            onClick={() => onSearchChange("")}
            aria-label="Hapus pencarian"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-md"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        ) : null}
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState
          title="Gagal memuat riwayat"
          description={error}
          onRetry={onRetry}
        />
      ) : searchQuery && detailsLoading ? (
        <div className="rounded-xl border border-border bg-card p-4 text-center text-sm text-muted-foreground">
          Menyiapkan pencarian pelanggan...
        </div>
      ) : filteredHistory.length === 0 ? (
        <EmptyState
          icon={<History className="h-6 w-6" aria-hidden />}
          title={
            searchQuery
              ? "Tidak ada riwayat ditemukan"
              : "Belum ada riwayat"
          }
          description={
            searchQuery
              ? "Coba kata kunci lain atau buat rute baru."
              : "Selesaikan optimasi rute untuk melihat hasilnya di sini."
          }
          size="sm"
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredHistory.map((entry) => (
            <HistoryCard
              key={entry.routePlanId}
              entry={entry}
              detail={details.get(entry.routePlanId)}
              detailLoading={detailsLoading && !details.has(entry.routePlanId)}
              detailUnavailable={detailFailedIds.has(entry.routePlanId)}
              onClick={onCardClick ? () => onCardClick(entry) : undefined}
              onDelete={
                onDelete ? () => setPendingDelete(entry) : undefined
              }
            />
          ))}
        </div>
      )}

      <DeleteHistoryDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        onConfirm={handleConfirmDelete}
        deleting={deletingRoutePlanId === pendingDelete?.routePlanId}
        error={deleteError}
        dateLabel={
          pendingDelete ? formatHistoryDate(pendingDelete.createdAt) : undefined
        }
      />
    </div>
  );
}
