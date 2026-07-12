"use client";

import { useRouter } from "next/navigation";

import { TopAppBar } from "@/components/layout/TopAppBar";
import {
  SavedAddressForm,
  type SavedAddressFormValues,
} from "@/components/forms/SavedAddressForm";
import { useGuestData } from "@/hooks/use-guest-data";
import type { SavedAddress } from "@/types/domain";

function createAddressId(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).slice(2, 10);
  return `addr_${timestamp}${random}`;
}

export default function TambahAlamatPage() {
  const router = useRouter();
  const { addSavedAddress } = useGuestData();

  const handleSubmit = (values: SavedAddressFormValues) => {
    if (!values.location) return;
    const now = new Date().toISOString();
    const address: SavedAddress = {
      id: createAddressId(),
      label: values.label,
      category: values.category,
      address: values.address,
      latitude: values.location.latitude,
      longitude: values.location.longitude,
      createdAt: now,
      updatedAt: now,
    };
    addSavedAddress(address);
    router.push("/profil");
  };

  const handleCancel = () => {
    router.push("/profil");
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col">
        <TopAppBar title="Tambah Alamat" backHref="/profil" />
        <main className="flex flex-1 flex-col px-5">
          <SavedAddressForm
            mode="add"
            onSubmit={handleSubmit}
            onCancel={handleCancel}
          />
        </main>
      </div>
    </div>
  );
}
