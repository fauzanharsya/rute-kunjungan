"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { useRouteDraft } from "@/hooks/use-route-draft";
import { useCustomers } from "@/hooks/use-customers";
import { CustomerSelectionStep } from "@/components/route/CustomerSelectionStep";
import { RouteFlowShell } from "@/components/route/RouteFlowShell";
import { LoadingState } from "@/components/ui/loading-state";
import type { CustomerFormValues } from "@/components/forms/CustomerForm";

export default function PelangganRoutePage() {
  const router = useRouter();
  const { draft, loading, setSelectedCustomerIds } = useRouteDraft();
  const customerData = useCustomers();

  useEffect(() => {
    if (!loading && !draft) {
      router.push("/beranda");
    }
    if (!loading && draft && !draft.startPoint) {
      router.push("/rute/titik-awal");
    }
  }, [loading, draft, router]);

  const handleContinue = (selectedIds: string[]) => {
    setSelectedCustomerIds(selectedIds);
    router.push("/rute/titik-akhir");
  };

  const handleCreateCustomer = async (values: CustomerFormValues) => {
    if (!values.location) throw new Error("Pilih lokasi pelanggan terlebih dahulu.");
    return customerData.createCustomer({
      name: values.name,
      address: values.address,
      phone: values.phone || null,
      notes: values.notes || null,
      latitude: values.location.latitude,
      longitude: values.location.longitude,
    });
  };

  if (loading || !draft || !draft.startPoint) {
    return (
      <RouteFlowShell
        title="Pilih Pelanggan"
        onBack={() => router.push("/rute/titik-awal")}
        currentStep={2}
        width="standard"
        className="items-center justify-center"
      >
        <LoadingState label="Memuat..." />
      </RouteFlowShell>
    );
  }

  return (
    <CustomerSelectionStep
      onBack={() => router.push("/rute/titik-awal")}
      onContinue={handleContinue}
      preselectedIds={draft.selectedCustomerIds}
      customers={customerData.customers}
      loading={customerData.loading}
      ready={customerData.ready}
      error={customerData.error}
      onRetry={customerData.refresh}
      onCreateCustomer={handleCreateCustomer}
    />
  );
}
