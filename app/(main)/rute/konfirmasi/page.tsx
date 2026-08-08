"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { useRouteDraft } from "@/hooks/use-route-draft";
import { useGuestData } from "@/hooks/use-guest-data";
import { RouteConfirmation } from "@/components/route/RouteConfirmation";
import { LoadingState } from "@/components/ui/loading-state";
import type { LocationPoint, OptimizedRouteResult } from "@/types/domain";

const LAST_RESULT_KEY = "rutekunjungan.lastResult";

interface OptimizeResponse {
  data?: OptimizedRouteResult;
  error?: { code: string; message: string };
}

export default function KonfirmasiPage() {
  const router = useRouter();
  const {
    draft,
    loading,
    setSelectedCustomerIds,
    goToStep,
  } = useRouteDraft();
  const {
    customers,
    vehicleFuelSettings,
    loading: guestDataLoading,
  } = useGuestData();
  const [optimizing, setOptimizing] = React.useState(false);
  const [optimizeError, setOptimizeError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!loading && !draft) {
      router.push("/beranda");
    }
    if (!loading && draft && !draft.startPoint) {
      router.push("/rute/titik-awal");
    }
    if (!loading && draft && draft.selectedCustomerIds.length === 0) {
      router.push("/rute/pelanggan");
    }
  }, [loading, draft, router]);

  const handleOptimize = async (selectedIds: string[]) => {
    if (guestDataLoading || !draft || !draft.startPoint) return;

    setSelectedCustomerIds(selectedIds);
    goToStep("confirm");

    const endPoint: LocationPoint =
      draft.endPointMode === "same_as_start"
        ? draft.startPoint
        : draft.endPoint ?? draft.startPoint;

    const selectedCustomers = customers
      .filter((c) => selectedIds.includes(c.id))
      .map((c) => ({
        id: c.id,
        name: c.name,
        address: c.address,
        latitude: c.latitude,
        longitude: c.longitude,
      }));

    setOptimizing(true);
    setOptimizeError(null);

    try {
      const res = await fetch("/api/routes/optimize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startPoint: draft.startPoint,
          customers: selectedCustomers,
          endPoint,
          vehicleFuelSettings: vehicleFuelSettings ?? undefined,
        }),
      });

      const data = (await res.json()) as OptimizeResponse;

      if (!res.ok || data.error) {
        setOptimizeError(
          data.error?.message ?? "Optimasi gagal. Coba beberapa saat lagi.",
        );
        setOptimizing(false);
        return;
      }

      if (data.data) {
        sessionStorage.setItem(LAST_RESULT_KEY, JSON.stringify(data.data));
        router.push("/rute/hasil");
      }
    } catch {
      setOptimizeError("Gagal terhubung ke server. Periksa koneksi Anda.");
      setOptimizing(false);
    }
  };

  if (
    loading ||
    guestDataLoading ||
    !draft ||
    !draft.startPoint ||
    draft.selectedCustomerIds.length === 0
  ) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background">
        <LoadingState label="Memuat..." />
      </div>
    );
  }

  const endPoint =
    draft.endPointMode === "same_as_start"
      ? draft.startPoint
      : draft.endPoint ?? draft.startPoint;

  return (
    <RouteConfirmation
      onBack={() => router.push("/rute/titik-akhir")}
      onEditStart={() => router.push("/rute/titik-awal")}
      onEditCustomers={() => router.push("/rute/pelanggan")}
      onEditEnd={() => router.push("/rute/titik-akhir")}
      onOptimize={handleOptimize}
      optimizing={optimizing}
      optimizeError={optimizeError}
      startPoint={draft.startPoint}
      customers={customers}
      selectedCustomerIds={draft.selectedCustomerIds}
      endPoint={endPoint}
      endPointMode={draft.endPointMode}
    />
  );
}
