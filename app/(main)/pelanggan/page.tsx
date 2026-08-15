"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";

import { AppShell } from "@/components/layout/AppShell";
import { CustomerList } from "@/components/customers/CustomerList";
import { useCustomers } from "@/hooks/use-customers";
import type { Customer } from "@/types/domain";

export default function PelangganPage() {
  const router = useRouter();
  const { customers, loading, ready, error, refresh } = useCustomers();
  const [searchQuery, setSearchQuery] = React.useState("");

  const handleCardClick = (customer: Customer) => {
    router.push(`/pelanggan/${customer.id}`);
  };

  const handleAdd = () => {
    router.push("/pelanggan/tambah");
  };

  return (
    <AppShell showBottomNav contentWidth="max-w-2xl">
      <header className="flex items-center justify-between py-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-primary">
            Pelanggan
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Kelola data pelanggan Anda
          </p>
        </div>
        <button
          type="button"
          onClick={handleAdd}
          className="flex flex-col items-center gap-1 rounded-lg px-2 py-1 text-primary transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <Plus className="h-6 w-6" aria-hidden />
          <span className="text-xs font-semibold tracking-wide">Tambah</span>
        </button>
      </header>

      <CustomerList
        customers={customers}
        loading={!ready || loading}
        error={error}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onRetry={() => void refresh().catch(() => undefined)}
        onCardClick={handleCardClick}
        onMoreOptions={handleCardClick}
      />
    </AppShell>
  );
}
