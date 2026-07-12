"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { History } from "lucide-react";

import { HistoryDetail } from "@/components/history/HistoryDetail";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingState } from "@/components/ui/loading-state";
import { Button } from "@/components/ui/button";
import { useGuestData } from "@/hooks/use-guest-data";
import type { OptimizedRouteResult } from "@/types/domain";

export default function RiwayatDetailPage({
  params,
}: {
  params: Promise<{ routePlanId: string }>;
}) {
  const router = useRouter();
  const { history, loading, error } = useGuestData();
  const [routePlanId, setRoutePlanId] = React.useState<string>("");

  React.useEffect(() => {
    params.then((p) => setRoutePlanId(p.routePlanId));
  }, [params]);

  const entry = React.useMemo(
    () => history.find((h) => h.routePlanId === routePlanId) ?? null,
    [history, routePlanId],
  );

  if (loading || !routePlanId) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background">
        <LoadingState label="Memuat detail riwayat..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background">
        <EmptyState
          icon={<History className="h-6 w-6" aria-hidden />}
          title="Gagal memuat riwayat"
          description={error}
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => router.push("/riwayat")}
            >
              Kembali ke Riwayat
            </Button>
          }
        />
      </div>
    );
  }

  if (!entry) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background">
        <EmptyState
          icon={<History className="h-6 w-6" aria-hidden />}
          title="Riwayat tidak ditemukan"
          description="Riwayat mungkin telah dihapus atau ID tidak valid."
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => router.push("/riwayat")}
            >
              Kembali ke Riwayat
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <HistoryDetail
      result={entry as OptimizedRouteResult}
      onBack={() => router.push("/riwayat")}
    />
  );
}