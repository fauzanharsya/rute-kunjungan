"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { TopAppBarSurface } from "@/components/layout/TopAppBarSurface";
import { getShellWidthClass } from "@/components/layout/shell-width";
import {
  CustomerForm,
  type CustomerFormValues,
} from "@/components/forms/CustomerForm";
import { ErrorState } from "@/components/ui/error-state";
import { LoadingState } from "@/components/ui/loading-state";
import { useCustomers } from "@/hooks/use-customers";

export default function TambahPelangganPage() {
  const router = useRouter();
  const { ready, loading, error, refresh, createCustomer } = useCustomers();
  const [submitting, setSubmitting] = React.useState(false);
  const submittingRef = React.useRef(false);

  const handleSubmit = async (values: CustomerFormValues) => {
    if (!values.location || submittingRef.current || !ready) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      await createCustomer({
        name: values.name,
        address: values.address,
        phone: values.phone || null,
        notes: values.notes || null,
        latitude: values.location.latitude,
        longitude: values.location.longitude,
      });
      router.push("/pelanggan");
    } catch {
      return;
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleCancel = () => {
    if (!submittingRef.current) router.push("/pelanggan");
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <TopAppBarSurface
        title="Tambah Pelanggan"
        backHref="/pelanggan"
        width="form"
      />
      <div
        className={`mx-auto flex w-full ${getShellWidthClass("form")} flex-1 flex-col`}
      >
        <div className="px-5">
          <p className="mb-2 mt-1 text-xs text-muted-foreground">
            Lengkapi data pelanggan baru Anda
          </p>
        </div>
        <main className="flex flex-1 flex-col px-5">
          {!ready || loading ? (
            <LoadingState label="Menyiapkan data pelanggan..." />
          ) : (
            <>
              {error ? (
                <ErrorState
                  title="Pelanggan belum dapat disimpan"
                  description={error}
                  onRetry={() => void refresh().catch(() => undefined)}
                  className="py-4"
                />
              ) : null}
              <CustomerForm
                mode="add"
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
