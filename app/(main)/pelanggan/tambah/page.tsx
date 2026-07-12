"use client";

import { useRouter } from "next/navigation";

import { TopAppBar } from "@/components/layout/TopAppBar";
import { CustomerForm } from "@/components/forms/CustomerForm";
import { useGuestData } from "@/hooks/use-guest-data";
import type { Customer, LocationPoint } from "@/types/domain";

function createCustomerId(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).slice(2, 10);
  return `cust_${timestamp}${random}`;
}

export default function TambahPelangganPage() {
  const router = useRouter();
  const { addCustomer } = useGuestData();

  const handleSubmit = (values: {
    name: string;
    address: string;
    phone: string;
    notes: string;
    location: LocationPoint | null;
  }) => {
    if (!values.location) return;
    const now = new Date().toISOString();
    const customer: Customer = {
      id: createCustomerId(),
      name: values.name,
      address: values.address,
      phone: values.phone || null,
      notes: values.notes || null,
      latitude: values.location.latitude,
      longitude: values.location.longitude,
      createdAt: now,
      updatedAt: now,
    };
    addCustomer(customer);
    router.push("/pelanggan");
  };

  const handleCancel = () => {
    router.push("/pelanggan");
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col">
        <TopAppBar
          title="Tambah Pelanggan"
          backHref="/pelanggan"
        />
        <div className="px-5">
          <p className="mb-2 mt-1 text-xs text-muted-foreground">
            Lengkapi data pelanggan baru Anda
          </p>
        </div>
        <main className="flex flex-1 flex-col px-5">
          <CustomerForm
            mode="add"
            onSubmit={handleSubmit}
            onCancel={handleCancel}
          />
        </main>
      </div>
    </div>
  );
}
