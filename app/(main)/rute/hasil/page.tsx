"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CircleDot } from "lucide-react";

import { RouteResult } from "@/components/route/RouteResult";
import { LoadingState } from "@/components/ui/loading-state";
import { ErrorState } from "@/components/ui/error-state";
import { useGuestData } from "@/hooks/use-guest-data";
import { useRouteDraft } from "@/hooks/use-route-draft";
import type { OptimizedRouteResult } from "@/types/domain";

const LAST_RESULT_KEY = "rutekunjungan.lastResult";

export default function HasilPage() {
  const router = useRouter();
  const { vehicleFuelSettings } = useGuestData();
  const { clearDraft } = useRouteDraft();
  const [result, setResult] = React.useState<OptimizedRouteResult | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    try {
      const raw = sessionStorage.getItem(LAST_RESULT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as OptimizedRouteResult;
        setResult(parsed);
        sessionStorage.removeItem(LAST_RESULT_KEY);
      }
    } catch {
      setResult(null);
    }
    setLoading(false);
  }, []);

  const handleGoHome = () => {
    clearDraft();
    router.push("/beranda");
  };

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background">
        <LoadingState label="Memuat hasil..." />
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
