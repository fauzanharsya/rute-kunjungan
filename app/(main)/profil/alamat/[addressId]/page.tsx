"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  MapPin,
  Tag,
  Pencil,
  Trash2,
  ExternalLink,
  Info,
  Check,
} from "lucide-react";

import { TopAppBarSurface } from "@/components/layout/TopAppBarSurface";
import { getShellWidthClass } from "@/components/layout/shell-width";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { LoadingState } from "@/components/ui/loading-state";
import { LocationMapPreview } from "@/components/map/LocationMapPreview";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useSavedAddresses } from "@/hooks/use-saved-addresses";
import { useReverseAddressDisplay } from "@/hooks/use-reverse-address";

export default function AddressDetailPage({
  params,
}: {
  params: Promise<{ addressId: string }>;
}) {
  const router = useRouter();
  const { addresses, loading, error, refresh, deleteAddress } = useSavedAddresses();
  const [addressId, setAddressId] = React.useState<string>("");
  const [deleting, setDeleting] = React.useState(false);
  const deletingRef = React.useRef(false);

  React.useEffect(() => {
    params.then((p) => setAddressId(p.addressId));
  }, [params]);

  const address = addresses.find((a) => a.id === addressId);

  const {
    displayAddress,
    resolvedAddress,
    resolving: resolvingAddress,
  } = useReverseAddressDisplay({
    savedAddress: address?.address,
    latitude: address?.latitude ?? 0,
    longitude: address?.longitude ?? 0,
    enabled: Boolean(address),
  });

  const handleEdit = () => {
    router.push(`/profil/alamat/${addressId}/edit`);
  };

  const handleDelete = async () => {
    if (deletingRef.current) return;
    deletingRef.current = true;
    setDeleting(true);
    try {
      await deleteAddress(addressId);
      router.push("/profil/alamat");
    } catch {
      return;
    } finally {
      deletingRef.current = false;
      setDeleting(false);
    }
  };

  const rightAction = address ? (
    <div className="flex gap-1">
      <button
        type="button"
        onClick={handleEdit}
        disabled={deleting}
        aria-label="Edit alamat"
        className="flex h-10 w-10 items-center justify-center rounded-full text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <Pencil className="h-4 w-4" aria-hidden />
      </button>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <button
            type="button"
            aria-label="Hapus alamat"
            disabled={deleting}
            className="flex h-10 w-10 items-center justify-center rounded-full text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <Trash2 className="h-4 w-4" aria-hidden />
          </button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Alamat</AlertDialogTitle>
            <AlertDialogDescription>
              Apakah Anda yakin ingin menghapus alamat{" "}
              <span className="font-semibold text-foreground">
                {address.label}
              </span>
              ? Tindakan ini tidak dapat dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                void handleDelete();
              }}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? "Menghapus..." : "Hapus"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  ) : undefined;

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <TopAppBarSurface
        title="Detail Alamat"
        backHref="/profil/alamat"
        rightAction={rightAction}
        width="form"
      />
      <div
        className={`mx-auto flex w-full ${getShellWidthClass("form")} flex-1 flex-col`}
      >
        <main className="flex flex-1 flex-col px-5 py-4">
          {!addressId || loading ? (
            <LoadingState label="Memuat data alamat..." />
          ) : !address ? (
            error ? (
              <ErrorState
                description={error}
                onRetry={() => void refresh().catch(() => undefined)}
              />
            ) : (
              <EmptyState
                icon={<MapPin className="h-6 w-6" aria-hidden />}
                title="Alamat tidak ditemukan"
                description="Alamat mungkin telah dihapus atau ID tidak valid."
                action={
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => router.push("/profil/alamat")}
                  >
                    Kembali ke Profil
                  </Button>
                }
              />
            )
          ) : (
            <div className="flex flex-col gap-6">
              {error ? <ErrorState description={error} className="py-4" /> : null}
              <Card className="border-border p-5">
                <div className="mb-4 flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-[#2d9354]" aria-hidden />
                  <h2 className="text-base font-semibold text-[#2d9354]">
                    Informasi Dasar
                  </h2>
                </div>

                <div className="space-y-4">
                  <DetailField
                    label="Nama Lokasi"
                    value={address.label}
                    icon={<MapPin className="h-4 w-4" aria-hidden />}
                  />
                  <DetailField
                    label="Alamat Lengkap"
                    value={displayAddress}
                    icon={<MapPin className="h-4 w-4" aria-hidden />}
                    multiline
                  />
                  {resolvingAddress ? (
                    <p role="status" className="text-xs text-muted-foreground">
                      Mengambil alamat lengkap dari titik koordinat...
                    </p>
                  ) : resolvedAddress && resolvedAddress.trim() !== address.address.trim() ? (
                    <p className="text-xs text-muted-foreground">
                      Alamat ditampilkan dari hasil konversi titik koordinat
                      tersimpan.
                    </p>
                  ) : null}
                </div>
              </Card>

              <Card className="border-border p-5">
                <div className="mb-4 flex items-center gap-2">
                  <Tag className="h-4 w-4 text-[#2d9354]" aria-hidden />
                  <h2 className="text-base font-semibold text-[#2d9354]">
                    Kategori Lokasi
                  </h2>
                </div>

                <div className="flex items-center gap-2 rounded-lg border border-[#2d9354] bg-[#f0fdf4] px-5 py-2.5 shadow-sm">
                  <Check className="h-3.5 w-3.5 text-[#15803d]" aria-hidden />
                  <span className="text-sm font-bold text-[#15803d]">
                    {address.category ?? "Lainnya"}
                  </span>
                </div>
              </Card>

              <Card className="relative overflow-hidden border-border p-5">
                <div
                  className="pointer-events-none absolute right-0 top-0 h-32 w-32 rounded-bl-full bg-[#2d9354]/5"
                  aria-hidden
                />
                <div className="relative mb-4 flex items-center gap-2">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-[#2d9354]" aria-hidden />
                    <h2 className="text-base font-semibold text-[#2d9354]">
                      Titik Lokasi
                    </h2>
                  </div>
                </div>

                <div className="relative space-y-4">
                  <div className="flex items-start gap-2 rounded-lg border border-border bg-secondary/50 p-3">
                    <Info
                      className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"
                      aria-hidden
                    />
                    <p className="text-xs text-muted-foreground">
                      Titik lokasi ini digunakan sebagai acuan utama untuk
                      perencanaan rute kunjungan.
                    </p>
                  </div>

                  <LocationMapPreview
                    latitude={address.latitude}
                    longitude={address.longitude}
                    label={address.label}
                    address={displayAddress}
                    className="h-72 sm:h-80"
                  />

                  <Button
                    type="button"
                    variant="outline"
                    className="h-12 w-full rounded-lg border-[#2d9354] text-sm font-semibold text-[#2d9354] hover:bg-[#2d9354]/5"
                    asChild
                  >
                    <a
                      href={`https://www.google.com/maps?q=${address.latitude},${address.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <ExternalLink className="h-4 w-4" aria-hidden />
                      Buka di Peta
                    </a>
                  </Button>
                </div>
              </Card>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

interface DetailFieldProps {
  label: string;
  value: string;
  icon?: React.ReactNode;
  multiline?: boolean;
}

function DetailField({ label, value, icon, multiline }: DetailFieldProps) {
  return (
    <div className="space-y-1.5">
      <p className="text-xs text-foreground">{label}</p>
      <div className="flex items-start gap-2 rounded-lg border border-border bg-card p-3">
        {icon ? (
          <div className="mt-0.5 shrink-0 text-muted-foreground">{icon}</div>
        ) : null}
        <p
          className={
            multiline
              ? "whitespace-pre-wrap break-words text-sm text-foreground"
              : "break-words text-sm text-foreground"
          }
        >
          {value}
        </p>
      </div>
    </div>
  );
}
