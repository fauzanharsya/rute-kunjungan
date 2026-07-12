"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { AppShell } from "@/components/layout/AppShell";
import { HistoryList } from "@/components/history/HistoryList";
import { useGuestData } from "@/hooks/use-guest-data";
import { readGuestEnvelope, writeGuestEnvelope } from "@/lib/guest/store";
import type { OptimizedRouteResult } from "@/types/domain";

export default function RiwayatPage() {
  const router = useRouter();
  const { history, loading, error, refresh } = useGuestData();
  const [searchQuery, setSearchQuery] = React.useState("");

  const handleCardClick = (entry: OptimizedRouteResult) => {
    router.push(`/riwayat/${entry.routePlanId}`);
  };

  const handleDelete = (entry: OptimizedRouteResult) => {
    try {
      const result = readGuestEnvelope();
      const updated = {
        ...result.envelope,
        history: result.envelope.history.filter(
          (h) => h.routePlanId !== entry.routePlanId,
        ),
      };
      writeGuestEnvelope(updated);
      refresh();
    } catch {
    }
  };

  return (
    <AppShell showBottomNav contentWidth="max-w-2xl">
      <header className="flex items-center justify-between py-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-primary">
            Riwayat
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Riwayat optimasi rute Anda
          </p>
        </div>
      </header>

      <HistoryList
        history={history}
        loading={loading}
        error={error}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onRetry={refresh}
        onCardClick={handleCardClick}
        onDelete={handleDelete}
      />
    </AppShell>
  );
}