"use client";

import * as React from "react";
import { AlertCircle } from "lucide-react";
import { useRouteStepNavigation } from "@/components/route/use-route-step-navigation";
import { createRouteOptimizationGuard, getRouteOptimizationStorageKey } from "@/components/route/optimization-request-guard";
import { RouteConfirmation } from "@/components/route/RouteConfirmation";
import { RouteFlowShell } from "@/components/route/RouteFlowShell";
import { LoadingState } from "@/components/ui/loading-state";
import { ErrorState } from "@/components/ui/error-state";
import { readGuestEnvelope, readGuestMode } from "@/lib/guest/store";
import { GUEST_STORAGE_KEY, MODE_STORAGE_KEY } from "@/lib/guest/types";
import { resolveEffectiveEndPoint } from "@/lib/routes/location-selection";
import { getRouteDraftInputKey, getRouteStepAccess } from "@/lib/routes/step-navigation";
import { buildOptimizeRequest, parseOptimizeResponse, saveRouteResultSnapshot, ROUTE_RESULT_SNAPSHOT_KEY } from "@/lib/routes/optimize-consumer";
import { getCacheMutationOwner, getIdentityCacheOwner, invalidateHistoryCache } from "@/lib/data/identity-cache";
import { clearRouteEditSession, readRouteEditSession } from "@/lib/routes/edit-session";

