"use client";

import { useRouter } from "next/navigation";

import { TopAppBar } from "@/components/layout/TopAppBar";
import {
  VehicleFuelSettingsForm,
} from "@/components/forms/VehicleFuelSettingsForm";
import { LoadingState } from "@/components/ui/loading-state";
import { useGuestData } from "@/hooks/use-guest-data";
import type { VehicleFuelSettings } from "@/types/domain";

export default function PengaturanPage() {
  const router = useRouter();
  const { vehicleFuelSettings, loading, updateVehicleFuelSettings } =
    useGuestData();

  const handleSubmit = (values: VehicleFuelSettings) => {
    updateVehicleFuelSettings(values);
    router.push("/profil");
  };

  const handleCancel = () => {
    router.push("/profil");
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
        <TopAppBar title="Pengaturan Kendaraan" backHref="/profil" />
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
