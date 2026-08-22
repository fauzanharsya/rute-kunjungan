"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { TopAppBarSurface } from "@/components/layout/TopAppBarSurface";
import { getShellWidthClass } from "@/components/layout/shell-width";
import { CustomerForm } from "@/components/forms/CustomerForm";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { LoadingState } from "@/components/ui/loading-state";
import { Button } from "@/components/ui/button";
import { Users } from "lucide-react";
import { useCustomers } from "@/hooks/use-customers";
import type { LocationPoint } from "@/types/domain";

export default function EditPelangganPage({
  params,
}: {
  params: Promise<{ customerId: string }>;
}) {
  const router = useRouter();
  const { customers, loading, ready, error, refresh, updateCustomer } =
    useCustomers();
  const [customerId, setCustomerId] = React.useState<string>("");
  const [submitting, setSubmitting] = React.useState(false);
  const [updateError, setUpdateError] = React.useState<string | null>(null);
  const submittingRef = React.useRef(false);

  React.useEffect(() => {
    params.then((p) => setCustomerId(p.customerId));
  }, [params]);

  const customer = customers.find((c) => c.id === customerId);

  const handleSubmit = async (values: {
    name: string;
    address: string;
    phone: string;
    notes: string;
    location: LocationPoint | null;
  }) => {
    if (!values.location || !customer || submittingRef.current || !ready) {
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    setUpdateError(null);
    try {
      await updateCustomer(customer.id, {
        name: values.name,
        address: values.address,
        phone: values.phone || null,
        notes: values.notes || null,
        latitude: values.location.latitude,
        longitude: values.location.longitude,
      });
      router.push(`/pelanggan/${customer.id}`);
    } catch (updateError) {
      setUpdateError(
        updateError instanceof Error
          ? updateError.message
          : "Perubahan pelanggan belum berhasil disimpan.",
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleCancel = () => {
    if (!submittingRef.current) router.push(`/pelanggan/${customerId}`);
  };

  const initialLocation: LocationPoint | null = customer
    ? {
        label: customer.name,
        address: customer.address,
        latitude: customer.latitude,
        longitude: customer.longitude,
        source: "customer",
      }
    : null;

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <TopAppBarSurface
        title="Edit Pelanggan"
        backHref={`/pelanggan/${customerId}`}
        width="form"
      />
      <div
        className={`mx-auto flex w-full ${getShellWidthClass("form")} flex-1 flex-col`}
      >
        <div className="px-5">
          <p className="mb-2 mt-1 text-xs text-muted-foreground">
            Perbarui informasi pelanggan
          </p>
        </div>
        <main className="flex flex-1 flex-col px-5">
          {!customerId || !ready || loading ? (
            <LoadingState label="Memuat data pelanggan..." />
          ) : !customer ? (
            error ? (
              <ErrorState
                title="Gagal memuat pelanggan"
                description={error}
                onRetry={() => void refresh().catch(() => undefined)}
              />
            ) : (
              <EmptyState
                icon={<Users className="h-6 w-6" aria-hidden />}
                title="Pelanggan tidak ditemukan"
                description="Pelanggan mungkin telah dihapus atau ID tidak valid."
                action={
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => router.push("/pelanggan")}
                  >
                    Kembali ke Daftar Pelanggan
                  </Button>
                }
              />
            )
          ) : (
            <>
              {updateError ? (
                <ErrorState
                  title="Perubahan belum tersimpan"
                  description={updateError}
                  className="py-4"
                />
              ) : null}
              <CustomerForm
                mode="edit"
                initialValues={{
                  name: customer.name,
                  address: customer.address,
                  phone: customer.phone ?? "",
                  notes: customer.notes ?? "",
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
