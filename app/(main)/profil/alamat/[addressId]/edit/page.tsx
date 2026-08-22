"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { TopAppBarSurface } from "@/components/layout/TopAppBarSurface";
import { getShellWidthClass } from "@/components/layout/shell-width";
import {
  SavedAddressForm,
  toAddressCategory,
  type SavedAddressFormValues,
} from "@/components/forms/SavedAddressForm";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { LoadingState } from "@/components/ui/loading-state";
import { Button } from "@/components/ui/button";
import { MapPin } from "lucide-react";
import { useSavedAddresses } from "@/hooks/use-saved-addresses";
import type { LocationPoint } from "@/types/domain";

export default function EditAlamatPage({
  params,
}: {
  params: Promise<{ addressId: string }>;
}) {
  const router = useRouter();
  const { addresses, loading, error, refresh, updateAddress } = useSavedAddresses();
  const [addressId, setAddressId] = React.useState<string>("");
  const [submitting, setSubmitting] = React.useState(false);
  const submittingRef = React.useRef(false);

  React.useEffect(() => {
    params.then((p) => setAddressId(p.addressId));
  }, [params]);

  const address = addresses.find((a) => a.id === addressId);

  const handleSubmit = async (values: SavedAddressFormValues) => {
    if (!values.location || !address || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      await updateAddress(address.id, {
        label: values.label,
        category: values.category,
        address: values.address,
        latitude: values.location.latitude,
        longitude: values.location.longitude,
      });
      router.push(`/profil/alamat/${address.id}`);
    } catch {
      return;
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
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
      <TopAppBarSurface
        title="Edit Alamat"
        backHref={`/profil/alamat/${addressId}`}
        width="form"
      />
      <div
        className={`mx-auto flex w-full ${getShellWidthClass("form")} flex-1 flex-col`}
      >
        <div className="px-5">
          <p className="mb-2 mt-1 text-xs text-muted-foreground">
            Perbarui informasi lokasi
          </p>
        </div>
        <main className="flex flex-1 flex-col px-5">
          {!addressId || loading ? (
            <LoadingState label="Memuat data alamat..." />
          ) : !address ? (
            error ? (
              <ErrorState
                description={error}
                onRetry={() => void refresh().catch(() => undefined)}
              />
            ) : (
              <EmptyState
                icon={<MapPin className="h-6 w-6" aria-hidden />}
                title="Alamat tidak ditemukan"
                description="Alamat mungkin telah dihapus atau ID tidak valid."
                action={
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => router.push("/profil/alamat")}
                  >
                    Kembali ke Profil
                  </Button>
                }
              />
            )
          ) : (
            <>
              {error ? <ErrorState description={error} className="py-4" /> : null}
              <SavedAddressForm
                mode="edit"
                initialValues={{
                  label: address.label,
                  address: address.address,
                  category: toAddressCategory(address.category),
                  location: initialLocation,
                }}
                onSubmit={handleSubmit}
                onCancel={handleCancel}
                submitting={submitting}
              />
            </>
          )}
        </main>
      </div>
    </div>
  );
}
