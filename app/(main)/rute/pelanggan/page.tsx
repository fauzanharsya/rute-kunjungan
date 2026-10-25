"use client";

import { useRouteStepNavigation } from "@/components/route/use-route-step-navigation";
import { CustomerSelectionStep } from "@/components/route/CustomerSelectionStep";
import { RouteFlowShell } from "@/components/route/RouteFlowShell";
import { LoadingState } from "@/components/ui/loading-state";
import { ErrorState } from "@/components/ui/error-state";
import type { CustomerFormValues } from "@/components/forms/CustomerForm";
import { DiscardRouteChangesDialog } from "@/components/route/DiscardRouteChangesDialog";
import { useRouteEditBack } from "@/components/route/use-route-edit-back";

export default function PelangganRoutePage() {
  const { routeDraft, customerData, access, stepper, navigate, editing, hasEditChanges, saveEdit, cancelEdit } = useRouteStepNavigation("customers");
  const { draft, loading, setSelectedCustomerIds, error } = routeDraft;
  const { onBack, discardDialog } = useRouteEditBack({ editing, hasEditChanges, cancelEdit, onFlowBack: () => navigate("start") });

  const handleContinue = (selectedIds: string[]) => {
    setSelectedCustomerIds(selectedIds);
    if (editing) saveEdit();
    else navigate("end", true);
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

  if (loading || !draft || !draft.startPoint || access.status !== "allowed" || error) {
    return (
      <RouteFlowShell
        title="Pilih Pelanggan"
        onBack={() => navigate("start")}
        currentStep={2}
        stepper={stepper}
        width="standard"
        className="items-center justify-center"
      >
        {error ? <ErrorState title="Rencana belum dapat dibuka" description={error} /> : <LoadingState label="Memuat..." />}
      </RouteFlowShell>
    );
  }

  return (
    <>
    <CustomerSelectionStep
      onBack={onBack}
      title={editing ? "Ubah Daftar Kunjungan" : undefined}
      continueLabel={editing ? "Simpan Perubahan" : undefined}
      onContinue={handleContinue}
      preselectedIds={draft.selectedCustomerIds}
      onSelectionChange={setSelectedCustomerIds}
      stepper={stepper}
      customers={customerData.customers}
      loading={customerData.loading}
      ready={customerData.ready}
      error={customerData.error}
      onRetry={customerData.refresh}
      onCreateCustomer={handleCreateCustomer}
    />
    <DiscardRouteChangesDialog {...discardDialog} />
    </>
  );
}
