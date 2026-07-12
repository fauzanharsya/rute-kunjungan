"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { TopAppBar } from "@/components/layout/TopAppBar";
import { CustomerForm } from "@/components/forms/CustomerForm";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingState } from "@/components/ui/loading-state";
import { Button } from "@/components/ui/button";
import { Users } from "lucide-react";
import { useGuestData } from "@/hooks/use-guest-data";
import type { LocationPoint } from "@/types/domain";

export default function EditPelangganPage({
  params,
}: {
  params: Promise<{ customerId: string }>;
}) {
  const router = useRouter();
  const { customers, loading, updateCustomer } = useGuestData();
  const [customerId, setCustomerId] = React.useState<string>("");

  React.useEffect(() => {
    params.then((p) => setCustomerId(p.customerId));
  }, [params]);

  const customer = customers.find((c) => c.id === customerId);

  const handleSubmit = (values: {
    name: string;
    address: string;
    phone: string;
    notes: string;
    location: LocationPoint | null;
  }) => {
    if (!values.location || !customer) return;
    updateCustomer(customer.id, {
      name: values.name,
      address: values.address,
      phone: values.phone || null,
      notes: values.notes || null,
      latitude: values.location.latitude,
      longitude: values.location.longitude,
    });
    router.push(`/pelanggan/${customer.id}`);
  };

  const handleCancel = () => {
    router.push(`/pelanggan/${customerId}`);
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
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col">
        <TopAppBar
          title="Edit Pelanggan"
          backHref={`/pelanggan/${customerId}`}
        />
        <div className="px-5">
          <p className="mb-2 mt-1 text-xs text-muted-foreground">
            Perbarui informasi pelanggan
          </p>
        </div>
        <main className="flex flex-1 flex-col px-5">
          {loading ? (
            <LoadingState label="Memuat data pelanggan..." />
          ) : !customer ? (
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
          ) : (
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
            />
          )}
        </main>
      </div>
    </div>
  );
}
