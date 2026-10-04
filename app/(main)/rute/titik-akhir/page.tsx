"use client";

import { useRouteStepNavigation } from "@/components/route/use-route-step-navigation";
import { EndPointStep } from "@/components/route/EndPointStep";
import { RouteFlowShell } from "@/components/route/RouteFlowShell";
import { LoadingState } from "@/components/ui/loading-state";
import { ErrorState } from "@/components/ui/error-state";

export default function TitikAkhirPage() {
  const { routeDraft, customerData, settingsData, context, access, stepper, navigate } = useRouteStepNavigation("end");
  const { draft, loading, setEndPoint, setEndPointMode } = routeDraft;
  const error = routeDraft.error ?? customerData.error;

  if (loading || !draft?.startPoint || access.status !== "allowed" || error) {
    return (
      <RouteFlowShell title="Tentukan Titik Akhir" onBack={() => navigate("customers")} currentStep={3} stepper={stepper} width="wide" className="items-center justify-center">
        {error ? <ErrorState title="Rencana belum dapat disiapkan" description={error} onRetry={() => { void Promise.allSettled([customerData.refresh(), settingsData.refresh()]); }} /> : <LoadingState label="Memuat..." />}
      </RouteFlowShell>
    );
  }

  return (
    <EndPointStep
      onBack={() => navigate("customers")}
      onContinue={() => navigate("confirm", true)}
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
  );
}
