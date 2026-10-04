"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CircleDot } from "lucide-react";

import { RouteResult } from "@/components/route/RouteResult";
import { RouteFlowHeader } from "@/components/route/RouteFlowShell";
import { getShellWidthClass } from "@/components/layout/shell-width";
import { ErrorState } from "@/components/ui/error-state";
import { LoadingState } from "@/components/ui/loading-state";
import { useVehicleFuelSettings } from "@/hooks/use-vehicle-fuel-settings";
import { useRouteDraft } from "@/hooks/use-route-draft";
import { useAuthSession } from "@/components/auth/AuthSessionProvider";
import { addGuestHistoryEntry } from "@/lib/guest/history";
import { readGuestEnvelope, readGuestMode } from "@/lib/guest/store";
import { getRouteDraftInputKey } from "@/lib/routes/step-navigation";
import { getRouteStorageIdentityKey, matchesTerminalResultDraft } from "@/components/route/optimization-request-guard";
import {
  clearRouteResultReturnSnapshot,
  consumeRouteResultReturnSnapshot,
  recalculateRouteFuelEstimate,
  ROUTE_RESULT_RETURN_TARGET,
  saveRouteResultReturnSnapshot,
} from "@/lib/routes/route-result-return";
import {
  consumeRouteResultSnapshot as consumeLatestRouteResultSnapshot,
  isRouteResultOwnerVerified,
  ROUTE_RESULT_SNAPSHOT_KEY,
  type RouteResultOwner,
} from "@/lib/routes/optimize-consumer";
import type { OptimizedRouteResult } from "@/types/domain";
import { getGuestIdentityCacheSnapshot, getIdentityCacheOwner, getServerCacheSnapshot, isCacheOwnerCurrent, subscribeIdentityCache, type CacheOwner } from "@/lib/data/identity-cache";

const FALLBACK_VEHICLE_FUEL_SETTINGS = {
  fuelConsumptionKmPerLiter: 45,
  fuelPricePerLiter: 10000,
} as const;

interface StoredResultState {
  result: OptimizedRouteResult | null;
  isReturn: boolean;
  owner: RouteResultOwner | null;
  guestSession: CacheOwner | null;
  storageIdentityKey?: string | null;
  draftInputKey?: string | null;
}

function RouteResultState({
  children,
  onBack,
}: {
  children: React.ReactNode;
  onBack: () => void;
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <RouteFlowHeader
        title="Hasil Rute Optimal"
        onBack={onBack}
        width="wide"
      />
      <main className="flex flex-1 bg-background">
        <div
          className={`mx-auto flex w-full ${getShellWidthClass("wide")} flex-1 items-center justify-center px-5 py-6`}
        >
          {children}
        </div>
      </main>
    </div>
  );
}

