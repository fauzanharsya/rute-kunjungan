"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { useRouteDraft } from "@/hooks/use-route-draft";
import { StartPointStep } from "@/components/route/StartPointStep";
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
      <div className="flex min-h-dvh items-center justify-center bg-background">
        <LoadingState label="Memuat rencana rute..." />
      </div>
    );
  }

  return (
    <StartPointStep
      onBack={() => router.push("/beranda")}
      onStartPointSet={handleStartPointSet}
    />
  );
}
