"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { useRouteDraft } from "@/hooks/use-route-draft";
import { EndPointStep } from "@/components/route/EndPointStep";
import { RouteFlowShell } from "@/components/route/RouteFlowShell";
import { LoadingState } from "@/components/ui/loading-state";
import { resolveEffectiveEndPoint } from "@/lib/routes/location-selection";

export default function TitikAkhirPage() {
  const router = useRouter();
  const {
    draft,
    loading,
    setEndPoint,
    setEndPointMode,
    goToStep,
  } = useRouteDraft();
  const [navigationPending, setNavigationPending] = useState(false);
  const navigationPendingRef = useRef(false);

  useEffect(() => {
    if (!loading && !draft) {
      router.push("/beranda");
    }
    if (!loading && draft && !draft.startPoint) {
      router.push("/rute/titik-awal");
    }
    if (!loading && draft && draft.startPoint && draft.selectedCustomerIds.length === 0) {
      router.push("/rute/pelanggan");
    }
  }, [loading, draft, router]);

  const handleContinue = () => {
    if (
      navigationPendingRef.current ||
      !resolveEffectiveEndPoint(
        draft?.startPoint,
        draft?.endPoint,
        draft?.endPointMode ?? "different_location",
      )
    ) {
      return;
    }

    navigationPendingRef.current = true;
    setNavigationPending(true);
    goToStep("confirm");
    router.push("/rute/konfirmasi");
  };

  if (loading || !draft || !draft.startPoint || draft.selectedCustomerIds.length === 0) {
    return (
      <RouteFlowShell
        title="Tentukan Titik Akhir"
        onBack={() => router.push("/rute/pelanggan")}
        currentStep={3}
        width="wide"
        className="items-center justify-center"
      >
        <LoadingState label="Memuat..." />
      </RouteFlowShell>
    );
  }

  return (
    <EndPointStep
      onBack={() => router.push("/rute/pelanggan")}
      onContinue={handleContinue}
      startPoint={draft.startPoint}
      currentEndPoint={draft.endPoint}
      currentMode={draft.endPointMode}
      onSetEndPoint={setEndPoint}
      onSetMode={setEndPointMode}
      continuePending={navigationPending}
    />
  );
}
