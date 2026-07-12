"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { useRouteDraft } from "@/hooks/use-route-draft";
import { CustomerSelectionStep } from "@/components/route/CustomerSelectionStep";
import { LoadingState } from "@/components/ui/loading-state";

export default function PelangganRoutePage() {
  const router = useRouter();
  const { draft, loading, setSelectedCustomerIds } = useRouteDraft();

  useEffect(() => {
    if (!loading && !draft) {
      router.push("/beranda");
    }
    if (!loading && draft && !draft.startPoint) {
      router.push("/rute/titik-awal");
    }
  }, [loading, draft, router]);

  const handleContinue = (selectedIds: string[]) => {
    setSelectedCustomerIds(selectedIds);
    router.push("/rute/titik-akhir");
  };

  if (loading || !draft || !draft.startPoint) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background">
        <LoadingState label="Memuat..." />
      </div>
    );
  }

  return (
    <CustomerSelectionStep
      onBack={() => router.push("/rute/titik-awal")}
      onContinue={handleContinue}
      preselectedIds={draft.selectedCustomerIds}
    />
  );
}
