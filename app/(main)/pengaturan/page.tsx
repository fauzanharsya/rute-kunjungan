"use client";

import { Suspense, useRef, useState } from "react";
import { AlertCircle } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";

import { useAuthSession } from "@/components/auth/AuthSessionProvider";
import { TopAppBarSurface } from "@/components/layout/TopAppBarSurface";
import { getShellWidthClass } from "@/components/layout/shell-width";
import { VehicleFuelSettingsForm } from "@/components/settings/VehicleFuelSettingsForm";
import { ErrorState } from "@/components/ui/error-state";
import { LoadingState } from "@/components/ui/loading-state";
import { useVehicleFuelSettings } from "@/hooks/use-vehicle-fuel-settings";
import { resolveRouteResultReturnTarget } from "@/lib/routes/route-result-return";
import type { VehicleFuelSettings } from "@/types/domain";

export default function PengaturanPage() {
  return (
    <Suspense fallback={<PengaturanLoading />}>
      <PengaturanContent />
    </Suspense>
  );
}

function PengaturanContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const authSession = useAuthSession();
  const { settings, loading, error, refresh, update } =
    useVehicleFuelSettings();
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const returnTarget = resolveRouteResultReturnTarget(
    searchParams.get("returnTo"),
  );

  const handleSubmit = async (values: VehicleFuelSettings) => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      await update(values);
      router.replace(returnTarget);
    } catch {
      return;
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const identityLoading =
    authSession.status === "loading" ||
    authSession.status === "authenticated-initializing";
  const identityUnavailable =
    authSession.status === "expired" || authSession.status === "error";

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <TopAppBarSurface
        title="Pengaturan Kendaraan"
        backHref={returnTarget}
        width="form"
      />
      <main className="flex flex-1 flex-col">
        {identityLoading || loading ? (
          <LoadingState
            className={`mx-auto w-full ${getShellWidthClass("form")} flex-1 px-5`}
            label="Memuat pengaturan..."
          />
        ) : identityUnavailable ? (
          <ErrorState
            className={`mx-auto w-full ${getShellWidthClass("form")} flex-1 px-5`}
            icon={<AlertCircle className="h-6 w-6" aria-hidden />}
            title="Pengaturan akun belum tersedia"
            description={
              authSession.error ??
              "Sesi akun tidak dapat digunakan. Periksa sesi Anda lalu coba lagi."
            }
            onRetry={() => void authSession.refresh().catch(() => undefined)}
          />
        ) : error && !settings ? (
          <ErrorState
            className={`mx-auto w-full ${getShellWidthClass("form")} flex-1 px-5`}
            icon={<AlertCircle className="h-6 w-6" aria-hidden />}
            title="Gagal memuat pengaturan"
            description={error}
            onRetry={() => void refresh().catch(() => undefined)}
          />
        ) : settings ? (
          <VehicleFuelSettingsForm
            initialValues={settings}
            saving={saving}
            submitError={error}
            onSubmit={handleSubmit}
          />
        ) : (
          <ErrorState
            className={`mx-auto w-full ${getShellWidthClass("form")} flex-1 px-5`}
            icon={<AlertCircle className="h-6 w-6" aria-hidden />}
            title="Pengaturan belum tersedia"
            description="Data pengaturan kendaraan dan bensin tidak ditemukan."
            onRetry={() => void refresh().catch(() => undefined)}
          />
        )}
      </main>
    </div>
  );
}

function PengaturanLoading() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <TopAppBarSurface
        title="Pengaturan Kendaraan"
        hideBackButton
        width="form"
      />
      <main className="flex flex-1 flex-col">
        <LoadingState
          className={`mx-auto w-full ${getShellWidthClass("form")} flex-1 px-5`}
          label="Memuat pengaturan..."
        />
      </main>
    </div>
  );
}
