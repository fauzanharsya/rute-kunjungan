"use client";

import { useEffect, useRef } from "react";
import { ROUTE_STEP_PATHS, useRouteStepNavigation } from "@/components/route/use-route-step-navigation";
import { RouteFlowShell } from "@/components/route/RouteFlowShell";
import { LoadingState } from "@/components/ui/loading-state";
import { ErrorState } from "@/components/ui/error-state";
import { getResumableRouteDraft } from "@/lib/routes/draft-resume";

export default function RuteIndexPage() {
  const { routeDraft, context, router } = useRouteStepNavigation(null);
  const creationRef = useRef<{ previousId: string | null; navigating: boolean } | null>(null);

  useEffect(() => {
    if (routeDraft.loading || !context.identityReady) return;
    if (!creationRef.current) {
      const forceNew = new URLSearchParams(window.location?.search ?? "").get("baru") === "1";
      const resumable = forceNew ? null : getResumableRouteDraft(routeDraft.draft);
      if (resumable) {
        creationRef.current = { previousId: routeDraft.draft?.id ?? null, navigating: true };
        router.replace(ROUTE_STEP_PATHS[resumable.step]);
        return;
      }
      creationRef.current = { previousId: routeDraft.draft?.id ?? null, navigating: false };
      routeDraft.startNewDraft();
      return;
    }
    if (
      creationRef.current.navigating ||
      routeDraft.error ||
      !routeDraft.draft ||
      routeDraft.draft.id === creationRef.current.previousId
    ) return;
    if (routeDraft.visitStep("start", context)) {
      creationRef.current.navigating = true;
      router.replace("/rute/titik-awal");
    }
  }, [routeDraft, context, router]);

  return (
    <RouteFlowShell title="Tentukan Titik Awal" onBack={() => router.push("/beranda")} width="wide" className="items-center justify-center">
      {routeDraft.error ? <ErrorState title="Rencana belum dapat dibuat" description={routeDraft.error} /> : <LoadingState label="Menyiapkan rencana baru..." />}
    </RouteFlowShell>
  );
}