export default function KonfirmasiPage() {
  const [optimizing, setOptimizing] = React.useState(false);
  const [optimizeError, setOptimizeError] = React.useState<string | null>(null);
  const pendingRef = React.useRef(false);
  const navigation = useRouteStepNavigation("confirm", optimizing, pendingRef);
  const { routeDraft, customerData, settingsData, identity, context, access, stepper, navigate, router, beginEdit } = navigation;
  const { draft, loading, setSelectedCustomerIds, markResultReady, restoreInputs } = routeDraft;
  const abandonedEditCheckedRef = React.useRef(false);

  React.useEffect(() => {
    if (abandonedEditCheckedRef.current || loading || !draft) return;
    abandonedEditCheckedRef.current = true;
    const abandoned = readRouteEditSession(window.sessionStorage);
    if (!abandoned) return;
    clearRouteEditSession(window.sessionStorage);
    if (abandoned.draftId === draft.id) restoreInputs(abandoned.snapshot);
  }, [loading, draft, restoreInputs]);
  const guardRef = React.useRef(createRouteOptimizationGuard());
  const mountedRef = React.useRef(false);
  const abortRef = React.useRef<AbortController | null>(null);
  const pendingStorageKeyRef = React.useRef<string | null>(null);
  const inputKey = draft ? getRouteDraftInputKey(draft) : "";
  const signature = JSON.stringify([identity, inputKey, customerData.customers, settingsData.settings, context.identityReady, context.customersReady, context.settingsReady, context.settingsValid]);
  const latestRef = React.useRef({ signature, context, identity, markResultReady });

  React.useLayoutEffect(() => {
    latestRef.current = { signature, context, identity, markResultReady };
  }, [signature, context, identity, markResultReady]);

  React.useLayoutEffect(() => {
    guardRef.current.invalidate();
  }, [signature]);

  React.useEffect(() => {
    mountedRef.current = true;
    const guard = guardRef.current;
    const invalidate = (event: StorageEvent) => {
      if (!pendingRef.current || (event.storageArea && event.storageArea !== localStorage)) return;
      if (event.key !== null && event.key !== GUEST_STORAGE_KEY && event.key !== MODE_STORAGE_KEY) return;
      if (event.key !== null) {
        try {
          if (getRouteOptimizationStorageKey(readGuestEnvelope(), readGuestMode()) === pendingStorageKeyRef.current) return;
        } catch {
        }
      }
      guard.invalidate();
      abortRef.current?.abort();
      setOptimizeError("Rencana atau identitas berubah selama optimasi. Periksa rencana lalu coba lagi.");
    };
    window.addEventListener("storage", invalidate);
    return () => {
      mountedRef.current = false;
      guard.invalidate();
      abortRef.current?.abort();
      window.removeEventListener("storage", invalidate);
    };
  }, []);

  const handleOptimize = async () => {
    if (pendingRef.current || identity.mode === "unavailable" || !draft || access.status !== "allowed") return;
    const guard = guardRef.current;
    const token = guard.begin(signature);
    if (!token) return;
    pendingRef.current = true;
    const controller = new AbortController();
    abortRef.current = controller;
    let handedOff = false;
    const historyOwner = identity.mode === "account" ? getIdentityCacheOwner("account", identity.userId) : null;

    try {
      const canonicalRead = readGuestEnvelope();
      const canonicalDraft = canonicalRead.envelope.activeRouteDraft;
      pendingStorageKeyRef.current = getRouteOptimizationStorageKey(canonicalRead, readGuestMode());
      if (!canonicalDraft || getRouteDraftInputKey(canonicalDraft) !== inputKey || getRouteStepAccess(canonicalDraft, "confirm", { ...context, busy: false }).status !== "allowed") return;
      const endPoint = resolveEffectiveEndPoint(canonicalDraft.startPoint, canonicalDraft.endPoint, canonicalDraft.endPointMode);
      if (!canonicalDraft.startPoint || !endPoint) return;
      const selectedCustomers = customerData.customers.filter((customer) => canonicalDraft.selectedCustomerIds.includes(customer.id));
      setOptimizing(true);
      setOptimizeError(null);

      const res = await fetch("/api/routes/optimize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify(buildOptimizeRequest({ identity, startPoint: canonicalDraft.startPoint, customerIds: canonicalDraft.selectedCustomerIds, customers: selectedCustomers, endPoint, vehicleFuelSettings: settingsData.settings })),
      });
      const responseBody: unknown = await res.json().catch(() => null);
      const parsedResponse = parseOptimizeResponse(responseBody);
      const latest = latestRef.current;
      const latestRead = readGuestEnvelope();
      const latestDraft = latestRead.envelope.activeRouteDraft;
      if (!mountedRef.current || !guard.isCurrent(token, latest.signature) || getRouteOptimizationStorageKey(latestRead, readGuestMode()) !== pendingStorageKeyRef.current || !latestDraft || getRouteDraftInputKey(latestDraft) !== inputKey || getRouteStepAccess(latestDraft, "confirm", { ...latest.context, busy: false }).status !== "allowed") {
        if (mountedRef.current) setOptimizeError("Rencana atau identitas berubah selama optimasi. Periksa rencana lalu coba lagi.");
        return;
      }
      if (!res.ok || !parsedResponse.valid) {
        setOptimizeError(parsedResponse.valid ? "Optimasi gagal. Coba beberapa saat lagi." : parsedResponse.errorMessage ?? (res.ok ? "Server mengembalikan hasil optimasi yang tidak valid. Silakan coba lagi." : "Optimasi gagal. Coba beberapa saat lagi."));
        return;
      }

      if (identity.mode === "account") invalidateHistoryCache(getCacheMutationOwner(historyOwner));
      saveRouteResultSnapshot(sessionStorage, identity, parsedResponse.data);
      if (!latest.markResultReady(inputKey)) {
        sessionStorage.removeItem(ROUTE_RESULT_SNAPSHOT_KEY);
        setOptimizeError("Rencana berubah atau belum berhasil disimpan. Periksa rencana lalu coba lagi.");
        return;
      }
      handedOff = true;
      router.push("/rute/hasil");
    } catch (error) {
      if (mountedRef.current && !controller.signal.aborted) setOptimizeError(error instanceof Error ? error.message : "Gagal terhubung ke server. Periksa koneksi Anda.");
    } finally {
      guard.finish(token);
      pendingStorageKeyRef.current = null;
      if (!handedOff) {
        pendingRef.current = false;
        if (mountedRef.current) setOptimizing(false);
      }
    }
  };

  const consumerError = routeDraft.error ?? customerData.error ?? settingsData.error;
  const endPoint = draft ? resolveEffectiveEndPoint(draft.startPoint, draft.endPoint, draft.endPointMode) : null;
  if (loading || !draft?.startPoint || !endPoint || access.status !== "allowed" || consumerError) {
    return (
      <RouteFlowShell title="Konfirmasi Rencana" onBack={() => navigate("end")} currentStep={4} stepper={stepper} width="standard" className="items-center justify-center">
        {consumerError ? (
          <ErrorState icon={<AlertCircle className="h-6 w-6" aria-hidden />} title="Rencana belum dapat disiapkan" description={consumerError} retryLabel="Coba Lagi" onRetry={() => { void Promise.allSettled([customerData.refresh(), settingsData.refresh()]); }} className="w-full rounded-2xl border border-border bg-card" />
        ) : <LoadingState label="Memuat..." />}
      </RouteFlowShell>
    );
  }

  return (
    <RouteConfirmation
      onBack={() => navigate("end")}
      onEditStart={() => beginEdit("start")}
      onEditCustomers={() => beginEdit("customers")}
      onEditEnd={() => beginEdit("end")}
      onOptimize={handleOptimize}
      optimizing={optimizing}
      optimizeError={optimizeError}
      startPoint={draft.startPoint}
      customers={customerData.customers}
      selectedCustomerIds={draft.selectedCustomerIds}
      onSelectionChange={(ids) => { if (!pendingRef.current) setSelectedCustomerIds(ids); }}
      endPoint={endPoint}
      endPointMode={draft.endPointMode}
      stepper={stepper}
    />
  );
}
