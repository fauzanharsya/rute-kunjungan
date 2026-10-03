"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle } from "lucide-react";

import { useRouteDraft } from "@/hooks/use-route-draft";
import { useCustomers } from "@/hooks/use-customers";
import { useVehicleFuelSettings } from "@/hooks/use-vehicle-fuel-settings";
import { useAuthSession } from "@/components/auth/AuthSessionProvider";
import { RouteConfirmation } from "@/components/route/RouteConfirmation";
import { RouteFlowShell } from "@/components/route/RouteFlowShell";
import { LoadingState } from "@/components/ui/loading-state";
import { ErrorState } from "@/components/ui/error-state";
import {
  buildOptimizeRequest,
  parseOptimizeResponse,
  resolveOptimizeConsumerIdentity,
  saveRouteResultSnapshot,
} from "@/lib/routes/optimize-consumer";
import type { LocationPoint } from "@/types/domain";
import { getCacheMutationOwner, getIdentityCacheOwner, invalidateHistoryCache } from "@/lib/data/identity-cache";

export default function KonfirmasiPage() {
  const router = useRouter();
  const {
    draft,
    loading,
    setSelectedCustomerIds,
    goToStep,
  } = useRouteDraft();
  const customerData = useCustomers();
  const settingsData = useVehicleFuelSettings();
  const { status, user, profile } = useAuthSession();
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
    if (
      customerData.loading ||
      !customerData.ready ||
      settingsData.loading ||
      !draft ||
      !draft.startPoint
    ) return;

    setSelectedCustomerIds(selectedIds);
    goToStep("confirm");

    const endPoint: LocationPoint =
      draft.endPointMode === "same_as_start"
        ? draft.startPoint
        : draft.endPoint ?? draft.startPoint;

    const identity = resolveOptimizeConsumerIdentity({
      status,
      userId: user?.id ?? null,
      profileId: profile?.id ?? null,
    });
    if (identity.mode === "unavailable") {
      setOptimizeError(
        "Identitas penyimpanan belum terverifikasi. Tunggu proses akun selesai lalu coba lagi.",
      );
      return;
    }

    const selectedCustomers = customerData.customers.filter((customer) =>
      selectedIds.includes(customer.id),
    );
    if (selectedCustomers.length !== selectedIds.length) {
      setOptimizeError(
        "Satu atau lebih pelanggan tidak lagi tersedia. Perbarui daftar pelanggan lalu coba lagi.",
      );
      return;
    }

    setOptimizing(true);
    setOptimizeError(null);
    const historyOwner = identity.mode === "account" ? getIdentityCacheOwner("account", identity.userId) : null;

    try {
      const res = await fetch("/api/routes/optimize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          buildOptimizeRequest({
            identity,
            startPoint: draft.startPoint,
            customerIds: selectedIds,
            customers: selectedCustomers,
            endPoint,
            vehicleFuelSettings: settingsData.settings,
          }),
        ),
      });

      const responseBody: unknown = await res.json().catch(() => null);
      const parsedResponse = parseOptimizeResponse(responseBody);

      if (!res.ok || !parsedResponse.valid) {
        setOptimizeError(
          parsedResponse.valid
            ? "Optimasi gagal. Coba beberapa saat lagi."
            : parsedResponse.errorMessage ??
                (res.ok
                  ? "Server mengembalikan hasil optimasi yang tidak valid. Silakan coba lagi."
                  : "Optimasi gagal. Coba beberapa saat lagi."),
        );
        setOptimizing(false);
        return;
      }

      if (identity.mode === "account") invalidateHistoryCache(getCacheMutationOwner(historyOwner));
      saveRouteResultSnapshot(sessionStorage, identity, parsedResponse.data);
      router.push("/rute/hasil");
    } catch {
      setOptimizeError("Gagal terhubung ke server. Periksa koneksi Anda.");
      setOptimizing(false);
    }
  };

  if (
    loading ||
    customerData.loading ||
    !customerData.ready ||
    settingsData.loading ||
    !draft ||
    !draft.startPoint ||
    draft.selectedCustomerIds.length === 0
  ) {
    return (
      <RouteFlowShell
        title="Konfirmasi Rencana"
        onBack={() => router.push("/rute/titik-akhir")}
        currentStep={4}
        width="standard"
        className="items-center justify-center"
      >
        <LoadingState label="Memuat..." />
      </RouteFlowShell>
    );
  }

  const consumerError = customerData.error ?? settingsData.error;
  if (consumerError) {
    return (
      <RouteFlowShell
        title="Konfirmasi Rencana"
        onBack={() => router.push("/rute/titik-akhir")}
        currentStep={4}
        width="standard"
        className="items-center justify-center"
      >
        <ErrorState
          icon={<AlertCircle className="h-6 w-6" aria-hidden />}
          title="Rencana belum dapat disiapkan"
          description={consumerError}
          retryLabel="Coba Lagi"
          onRetry={() => {
            void Promise.allSettled([
              customerData.refresh(),
              settingsData.refresh(),
            ]);
          }}
          className="w-full rounded-2xl border border-border bg-card"
        />
      </RouteFlowShell>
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
      customers={customerData.customers}
      selectedCustomerIds={draft.selectedCustomerIds}
      endPoint={endPoint}
      endPointMode={draft.endPointMode}
    />
  );
}
