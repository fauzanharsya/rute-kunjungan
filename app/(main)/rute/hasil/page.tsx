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
  clearRouteResultReturnSnapshot,
  consumeRouteResultReturnSnapshot,
  recalculateRouteFuelEstimate,
  ROUTE_RESULT_RETURN_TARGET,
  saveRouteResultReturnSnapshot,
} from "@/lib/routes/route-result-return";
import {
  isOptimizedRouteResult,
  type OptimizedRouteResult,
} from "@/types/domain";

const LAST_RESULT_KEY = "rutekunjungan.lastResult";

interface StoredResultState {
  result: OptimizedRouteResult | null;
  isReturn: boolean;
}

export default function HasilPage() {
  const router = useRouter();
  const { vehicleFuelSettings } = useGuestData();
  const { clearDraft } = useRouteDraft();
  const [loadedResult, setLoadedResult] = React.useState<
    StoredResultState | undefined
  >(undefined);
  const storedResultRef = React.useRef<StoredResultState | undefined>(undefined);
  const finalizedRoutePlanIdRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    if (storedResultRef.current === undefined) {
      let initialResult: OptimizedRouteResult | null = null;

      try {
        const raw = sessionStorage.getItem(LAST_RESULT_KEY);
        const parsed: unknown = raw ? JSON.parse(raw) : null;
        initialResult = isOptimizedRouteResult(parsed) ? parsed : null;
      } catch {
        initialResult = null;
      } finally {
        try {
          sessionStorage.removeItem(LAST_RESULT_KEY);
        } catch {
        }
      }

      if (initialResult) {
        try {
          clearRouteResultReturnSnapshot(sessionStorage);
        } catch {
        }
        storedResultRef.current = { result: initialResult, isReturn: false };
      } else {
        try {
          storedResultRef.current = {
            result: consumeRouteResultReturnSnapshot(sessionStorage),
            isReturn: true,
          };
        } catch {
          storedResultRef.current = { result: null, isReturn: true };
        }
      }
    }

    setLoadedResult(storedResultRef.current);
  }, []);

  const result = loadedResult?.result ?? null;
  const isReturnResult = loadedResult?.isReturn ?? false;

  React.useEffect(() => {
    if (
      !result ||
      isReturnResult ||
      finalizedRoutePlanIdRef.current === result.routePlanId
    ) {
      return;
    }

    finalizedRoutePlanIdRef.current = result.routePlanId;

    try {
      const mode = readGuestMode();
      if (mode === "guest") {
        addGuestHistoryEntry(result);
      }
    } catch {
    }

    clearDraft();
  }, [result, isReturnResult, clearDraft]);

  const displayedResult = React.useMemo(() => {
    if (!result || !isReturnResult || !vehicleFuelSettings) return result;

    return recalculateRouteFuelEstimate(result, vehicleFuelSettings);
  }, [result, isReturnResult, vehicleFuelSettings]);

  const handleGoHome = () => {
    router.push("/beranda");
  };

  if (loadedResult === undefined) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background">
        <LoadingState label="Memuat hasil rute..." />
      </div>
    );
  }

  if (!displayedResult) {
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

  const handleEditVehicle = () => {
    if (!result) return;

    try {
      saveRouteResultReturnSnapshot(sessionStorage, result);
      router.push(
        `/pengaturan?returnTo=${encodeURIComponent(ROUTE_RESULT_RETURN_TARGET)}`,
      );
    } catch {
    }
  };

  return (
    <RouteResult
      result={displayedResult}
      onBack={() => router.push("/rute/konfirmasi")}
      onGoHome={handleGoHome}
      onEditVehicle={handleEditVehicle}
      fuelConsumptionKmPerLiter={vehicleFuelSettings?.fuelConsumptionKmPerLiter ?? 45}
      fuelPricePerLiter={vehicleFuelSettings?.fuelPricePerLiter ?? 10000}
    />
  );
}
