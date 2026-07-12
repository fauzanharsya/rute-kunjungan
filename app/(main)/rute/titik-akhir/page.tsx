"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { useRouteDraft } from "@/hooks/use-route-draft";
import { EndPointStep } from "@/components/route/EndPointStep";
import { LoadingState } from "@/components/ui/loading-state";

export default function TitikAkhirPage() {
  const router = useRouter();
  const {
    draft,
    loading,
    setEndPoint,
    setEndPointMode,
    goToStep,
  } = useRouteDraft();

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
    goToStep("confirm");
    router.push("/rute/konfirmasi");
  };

  if (loading || !draft || !draft.startPoint || draft.selectedCustomerIds.length === 0) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background">
        <LoadingState label="Memuat..." />
      </div>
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
    />
  );
}
