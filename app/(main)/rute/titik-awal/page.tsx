"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { useRouteDraft } from "@/hooks/use-route-draft";
import { StartPointStep } from "@/components/route/StartPointStep";
import { RouteFlowShell } from "@/components/route/RouteFlowShell";
import { LoadingState } from "@/components/ui/loading-state";
import { isValidLocationPoint } from "@/lib/routes/location-selection";
import type { LocationPoint } from "@/types/domain";

export default function TitikAwalPage() {
  const router = useRouter();
  const { draft, loading, startNewDraft, setStartPoint, goToStep } =
    useRouteDraft();
  const [navigationPending, setNavigationPending] = useState(false);
  const navigationPendingRef = useRef(false);

  useEffect(() => {
    if (!loading && !draft) {
      startNewDraft();
    }
  }, [loading, draft, startNewDraft]);

  const handleStartPointSet = (point: LocationPoint) => {
    setStartPoint(point);
  };

  const handleContinue = () => {
    if (
      navigationPendingRef.current ||
      !isValidLocationPoint(draft?.startPoint)
    ) {
      return;
    }

    navigationPendingRef.current = true;
    setNavigationPending(true);
    goToStep("customers");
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
      currentStartPoint={draft.startPoint}
      onStartPointSet={handleStartPointSet}
      onContinue={handleContinue}
      continuePending={navigationPending}
    />
  );
}
