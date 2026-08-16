"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { TopAppBarSurface } from "@/components/layout/TopAppBarSurface";
import { getShellWidthClass } from "@/components/layout/shell-width";
import {
  SavedAddressForm,
  type SavedAddressFormValues,
} from "@/components/forms/SavedAddressForm";
import { ErrorState } from "@/components/ui/error-state";
import { useSavedAddresses } from "@/hooks/use-saved-addresses";
import { resolveSavedAddressReturnTarget } from "@/lib/saved-addresses/return-target";

export default function TambahAlamatPage() {
  return (
    <React.Suspense>
      <TambahAlamatContent />
    </React.Suspense>
  );
}

function TambahAlamatContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { addAddress, error } = useSavedAddresses();
  const [submitting, setSubmitting] = React.useState(false);
  const submittingRef = React.useRef(false);
  const returnTarget = resolveSavedAddressReturnTarget(
    searchParams.get("returnTo"),
  );

  const handleSubmit = async (values: SavedAddressFormValues) => {
    if (!values.location || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      await addAddress({
        label: values.label,
        category: values.category,
        address: values.address,
        latitude: values.location.latitude,
        longitude: values.location.longitude,
      });
      router.push(returnTarget);
    } catch {
      return;
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleCancel = () => {
    if (!submittingRef.current) {
      router.push(returnTarget);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <TopAppBarSurface
        title="Tambah Alamat"
        backHref={returnTarget}
        width="form"
      />
      <div
        className={`mx-auto flex w-full ${getShellWidthClass("form")} flex-1 flex-col`}
      >
        <main className="flex flex-1 flex-col px-5">
          {error ? <ErrorState description={error} className="py-4" /> : null}
          <SavedAddressForm
            mode="add"
            onSubmit={handleSubmit}
            onCancel={handleCancel}
            submitting={submitting}
          />
        </main>
      </div>
    </div>
  );
}
