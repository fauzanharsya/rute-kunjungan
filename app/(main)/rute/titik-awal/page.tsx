"use client";

import { useRouteStepNavigation } from "@/components/route/use-route-step-navigation";
import { StartPointStep } from "@/components/route/StartPointStep";
import { RouteFlowShell } from "@/components/route/RouteFlowShell";
import { LoadingState } from "@/components/ui/loading-state";
import { ErrorState } from "@/components/ui/error-state";
import { DiscardRouteChangesDialog } from "@/components/route/DiscardRouteChangesDialog";
import { useRouteEditBack } from "@/components/route/use-route-edit-back";

export default function TitikAwalPage() {
  const { routeDraft, access, stepper, navigate, router, editing, hasEditChanges, saveEdit, cancelEdit } = useRouteStepNavigation("start");
  const { draft, loading, setStartPoint, error } = routeDraft;
  const { onBack, discardDialog } = useRouteEditBack({ editing, hasEditChanges, cancelEdit, onFlowBack: () => router.push("/beranda") });

  if (loading || !draft || access.status !== "allowed" || error) {
    return (
      <RouteFlowShell title="Tentukan Titik Awal" onBack={() => router.push("/beranda")} currentStep={1} stepper={stepper} width="wide" className="items-center justify-center">
        {error ? <ErrorState title="Rencana belum dapat dibuka" description={error} /> : <LoadingState label="Memuat rencana rute..." />}
      </RouteFlowShell>
    );
  }

  return (
    <>
      <StartPointStep
        onBack={onBack}
        currentStartPoint={draft.startPoint}
        onStartPointSet={setStartPoint}
        onContinue={() => { if (editing) saveEdit(); else navigate("customers", true); }}
        continuePending={stepper.disabled}
        stepper={stepper}
        title={editing ? "Ubah Titik Awal" : undefined}
        continueLabel={editing ? "Simpan Perubahan" : undefined}
      />
      <DiscardRouteChangesDialog {...discardDialog} />
    </>
  );
}
