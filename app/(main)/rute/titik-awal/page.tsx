"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { useRouteDraft } from "@/hooks/use-route-draft";
import { StartPointStep } from "@/components/route/StartPointStep";
import { RouteFlowShell } from "@/components/route/RouteFlowShell";
import { LoadingState } from "@/components/ui/loading-state";
import type { LocationPoint } from "@/types/domain";

export default function TitikAwalPage() {
  const router = useRouter();
  const { draft, loading, startNewDraft, setStartPoint } = useRouteDraft();

  useEffect(() => {
    if (!loading && !draft) {
      startNewDraft();
    }
  }, [loading, draft, startNewDraft]);

  const handleStartPointSet = (point: LocationPoint) => {
    setStartPoint(point);
    router.push("/rute/pelanggan");
  };

  if (loading || !draft) {
    return (
      <RouteFlowShell
        title="Tentukan Titik Awal"
        onBack={() => router.push("/beranda")}
        currentStep={1}
        width="wide"
        className="items-center justify-center"
      >
        <LoadingState label="Memuat rencana rute..." />
      </RouteFlowShell>
    );
  }

  return (
    <StartPointStep
      onBack={() => router.push("/beranda")}
      onStartPointSet={handleStartPointSet}
    />
  );
}
