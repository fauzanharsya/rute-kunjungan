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
import type { OptimizedRouteResult } from "@/types/domain";

export interface HistoryListProps {
  history: OptimizedRouteResult[];
  loading: boolean;
  error: string | null;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onRetry?: () => void;
  onCardClick?: (entry: OptimizedRouteResult) => void;
  onDelete?: (entry: OptimizedRouteResult) => void;
  className?: string;
}

function formatDateLabel(iso: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function HistoryList({
  history,
  loading,
  error,
  searchQuery,
  onSearchChange,
  onRetry,
  onCardClick,
  onDelete,
  className,
}: HistoryListProps) {
  const [pendingDelete, setPendingDelete] =
    React.useState<OptimizedRouteResult | null>(null);

  const filteredHistory = React.useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return history;
    return history.filter((entry) => {
      const dateMatch = formatDateLabel(entry.createdAt)
        .toLowerCase()
        .includes(query);
      const nameMatch = entry.orderedStops.some((stop) =>
        stop.nameSnapshot.toLowerCase().includes(query),
      );
      return dateMatch || nameMatch;
    });
  }, [history, searchQuery]);

  const handleConfirmDelete = () => {
    if (pendingDelete && onDelete) {
      onDelete(pendingDelete);
    }
    setPendingDelete(null);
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
        <div className="space-y-4">
          {filteredHistory.map((entry) => (
            <HistoryCard
              key={entry.routePlanId}
              entry={entry}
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
        dateLabel={
          pendingDelete ? formatDateLabel(pendingDelete.createdAt) : undefined
        }
      />
    </div>
  );
}