export default function HasilPage() {
  const router = useRouter();
  const settingsData = useVehicleFuelSettings();
  const { status, user, profile } = useAuthSession();
  const { draft, loading: draftLoading, clearDraft } = useRouteDraft();
  const guestSession = React.useSyncExternalStore(subscribeIdentityCache, getGuestIdentityCacheSnapshot, getServerCacheSnapshot);
  const [loadedResult, setLoadedResult] = React.useState<
    StoredResultState | undefined
  >(undefined);
  const storedResultRef = React.useRef<StoredResultState | undefined>(undefined);
  const finalizedRoutePlanIdRef = React.useRef<string | null>(null);
  const savedGuestHistoryRef = React.useRef<string | null>(null);
  const [finalizationError, setFinalizationError] = React.useState<string | null>(null);
  const [finalizationRetry, setFinalizationRetry] = React.useState(0);

  React.useEffect(() => {
    if (storedResultRef.current === undefined) {
      let initialResult: OptimizedRouteResult | null = null;

      try {
        const snapshot = consumeLatestRouteResultSnapshot(sessionStorage);
        initialResult = snapshot?.result ?? null;
        if (initialResult) {
          let storageIdentityKey: string | null = null;
          let draftInputKey: string | null = null;
          try {
            const read = readGuestEnvelope();
            storageIdentityKey = getRouteStorageIdentityKey(read, readGuestMode());
            if (storageIdentityKey && matchesTerminalResultDraft(read.envelope.activeRouteDraft, initialResult)) {
              draftInputKey = getRouteDraftInputKey(read.envelope.activeRouteDraft!);
            }
          } catch {
          }
          storedResultRef.current = {
            result: initialResult,
            isReturn: false,
            owner: snapshot?.owner ?? null,
            guestSession: snapshot?.owner.mode === "guest" ? getIdentityCacheOwner("guest") : null,
            storageIdentityKey,
            draftInputKey,
          };
        }
      } catch {
        initialResult = null;
      }

      if (initialResult) {
        try {
          clearRouteResultReturnSnapshot(sessionStorage);
        } catch {
        }
      } else {
        try {
          const returnSnapshot = consumeRouteResultReturnSnapshot(sessionStorage);
          storedResultRef.current = returnSnapshot
            ? {
                result: returnSnapshot.result,
                isReturn: true,
                owner: returnSnapshot.owner,
                guestSession: returnSnapshot.owner.mode === "guest" ? getIdentityCacheOwner("guest") : null,
              }
            : { result: null, isReturn: true, owner: null, guestSession: null };
        } catch {
          storedResultRef.current = {
            result: null,
            isReturn: true,
            owner: null,
            guestSession: null,
          };
        }
      }
    }

    setLoadedResult(storedResultRef.current);
  }, []);

  const result = loadedResult?.result ?? null;
  const isReturnResult = loadedResult?.isReturn ?? false;
  const owner = loadedResult?.owner ?? null;
  const resultOwnerVerified = isRouteResultOwnerVerified({
    owner,
    status,
    userId: user?.id ?? null,
    profileId: profile?.id ?? null,
  }) && (owner?.mode !== "guest" || (loadedResult?.guestSession !== null && loadedResult?.guestSession === guestSession));

  React.useEffect(() => {
    if (!loadedResult || loadedResult.owner?.mode !== "guest") return;
    if (loadedResult.guestSession && loadedResult.guestSession === guestSession) return;
    const revoked: StoredResultState = { result: null, isReturn: loadedResult.isReturn, owner: null, guestSession: null };
    storedResultRef.current = revoked;
    finalizedRoutePlanIdRef.current = null;
    let active = true;
    queueMicrotask(() => {
      if (active && storedResultRef.current === revoked) setLoadedResult(revoked);
    });
    try {
      sessionStorage.removeItem(ROUTE_RESULT_SNAPSHOT_KEY);
      clearRouteResultReturnSnapshot(sessionStorage);
    } catch {
    }
    return () => { active = false; };
  }, [loadedResult, guestSession]);

  React.useEffect(() => {
    if (
      !result ||
      draftLoading ||
      isReturnResult ||
      !resultOwnerVerified ||
      finalizedRoutePlanIdRef.current === result.routePlanId
    ) {
      return;
    }
    if (owner?.mode === "guest" && !isCacheOwnerCurrent(loadedResult?.guestSession ?? null)) return;

    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const expected = storedResultRef.current;
        const read = readGuestEnvelope();
        if (!expected?.storageIdentityKey || getRouteStorageIdentityKey(read, readGuestMode()) !== expected.storageIdentityKey) return;
        const historyKey = `${expected.storageIdentityKey}:${result.routePlanId}`;
        if (owner?.mode === "guest" && savedGuestHistoryRef.current !== historyKey) {
          addGuestHistoryEntry(result);
          const saved = readGuestEnvelope();
          if (
            getRouteStorageIdentityKey(saved, readGuestMode()) !== expected.storageIdentityKey ||
            !saved.envelope.history.some((entry) => entry.routePlanId === result.routePlanId)
          ) throw new Error("Riwayat hasil belum berhasil disimpan.");
          savedGuestHistoryRef.current = historyKey;
        }
        const canonical = readGuestEnvelope();
        if (
          !draft || !expected.draftInputKey ||
          getRouteStorageIdentityKey(canonical, readGuestMode()) !== expected.storageIdentityKey ||
          !matchesTerminalResultDraft(draft, result) || !matchesTerminalResultDraft(canonical.envelope.activeRouteDraft, result) ||
          getRouteDraftInputKey(draft) !== expected.draftInputKey ||
          getRouteDraftInputKey(canonical.envelope.activeRouteDraft!) !== expected.draftInputKey
        ) {
          setFinalizationError(null);
          return;
        }
        if (clearDraft()) {
          finalizedRoutePlanIdRef.current = result.routePlanId;
          setFinalizationError(null);
        } else {
          setFinalizationError("Hasil sudah tersedia, tetapi rencana belum berhasil dibersihkan. Coba lagi setelah penyimpanan tersedia.");
        }
      } catch (error) {
        setFinalizationError(error instanceof Error ? error.message : "Hasil rute belum berhasil diselesaikan.");
      }
    });
    return () => { active = false; };
  }, [
    result,
    isReturnResult,
    owner,
    status,
    user?.id,
    profile?.id,
    resultOwnerVerified,
    clearDraft,
    loadedResult?.guestSession,
    draft,
    draftLoading,
    finalizationRetry,
  ]);

  const displayedVehicleFuelSettings =
    settingsData.settings ?? FALLBACK_VEHICLE_FUEL_SETTINGS;

  const displayedResult = React.useMemo(() => {
    if (!result || !isReturnResult) return result;

    return recalculateRouteFuelEstimate(result, displayedVehicleFuelSettings);
  }, [result, isReturnResult, displayedVehicleFuelSettings]);

  const handleGoHome = () => {
    router.push("/beranda");
  };

  const handleResultBack = () => {
    if (result && resultOwnerVerified) handleGoHome();
    else router.push("/rute/konfirmasi");
  };

  if (loadedResult === undefined) {
    return (
      <RouteResultState onBack={handleResultBack}>
        <LoadingState label="Memuat hasil rute..." />
      </RouteResultState>
    );
  }

  if (
    settingsData.loading ||
    status === "loading" ||
    status === "authenticated-initializing"
  ) {
    return (
      <RouteResultState onBack={handleResultBack}>
        <LoadingState label="Menyiapkan hasil rute..." />
      </RouteResultState>
    );
  }

  if (settingsData.error) {
    return (
      <RouteResultState onBack={handleResultBack}>
        <ErrorState
          icon={<AlertCircle className="h-6 w-6" aria-hidden />}
          title="Pengaturan biaya belum dapat dimuat"
          description={settingsData.error}
          retryLabel="Coba Lagi"
          onRetry={() => void settingsData.refresh()}
          className="w-full max-w-md rounded-2xl border border-border bg-card"
        />
      </RouteResultState>
    );
  }

  if (result && !resultOwnerVerified) {
    return (
      <RouteResultState onBack={handleResultBack}>
        <ErrorState
          icon={<CircleDot className="h-6 w-6" aria-hidden />}
          title="Hasil tidak dapat dibuka"
          description="Identitas penyimpanan hasil ini tidak lagi sesuai. Kembali ke konfirmasi untuk membuat hasil baru."
          retryLabel="Kembali ke Konfirmasi"
          onRetry={() => router.push("/rute/konfirmasi")}
          className="w-full max-w-md rounded-2xl border border-border bg-card"
        />
      </RouteResultState>
    );
  }

  if (finalizationError) {
    return (
      <RouteResultState onBack={handleResultBack}>
        <ErrorState
          icon={<AlertCircle className="h-6 w-6" aria-hidden />}
          title="Hasil belum dapat diselesaikan"
          description={finalizationError}
          retryLabel="Coba Lagi"
          onRetry={() => setFinalizationRetry((retry) => retry + 1)}
          className="w-full max-w-md rounded-2xl border border-border bg-card"
        />
      </RouteResultState>
    );
  }

  if (!displayedResult) {
    return (
      <RouteResultState onBack={handleResultBack}>
        <ErrorState
          icon={<CircleDot className="h-6 w-6" aria-hidden />}
          title="Hasil tidak ditemukan"
          description="Tidak ada hasil optimasi yang tersimpan. Kembali ke konfirmasi untuk mengoptimasi rute."
          retryLabel="Kembali ke Konfirmasi"
          onRetry={() => router.push("/rute/konfirmasi")}
        />
      </RouteResultState>
    );
  }

  const handleEditVehicle = () => {
    if (!result || !owner || !resultOwnerVerified) return;
    if (owner.mode === "guest" ? !isCacheOwnerCurrent(loadedResult?.guestSession ?? null) : !getIdentityCacheOwner("account", owner.userId)) return;

    try {
      saveRouteResultReturnSnapshot(sessionStorage, result, owner);
      router.push(
        `/pengaturan?returnTo=${encodeURIComponent(ROUTE_RESULT_RETURN_TARGET)}`,
      );
    } catch {
    }
  };

  return (
    <RouteResult
      result={displayedResult}
      onBack={handleGoHome}
      onGoHome={handleGoHome}
      onEditVehicle={handleEditVehicle}
      fuelConsumptionKmPerLiter={
        displayedVehicleFuelSettings.fuelConsumptionKmPerLiter
      }
      fuelPricePerLiter={displayedVehicleFuelSettings.fuelPricePerLiter}
    />
  );
}
