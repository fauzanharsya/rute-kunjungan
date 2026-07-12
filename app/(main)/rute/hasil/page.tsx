"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CircleDot } from "lucide-react";

import { RouteResult } from "@/components/route/RouteResult";
import { ErrorState } from "@/components/ui/error-state";
import { useGuestData } from "@/hooks/use-guest-data";
import { useRouteDraft } from "@/hooks/use-route-draft";
import { addGuestHistoryEntry } from "@/lib/guest/history";
import { readGuestMode } from "@/lib/guest/store";
import type { OptimizedRouteResult } from "@/types/domain";

const LAST_RESULT_KEY = "rutekunjungan.lastResult";

export default function HasilPage() {
  const router = useRouter();
  const { vehicleFuelSettings } = useGuestData();
  const { clearDraft } = useRouteDraft();
  const [result] = React.useState<OptimizedRouteResult | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      const raw = sessionStorage.getItem(LAST_RESULT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as OptimizedRouteResult;
        sessionStorage.removeItem(LAST_RESULT_KEY);
        return parsed;
      }
    } catch {
    }
    return null;
  });

  React.useEffect(() => {
    if (!result) return;

    try {
      const mode = readGuestMode();
      if (mode === "guest") {
        addGuestHistoryEntry(result);
      }
    } catch {
    }

    clearDraft();
  }, [result, clearDraft]);

  const handleGoHome = () => {
    router.push("/beranda");
  };

  if (!result) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background">
        <ErrorState
          icon={<CircleDot className="h-6 w-6" aria-hidden />}
          title="Hasil tidak ditemukan"
          description="Tidak ada hasil optimasi yang tersimpan. Kembali ke konfirmasi untuk mengoptimasi rute."
          retryLabel="Kembali ke Konfirmasi"
          onRetry={() => router.push("/rute/konfirmasi")}
        />
      </div>
    );
  }

  return (
    <RouteResult
      result={result}
      onBack={() => router.push("/rute/konfirmasi")}
      onGoHome={handleGoHome}
      onEditVehicle={() => router.push("/pengaturan")}
      fuelConsumptionKmPerLiter={vehicleFuelSettings?.fuelConsumptionKmPerLiter ?? 45}
      fuelPricePerLiter={vehicleFuelSettings?.fuelPricePerLiter ?? 10000}
    />
  );
}
