"use client";

import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { TopAppBar } from "@/components/layout/TopAppBar";
import {
  VehicleFuelSettingsForm,
} from "@/components/forms/VehicleFuelSettingsForm";
import { LoadingState } from "@/components/ui/loading-state";
import { useGuestData } from "@/hooks/use-guest-data";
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
  const { vehicleFuelSettings, loading, updateVehicleFuelSettings } =
    useGuestData();
  const returnTarget = resolveRouteResultReturnTarget(
    searchParams.get("returnTo"),
  );

  const handleSubmit = (values: VehicleFuelSettings) => {
    updateVehicleFuelSettings(values);
    router.replace(returnTarget);
  };

  const handleCancel = () => {
    router.push(returnTarget);
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
        <TopAppBar title="Pengaturan Kendaraan" backHref={returnTarget} />
        <main className="flex flex-1 flex-col px-5">
          {loading ? (
            <LoadingState label="Memuat pengaturan..." />
          ) : (
            <VehicleFuelSettingsForm
              initialValues={
                vehicleFuelSettings ?? undefined
              }
              onSubmit={handleSubmit}
              onCancel={handleCancel}
            />
          )}
        </main>
      </div>
    </div>
  );
}

function PengaturanLoading() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
        <TopAppBar title="Pengaturan Kendaraan" hideBackButton />
        <main className="flex flex-1 flex-col px-5">
          <LoadingState label="Memuat pengaturan..." />
        </main>
      </div>
    </div>
  );
}
