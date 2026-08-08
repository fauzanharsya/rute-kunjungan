"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CircleDot } from "lucide-react";

import { RouteResult } from "@/components/route/RouteResult";
import { ErrorState } from "@/components/ui/error-state";
import { LoadingState } from "@/components/ui/loading-state";
import { useGuestData } from "@/hooks/use-guest-data";
import { useRouteDraft } from "@/hooks/use-route-draft";
import { addGuestHistoryEntry } from "@/lib/guest/history";
import { readGuestMode } from "@/lib/guest/store";
import {
  isOptimizedRouteResult,
  type OptimizedRouteResult,
} from "@/types/domain";

const LAST_RESULT_KEY = "rutekunjungan.lastResult";

export default function HasilPage() {
  const router = useRouter();
  const { vehicleFuelSettings } = useGuestData();
  const { clearDraft } = useRouteDraft();
  const [result, setResult] = React.useState<OptimizedRouteResult | null>(null);
  const [hasReadResult, setHasReadResult] = React.useState(false);
  const storedResultRef = React.useRef<OptimizedRouteResult | null | undefined>(
    undefined,
  );
  const persistedGuestRoutePlanIdRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    if (storedResultRef.current === undefined) {
      let didReadStorage = false;
      try {
        const raw = sessionStorage.getItem(LAST_RESULT_KEY);
        didReadStorage = true;
        const parsed: unknown = raw ? JSON.parse(raw) : null;
        storedResultRef.current = isOptimizedRouteResult(parsed) ? parsed : null;
      } catch {
        storedResultRef.current = null;
      } finally {
        if (didReadStorage) {
          try {
            sessionStorage.removeItem(LAST_RESULT_KEY);
          } catch {
          }
        }
      }
    }

    setResult(storedResultRef.current);
    setHasReadResult(true);
  }, []);

  React.useEffect(() => {
    if (!result) return;

    try {
      const mode = readGuestMode();
      if (
        mode === "guest" &&
        persistedGuestRoutePlanIdRef.current !== result.routePlanId
      ) {
        addGuestHistoryEntry(result);
        persistedGuestRoutePlanIdRef.current = result.routePlanId;
      }
    } catch {
    }

    clearDraft();
  }, [result, clearDraft]);

  const handleGoHome = () => {
    router.push("/beranda");
  };

  if (!hasReadResult) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background">
        <LoadingState label="Memuat hasil rute..." />
      </div>
    );
  }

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
