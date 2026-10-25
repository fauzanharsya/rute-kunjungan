"use client";

import { useRouteStepNavigation } from "@/components/route/use-route-step-navigation";
import { EndPointStep } from "@/components/route/EndPointStep";
import { RouteFlowShell } from "@/components/route/RouteFlowShell";
import { LoadingState } from "@/components/ui/loading-state";
import { ErrorState } from "@/components/ui/error-state";
import { DiscardRouteChangesDialog } from "@/components/route/DiscardRouteChangesDialog";
import { useRouteEditBack } from "@/components/route/use-route-edit-back";

export default function TitikAkhirPage() {
  const { routeDraft, customerData, settingsData, context, access, stepper, navigate, editing, hasEditChanges, saveEdit, cancelEdit } = useRouteStepNavigation("end");
  const { draft, loading, setEndPoint, setEndPointMode } = routeDraft;
  const { onBack, discardDialog } = useRouteEditBack({ editing, hasEditChanges, cancelEdit, onFlowBack: () => navigate("customers") });
  const error = routeDraft.error ?? customerData.error;

  if (loading || !draft?.startPoint || access.status !== "allowed" || error) {
    return (
      <RouteFlowShell title="Tentukan Titik Akhir" onBack={() => navigate("customers")} currentStep={3} stepper={stepper} width="wide" className="items-center justify-center">
        {error ? <ErrorState title="Rencana belum dapat disiapkan" description={error} onRetry={() => { void Promise.allSettled([customerData.refresh(), settingsData.refresh()]); }} /> : <LoadingState label="Memuat..." />}
      </RouteFlowShell>
    );
  }

  return (
    <>
    <EndPointStep
      onBack={onBack}
      onContinue={() => { if (editing) saveEdit(); else navigate("confirm", true); }}
      title={editing ? "Ubah Titik Akhir" : undefined}
      continueLabel={editing ? "Simpan Perubahan" : undefined}
      continuePending={stepper.disabled}
      continueDisabled={!context.settingsReady || !context.settingsValid}
      continueFeedback={settingsData.error ? (
        <ErrorState
          title="Pengaturan kendaraan belum dapat dimuat"
          description={settingsData.error}
          retryLabel="Coba Lagi"
          onRetry={() => { void Promise.allSettled([settingsData.refresh()]); }}
          className="mb-3 rounded-xl border border-border bg-card"
        />
      ) : null}
      startPoint={draft.startPoint}
      currentEndPoint={draft.endPoint}
      currentMode={draft.endPointMode}
      onSetEndPoint={setEndPoint}
      onSetMode={setEndPointMode}
      stepper={stepper}
    />
    <DiscardRouteChangesDialog {...discardDialog} />
    </>
  );
}
