"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { AppShell } from "@/components/layout/AppShell";
import { HistoryList } from "@/components/history/HistoryList";
import { TopAppBarSurface } from "@/components/layout/TopAppBarSurface";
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
  const identityKey = `${mode ?? "pending"}:${userId ?? ""}`;
  const previews = useHistoryDetailPreviews(history, identityKey, getDetail);

  const handleCardClick = (entry: RoutePlanSummary) => {
    router.push(`/riwayat/${entry.routePlanId}`);
  };

  const handleDelete = (entry: RoutePlanSummary) => deleteHistory(entry.routePlanId);

  return (
    <AppShell
      showBottomNav
      width="wide"
      fullWidth
      header={
        <TopAppBarSurface
          title="Riwayat"
          onBack={() => router.push("/beranda")}
          className="text-primary"
          width="wide"
        />
      }
    >
      <div className="px-5 py-5 md:px-8 md:py-7">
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
        />
      </div>
    </AppShell>
  );
}
