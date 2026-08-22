"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, MapPin, Plus, Search, X } from "lucide-react";

import { TopAppBarSurface } from "@/components/layout/TopAppBarSurface";
import { getShellWidthClass } from "@/components/layout/shell-width";
import { SavedAddressCard } from "@/components/profile/SavedAddressCard";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Input } from "@/components/ui/input";
import { LoadingSkeleton } from "@/components/ui/loading-state";
import { useSavedAddresses } from "@/hooks/use-saved-addresses";

export default function SavedAddressesPage() {
  const { addresses, loading, error, refresh } = useSavedAddresses();
  const [searchQuery, setSearchQuery] = React.useState("");

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredAddresses = normalizedQuery
    ? addresses.filter((address) =>
        [address.label, address.category, address.address].some((value) =>
          value?.toLowerCase().includes(normalizedQuery),
        ),
      )
    : addresses;

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <TopAppBarSurface
        title="Alamat Tersimpan"
        backHref="/profil"
        width="standard"
        rightAction={
          <Link
            href="/profil/alamat/tambah"
            className="flex flex-col items-center gap-1 rounded-lg px-2 py-1 text-primary transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <Plus className="h-6 w-6" aria-hidden />
            <span className="text-xs font-semibold tracking-wide">Tambah</span>
          </Link>
        }
      />
      <div
        className={`mx-auto flex w-full ${getShellWidthClass("standard")} flex-1 flex-col`}
      >
        <main className="flex flex-1 flex-col gap-4 px-5 py-4">
          <div className="relative">
            <Search
              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              type="text"
              aria-label="Cari alamat tersimpan"
              placeholder="Cari label, kategori, atau alamat..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="h-12 rounded-xl pl-10 pr-10"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Hapus pencarian"
                className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            ) : null}
          </div>

          {loading ? (
            <LoadingSkeleton rows={4} className="px-0 py-0" />
          ) : error ? (
            <ErrorState
              icon={<AlertCircle className="h-6 w-6" aria-hidden />}
              title="Gagal memuat alamat tersimpan"
              description={error}
              onRetry={() => void refresh().catch(() => undefined)}
            />
          ) : addresses.length === 0 ? (
            <EmptyState
              icon={<MapPin className="h-6 w-6" aria-hidden />}
              title="Belum ada alamat tersimpan"
              description="Tambahkan alamat yang sering digunakan agar mudah ditemukan kembali."
              size="sm"
              action={
                <Button asChild>
                  <Link href="/profil/alamat/tambah">
                    <Plus className="h-4 w-4" aria-hidden />
                    Tambah Alamat
                  </Link>
                </Button>
              }
            />
          ) : filteredAddresses.length === 0 ? (
            <EmptyState
              icon={<Search className="h-6 w-6" aria-hidden />}
              title="Alamat tidak ditemukan"
              description="Coba gunakan kata kunci pencarian lain."
              size="sm"
            />
          ) : (
            <div className="space-y-3 pb-6">
              {filteredAddresses.map((address) => (
                <SavedAddressCard key={address.id} address={address} />
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
