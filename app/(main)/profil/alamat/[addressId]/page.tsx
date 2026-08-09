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

import { TopAppBar } from "@/components/layout/TopAppBar";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { LoadingState } from "@/components/ui/loading-state";
import { MapShell } from "@/components/map/MapShell";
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
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
        <TopAppBar
          title="Detail Alamat"
          backHref="/profil/alamat"
          rightAction={rightAction}
        />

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
                    value={address.address}
                    icon={<MapPin className="h-4 w-4" aria-hidden />}
                    multiline
                  />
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
                <div className="relative mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-[#2d9354]" aria-hidden />
                    <h2 className="text-base font-semibold text-[#2d9354]">
                      Titik Lokasi
                    </h2>
                  </div>
                  <Badge className="border border-[#dcfce7] bg-[#f0fdf4] text-[10px] font-bold uppercase tracking-wide text-[#15803d]">
                    PIN AKURAT
                  </Badge>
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

                  <div className="relative h-48 overflow-hidden rounded-lg border border-border">
                    <MapShell
                      center={[address.latitude, address.longitude]}
                      zoom={15}
                      className="h-full w-full border-0"
                    />
                    <div className="absolute bottom-2 left-2 right-2 rounded-md border border-border/50 bg-card/90 p-2 backdrop-blur-sm">
                      <div className="flex items-center gap-2">
                        <MapPin
                          className="h-4 w-4 shrink-0 text-primary"
                          aria-hidden
                        />
                        <p className="font-mono text-xs text-foreground">
                          {address.latitude.toFixed(4)}°,{" "}
                          {address.longitude.toFixed(4)}°
                        </p>
                        <Badge className="ml-auto shrink-0 border border-[#dcfce7] bg-[#f0fdf4] text-[10px] font-bold uppercase tracking-wide text-[#15803d]">
                          PIN AKURAT
                        </Badge>
                      </div>
                    </div>
                  </div>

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
              ? "whitespace-pre-wrap text-sm text-foreground"
              : "text-sm text-foreground"
          }
        >
          {value}
        </p>
      </div>
    </div>
  );
}
