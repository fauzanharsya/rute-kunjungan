"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { TopAppBar } from "@/components/layout/TopAppBar";
import {
  SavedAddressForm,
  type SavedAddressFormValues,
} from "@/components/forms/SavedAddressForm";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingState } from "@/components/ui/loading-state";
import { Button } from "@/components/ui/button";
import { MapPin } from "lucide-react";
import { useGuestData } from "@/hooks/use-guest-data";
import type { LocationPoint } from "@/types/domain";

export default function EditAlamatPage({
  params,
}: {
  params: Promise<{ addressId: string }>;
}) {
  const router = useRouter();
  const { savedAddresses, loading, updateSavedAddress } = useGuestData();
  const [addressId, setAddressId] = React.useState<string>("");

  React.useEffect(() => {
    params.then((p) => setAddressId(p.addressId));
  }, [params]);

  const address = savedAddresses.find((a) => a.id === addressId);

  const handleSubmit = (values: SavedAddressFormValues) => {
    if (!values.location || !address) return;
    updateSavedAddress(address.id, {
      label: values.label,
      category: values.category,
      address: values.address,
      latitude: values.location.latitude,
      longitude: values.location.longitude,
    });
    router.push(`/profil/alamat/${address.id}`);
  };

  const handleCancel = () => {
    router.push(`/profil/alamat/${addressId}`);
  };

  const initialLocation: LocationPoint | null = address
    ? {
        label: address.label,
        address: address.address,
        latitude: address.latitude,
        longitude: address.longitude,
        source: "saved_address",
      }
    : null;

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col">
        <TopAppBar title="Edit Alamat" backHref={`/profil/alamat/${addressId}`} />
        <div className="px-5">
          <p className="mb-2 mt-1 text-xs text-muted-foreground">
            Perbarui informasi lokasi
          </p>
        </div>
        <main className="flex flex-1 flex-col px-5">
          {loading ? (
            <LoadingState label="Memuat data alamat..." />
          ) : !address ? (
            <EmptyState
              icon={<MapPin className="h-6 w-6" aria-hidden />}
              title="Alamat tidak ditemukan"
              description="Alamat mungkin telah dihapus atau ID tidak valid."
              action={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => router.push("/profil")}
                >
                  Kembali ke Profil
                </Button>
              }
            />
          ) : (
            <SavedAddressForm
              mode="edit"
              initialValues={{
                label: address.label,
                address: address.address,
                category: (address.category as "Toko" | "Rumah" | "Gudang" | "Lainnya") ?? "Lainnya",
                location: initialLocation,
              }}
              onSubmit={handleSubmit}
              onCancel={handleCancel}
            />
          )}
        </main>
      </div>
    </div>
  );
}
