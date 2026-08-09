import Link from "next/link";
import { Building2, ChevronRight, Home, MapPin, Store } from "lucide-react";

import { Card } from "@/components/ui/card";
import type { SavedAddress } from "@/types/domain";

export interface SavedAddressCardProps {
  address: SavedAddress;
}

function AddressIcon({ category }: { category?: string | null }) {
  const normalizedCategory = category?.toLowerCase() ?? "";

  if (normalizedCategory.includes("rumah")) {
    return <Home className="h-5 w-5" aria-hidden />;
  }

  if (
    normalizedCategory.includes("toko") ||
    normalizedCategory.includes("usaha")
  ) {
    return <Store className="h-5 w-5" aria-hidden />;
  }

  if (
    normalizedCategory.includes("kantor") ||
    normalizedCategory.includes("gudang")
  ) {
    return <Building2 className="h-5 w-5" aria-hidden />;
  }

  return <MapPin className="h-5 w-5" aria-hidden />;
}

export function SavedAddressCard({ address }: SavedAddressCardProps) {
  return (
    <Link
      href={`/profil/alamat/${address.id}`}
      aria-label={`Lihat detail alamat ${address.label}`}
      className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      <Card className="flex min-h-24 w-full items-center gap-4 rounded-xl border-border p-4 transition-colors hover:bg-accent">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent text-primary">
          <AddressIcon category={address.category} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h2 className="text-base font-semibold text-foreground">
              {address.label}
            </h2>
            {address.category ? (
              <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-secondary-foreground">
                {address.category}
              </span>
            ) : null}
          </div>
          <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">
            {address.address}
          </p>
        </div>

        <ChevronRight
          className="h-4 w-4 shrink-0 text-muted-foreground"
          aria-hidden
        />
      </Card>
    </Link>
  );
}
